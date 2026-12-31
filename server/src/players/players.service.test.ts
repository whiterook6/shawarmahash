import { afterEach, describe, it } from "node:test";
import { join } from "node:path";
import expect from "expect";
import { BlockController } from "../block/block.controller";
import {
  closeDatabase,
  getDatabaseService,
  initializeDatabase,
} from "../database";
import { PlayersService } from "./players.service";

function insertBlock(args: {
  hash: string;
  team: string;
  player: string;
  identity: string;
  index: number;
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
      previousHash: BlockController.GENESIS_PREVIOUS_HASH,
      index: args.index,
      player: args.player,
      team: args.team,
      identity: args.identity,
      timestamp: 1000 + args.index,
      nonce: 1,
      data: "{}",
    });
}

describe("PlayersService", () => {
  afterEach(() => {
    closeDatabase();
  });

  it("returns top players by score", async () => {
    const database = initializeDatabase(":memory:");
    database.createMigrationsTable();
    await database.runMigrations(
      join(process.cwd(), "src", "database", "migrations"),
    );

    insertBlock({
      hash: "a".repeat(32),
      team: "AAA",
      player: "AAA",
      identity: "b989bcb4a39c769d",
      index: 0,
    });
    insertBlock({
      hash: "b".repeat(32),
      team: "AAA",
      player: "AAA",
      identity: "b989bcb4a39c769d",
      index: 1,
    });
    insertBlock({
      hash: "c".repeat(32),
      team: "BBB",
      player: "BBB",
      identity: "b989bcb4a39c769e",
      index: 0,
    });

    expect(new PlayersService().getTopPlayers()).toEqual([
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
});
