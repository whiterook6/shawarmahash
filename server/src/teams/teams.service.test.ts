import { afterEach, beforeEach, describe, it } from "node:test";
import { join } from "node:path";
import expect from "expect";
import { BlockController } from "../block/block.controller";
import {
  closeDatabase,
  getDatabaseService,
  initializeDatabase,
} from "../database";
import { EnvController } from "../env";
import { NotFoundError } from "../error/errors";
import { IdentityService } from "../identity/identity.service";
import { Miner } from "../miner/miner";
import { TeamsService } from "./teams.service";

const IDENTITY_TOKEN = "b989bcb4a39c769d";

describe("TeamsService", () => {
  beforeEach(async () => {
    EnvController.env = {
      GIT_HASH: "test-githash",
      NODE_ENV: "development",
      IDENTITY_SECRET: "test-secret",
      DATABASE_PATH: ":memory:",
    };
    const database = initializeDatabase(":memory:");
    database.createMigrationsTable();
    await database.runMigrations(
      join(process.cwd(), "src", "database", "migrations"),
    );
  });

  afterEach(() => {
    closeDatabase();
  });

  it("returns an empty mining head when the team has no chain", () => {
    expect(new TeamsService().getTeamMiningInfo("TST")).toEqual({
      team: "TST",
      index: -1,
      previousHash: BlockController.GENESIS_PREVIOUS_HASH,
      previousTimestamp: 0,
      difficulty: expect.any(String),
    });
  });

  it("throws when scoring a missing team", () => {
    expect(() => new TeamsService().getTeamScore("TST")).toThrow(NotFoundError);
  });

  it("submits a genesis block and the next block", async () => {
    const derivedIdentity = new IdentityService().generateDerivedIdentityToken({
      identityToken: IDENTITY_TOKEN,
      secret: EnvController.env.IDENTITY_SECRET,
    });
    const genesis = BlockController.createGenesisBlock({
      player: "AAA",
      team: "TST",
      identity: derivedIdentity,
    });

    const teamsService = new TeamsService();
    const genesisState = await teamsService.submitBlock({
      team: "TST",
      previousHash: genesis.previousHash,
      player: genesis.player,
      nonce: genesis.nonce,
      identity: IDENTITY_TOKEN,
      hash: genesis.hash,
    });

    expect(genesisState.recent).toHaveLength(1);
    expect(genesisState.recent[0].hash).toBe(genesis.hash);
    expect(teamsService.getTeamScore("TST")).toEqual({ team: "TST", score: 1 });
    expect(teamsService.getTopTeams()).toEqual([{ team: "TST", score: 1 }]);

    const next = Miner.mineBlock(genesisState.recent, {
      player: "AAA",
      team: "TST",
      identity: derivedIdentity,
    });
    const nextState = await teamsService.submitBlock({
      team: "TST",
      previousHash: next.previousHash,
      player: next.player,
      nonce: next.nonce,
      identity: IDENTITY_TOKEN,
      hash: next.hash,
    });

    expect(nextState.recent.map((block) => block.index)).toEqual([0, 1]);
    expect(teamsService.getTeamMiningInfo("TST").index).toBe(1);
    expect(() => teamsService.verifyAllChains()).not.toThrow();
  });

  it("accepts an empty database during chain verification", () => {
    expect(() => new TeamsService().verifyAllChains()).not.toThrow();
  });

  it("keeps extra block metadata when loading chain state", async () => {
    const derivedIdentity = new IdentityService().generateDerivedIdentityToken({
      identityToken: IDENTITY_TOKEN,
      secret: EnvController.env.IDENTITY_SECRET,
    });
    const genesis = BlockController.createGenesisBlock({
      player: "AAA",
      team: "TST",
      identity: derivedIdentity,
    });
    const extraData = { type: "note", message: "keep this metadata" };

    const teamsService = new TeamsService();
    await teamsService.submitBlock({
      team: "TST",
      previousHash: genesis.previousHash,
      player: genesis.player,
      nonce: genesis.nonce,
      identity: IDENTITY_TOKEN,
      hash: genesis.hash,
      data: extraData,
    });

    expect(teamsService.getChainState("TST").recent[0].data).toEqual(extraData);
  });

  it("rejects startup when a stored chain is invalid", async () => {
    const derivedIdentity = new IdentityService().generateDerivedIdentityToken({
      identityToken: IDENTITY_TOKEN,
      secret: EnvController.env.IDENTITY_SECRET,
    });
    const genesis = BlockController.createGenesisBlock({
      player: "AAA",
      team: "TST",
      identity: derivedIdentity,
    });

    const teamsService = new TeamsService();
    const genesisState = await teamsService.submitBlock({
      team: "TST",
      previousHash: genesis.previousHash,
      player: genesis.player,
      nonce: genesis.nonce,
      identity: IDENTITY_TOKEN,
      hash: genesis.hash,
    });
    const next = Miner.mineBlock(genesisState.recent, {
      player: "AAA",
      team: "TST",
      identity: derivedIdentity,
    });
    await teamsService.submitBlock({
      team: "TST",
      previousHash: next.previousHash,
      player: next.player,
      nonce: next.nonce,
      identity: IDENTITY_TOKEN,
      hash: next.hash,
    });

    getDatabaseService()
      .prepare(
        `UPDATE blocks
         SET previousHash = :previousHash
         WHERE team = :team AND "index" = 1`,
      )
      .run({ previousHash: "0".repeat(32), team: "TST" });

    expect(() => teamsService.verifyAllChains()).toThrow(
      /Chain verification failed for TST/,
    );
  });
});
