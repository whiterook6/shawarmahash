import expect from "expect";
import { FastifyInstance } from "fastify";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after, before, beforeEach, describe } from "node:test";
import { BlockController } from "../block/block.controller";
import { broadcast } from "../broadcast/instance";
import {
  closeDatabase,
  getDatabaseService,
  initializeDatabase,
} from "../database";
import { EnvController } from "../env";
import { IdentityService } from "../identity/identity.service";
import { createServer } from "./server";

const IDENTITY_TOKEN = "b989bcb4a39c769d";

function insertBlock(args: {
  hash: string;
  previousHash?: string;
  index: number;
  player: string;
  team: string;
  identity: string;
  timestamp?: number;
  nonce?: number;
}): void {
  getDatabaseService()
    .prepare(
      `INSERT INTO blocks (
        hash, previousHash, "index", player, team, identity, timestamp, nonce, data
      ) VALUES (
        :hash, :previousHash, :index, :player, :team, :identity, :timestamp, :nonce, :data
      )`,
    )
    .run({
      hash: args.hash,
      previousHash: args.previousHash ?? BlockController.GENESIS_PREVIOUS_HASH,
      index: args.index,
      player: args.player,
      team: args.team,
      identity: args.identity,
      timestamp: args.timestamp ?? 1000 + args.index,
      nonce: args.nonce ?? 1,
      data: "{}",
    });
}

function insertScoreBlocks(args: {
  count: number;
  player: string;
  team: string;
  identity: string;
}): void {
  for (let index = 0; index < args.count; index++) {
    insertBlock({
      hash: `${args.player}${args.team}${index}`.padEnd(32, "0").slice(0, 32),
      index,
      player: args.player,
      team: args.team,
      identity: args.identity,
    });
  }
}

function mineGenesis(team: string, player: string) {
  const derivedIdentity = new IdentityService().generateDerivedIdentityToken({
    identityToken: IDENTITY_TOKEN,
    secret: EnvController.env.IDENTITY_SECRET,
  });
  let genesis = BlockController.createGenesisBlock({
    player,
    team,
    identity: derivedIdentity,
  });
  // Request schema requires nonce >= 1.
  while (genesis.nonce < 1) {
    genesis = BlockController.createGenesisBlock({
      player,
      team,
      identity: derivedIdentity,
    });
  }
  return genesis;
}

describe("Server", () => {
  let server: FastifyInstance;
  let directory: string;

  before(async () => {
    // Tests don't call EnvController.verifyEnv(), so seed the minimum env needed
    // for routes that use it (cookies, derived identity, etc).
    directory = await mkdtemp(join(tmpdir(), "shawarmahash-"));
    EnvController.env = {
      GIT_HASH: "test-githash",
      NODE_ENV: "development",
      IDENTITY_SECRET: "test-secret",
      DATABASE_PATH: join(directory, "database.sqlite"),
    };

    const database = initializeDatabase(EnvController.env.DATABASE_PATH);
    database.createMigrationsTable();
    await database.runMigrations(
      join(process.cwd(), "src", "database", "migrations"),
    );
    server = await createServer();
    await server.ready();
  });

  beforeEach(() => {
    const database = getDatabaseService();
    database.prepare("DELETE FROM messages").run();
    database.prepare("DELETE FROM players").run();
    database.prepare("DELETE FROM blocks").run();
    broadcast.closeAll();
  });

  after(async () => {
    await server.close();
    closeDatabase();
    await rm(directory, { recursive: true });
  });

  test("It can get top players", async () => {
    insertScoreBlocks({
      count: 3,
      player: "AAA",
      team: "AAA",
      identity: "b989bcb4a39c769d",
    });
    insertScoreBlocks({
      count: 2,
      player: "BBB",
      team: "BBB",
      identity: "b989bcb4a39c769e",
    });
    insertScoreBlocks({
      count: 1,
      player: "CCC",
      team: "CCC",
      identity: "b989bcb4a39c769f",
    });

    const response = await server.inject({
      method: "GET",
      url: "/api/players/top",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([
      {
        player: "AAA",
        identity: "b989bcb4a39c769d",
        score: 3,
      },
      {
        player: "BBB",
        identity: "b989bcb4a39c769e",
        score: 2,
      },
      {
        player: "CCC",
        identity: "b989bcb4a39c769f",
        score: 1,
      },
    ]);
  });

  test("It can get top players when there are none", async () => {
    const response = await server.inject({
      method: "GET",
      url: "/api/players/top",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([]);
  });

  test("It an get top teams", async () => {
    insertScoreBlocks({
      count: 3,
      player: "AAA",
      team: "AAA",
      identity: "b989bcb4a39c769d",
    });
    insertScoreBlocks({
      count: 2,
      player: "BBB",
      team: "BBB",
      identity: "b989bcb4a39c769e",
    });

    const response = await server.inject({
      method: "GET",
      url: "/api/teams/top",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([
      {
        team: "AAA",
        score: 3,
      },
      {
        team: "BBB",
        score: 2,
      },
    ]);
  });

  test("It can get top teams when there are none", async () => {
    const response = await server.inject({
      method: "GET",
      url: "/api/teams/top",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([]);
  });

  test("It can get team players as player objects", async () => {
    insertBlock({
      hash: "a".repeat(32),
      index: 0,
      player: "AAA",
      team: "TST",
      identity: "b989bcb4a39c769d",
    });
    insertBlock({
      hash: "b".repeat(32),
      index: 1,
      player: "BBB",
      team: "TST",
      identity: "b989bcb4a39c769e",
    });

    const response = await server.inject({
      method: "GET",
      url: "/api/teams/TST/players",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([
      { player: "AAA", identity: "b989bcb4a39c769d" },
      { player: "BBB", identity: "b989bcb4a39c769e" },
    ]);
  });

  test("It can get players and their scores", async () => {
    insertScoreBlocks({
      count: 2,
      player: "AAA",
      team: "AAA",
      identity: "b989bcb4a39c769d",
    });
    insertScoreBlocks({
      count: 1,
      player: "BBB",
      team: "BBB",
      identity: "b989bcb4a39c769e",
    });

    const response = await server.inject({
      method: "GET",
      url: "/api/players",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([
      {
        player: "AAA",
        identity: "b989bcb4a39c769d",
        score: 2,
      },
      {
        player: "BBB",
        identity: "b989bcb4a39c769e",
        score: 1,
      },
    ]);
  });

  test("It can get a player score by identity", async () => {
    insertScoreBlocks({
      count: 4,
      player: "AAA",
      team: "AAA",
      identity: "b989bcb4a39c769d",
    });

    const response = await server.inject({
      method: "GET",
      url: "/api/players/b989bcb4a39c769d/score",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      identity: "b989bcb4a39c769d",
      score: 4,
    });
  });

  test("It can get my score from the identity cookie", async () => {
    const derivedIdentity = new IdentityService().generateDerivedIdentityToken({
      identityToken: IDENTITY_TOKEN,
      secret: EnvController.env.IDENTITY_SECRET,
    });
    insertScoreBlocks({
      count: 3,
      player: "AAA",
      team: "AAA",
      identity: derivedIdentity,
    });

    const response = await server.inject({
      method: "GET",
      url: "/api/players/me/score",
      cookies: { identityToken: IDENTITY_TOKEN },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      identity: IDENTITY_TOKEN,
      score: 3,
      you: true,
    });
  });

  test("It rejects my score without an identity cookie", async () => {
    const response = await server.inject({
      method: "GET",
      url: "/api/players/me/score",
    });
    expect(response.statusCode).toBe(401);
  });

  test("It can get a team score", async () => {
    insertScoreBlocks({
      count: 2,
      player: "AAA",
      team: "TST",
      identity: "b989bcb4a39c769d",
    });

    const response = await server.inject({
      method: "GET",
      url: "/api/teams/TST/score",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      team: "TST",
      score: 2,
    });
  });

  test("It returns 404 for a missing team score", async () => {
    const response = await server.inject({
      method: "GET",
      url: "/api/teams/TST/score",
    });
    expect(response.statusCode).toBe(404);
  });

  describe("Chain head", () => {
    test("GET /api/teams/:team has index -1 when there is no chain", async () => {
      const response = await server.inject({
        method: "GET",
        url: "/api/teams/TST",
      });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ team: "TST", index: -1 });
    });

    test("GET /api/teams/:team has the index of the last block", async () => {
      for (let index = 0; index <= 7; index++) {
        insertBlock({
          hash: `aaa0000000000000000000000000000${index}`,
          previousHash:
            index === 0
              ? BlockController.GENESIS_PREVIOUS_HASH
              : `aaa0000000000000000000000000000${index - 1}`,
          index,
          player: "AAA",
          team: "TST",
          identity: "b989bcb4a39c769d",
          timestamp: 1234,
        });
      }

      const response = await server.inject({
        method: "GET",
        url: "/api/teams/TST",
      });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({
        team: "TST",
        index: 7,
        previousHash: "aaa00000000000000000000000000007",
      });
    });

    test("POST /api/teams/:team/chain responds with the team", async () => {
      const genesis = mineGenesis("TST", "AAA");

      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: {
          previousHash: genesis.previousHash,
          player: genesis.player,
          identity: IDENTITY_TOKEN,
          nonce: genesis.nonce,
          hash: genesis.hash,
        },
      });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({
        team: "TST",
        recent: [{ index: 0, hash: genesis.hash }],
      });
    });
  });

  test("Rate limits are per forwarded client IP", async () => {
    const remainingFor = async (ip: string) => {
      const response = await server.inject({
        method: "GET",
        url: "/api/teams",
        headers: { "x-forwarded-for": ip },
      });
      return Number(response.headers["x-ratelimit-remaining"]);
    };

    const first = await remainingFor("203.0.113.1");
    expect(await remainingFor("203.0.113.1")).toBe(first - 1);
    expect(await remainingFor("203.0.113.2")).toBe(first);
  });

  describe("POST /api/teams/:team/chain - data field validation", () => {
    test("Accepts valid object for data field", async () => {
      const genesis = mineGenesis("TST", "AAA");
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: {
          previousHash: genesis.previousHash,
          player: genesis.player,
          identity: IDENTITY_TOKEN,
          nonce: genesis.nonce,
          hash: genesis.hash,
          data: { hello: "world", count: 42 },
        },
      });

      expect(response.statusCode).toBe(200);
    });

    test("Rejects array for data field", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: {
          previousHash: "ffffffffffffffffffffffffffffffff",
          player: "AAA",
          identity: "b989bcb4a39c769d",
          nonce: 1,
          hash: "ffff0000000000000000000000000000",
          data: ["array", "not", "object"],
        },
      });

      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });

    test("Rejects string for data field", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: {
          previousHash: "ffffffffffffffffffffffffffffffff",
          player: "AAA",
          identity: "b989bcb4a39c769d",
          nonce: 1,
          hash: "ffff0000000000000000000000000000",
          data: "not an object",
        },
      });

      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });

    test("Rejects null for data field", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: {
          previousHash: "ffffffffffffffffffffffffffffffff",
          player: "AAA",
          identity: "b989bcb4a39c769d",
          nonce: 1,
          hash: "ffff0000000000000000000000000000",
          data: null,
        },
      });

      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });

    test("Rejects number for data field", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: {
          previousHash: "ffffffffffffffffffffffffffffffff",
          player: "AAA",
          identity: "b989bcb4a39c769d",
          nonce: 1,
          hash: "ffff0000000000000000000000000000",
          data: 123,
        },
      });

      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });

    test("Accepts empty object for data field", async () => {
      const genesis = mineGenesis("TST", "AAA");
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: {
          previousHash: genesis.previousHash,
          player: genesis.player,
          identity: IDENTITY_TOKEN,
          nonce: genesis.nonce,
          hash: genesis.hash,
          data: {},
        },
      });

      expect(response.statusCode).toBe(200);
    });

    test("Accepts request without data field", async () => {
      const genesis = mineGenesis("TST", "AAA");
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: {
          previousHash: genesis.previousHash,
          player: genesis.player,
          identity: IDENTITY_TOKEN,
          nonce: genesis.nonce,
          hash: genesis.hash,
        },
      });

      expect(response.statusCode).toBe(200);
    });
  });

  describe("POST /api/teams/:team/chain - player/team name validation", () => {
    const validPayload = {
      previousHash: "ffffffffffffffffffffffffffffffff",
      player: "AAA",
      identity: "b989bcb4a39c769d",
      nonce: 1,
      hash: "ffff0000000000000000000000000000",
    };

    test("Rejects body.player with 2 characters", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: { ...validPayload, player: "AB" },
      });
      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });

    test("Rejects body.player with 4 characters", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: { ...validPayload, player: "abcd" },
      });
      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });

    test("Rejects body.player with numbers", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: { ...validPayload, player: "a1b" },
      });
      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });

    test("Rejects body.player that is all digits", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: { ...validPayload, player: "123" },
      });
      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });

    test("Rejects body.player with lowercase letters", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: { ...validPayload, player: "abc" },
      });
      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });

    test("Rejects params.team with 2 characters", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/ab/chain",
        payload: validPayload,
      });
      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });

    test("Rejects params.team with digits", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/123/chain",
        payload: validPayload,
      });
      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });
  });
});
