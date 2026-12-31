import { afterEach, describe, it } from "node:test";
import { join } from "node:path";
import expect from "expect";
import { BlockController } from "../block/block.controller";
import {
  closeDatabase,
  getDatabaseService,
  initializeDatabase,
} from "../database";
import { PlayersService } from "../players/players.service";

function insertScoreBlock(args: {
  index: number;
  player: string;
  team: string;
  identity: string;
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
      hash: `${args.team}${args.index}`.padEnd(32, "0"),
      previousHash: BlockController.GENESIS_PREVIOUS_HASH,
      index: args.index,
      player: args.player,
      team: args.team,
      identity: args.identity,
      timestamp: 1767315426 + args.index,
      nonce: 1,
      data: "{}",
    });
}

describe("PlayersService scores", () => {
  afterEach(() => {
    closeDatabase();
  });

  it("Can get the score for a player", async () => {
    const database = initializeDatabase(":memory:");
    database.createMigrationsTable();
    await database.runMigrations(
      join(process.cwd(), "src", "database", "migrations"),
    );

    for (let index = 0; index < 10; index++) {
      insertScoreBlock({
        index,
        player: "TIM",
        team: "TIM",
        identity: "b989bcb4a39c769d",
      });
    }
    for (let index = 0; index < 5; index++) {
      insertScoreBlock({
        index,
        player: "ASD",
        team: "ASD",
        identity: "727f8fc5f18ce498",
      });
    }

    const playersService = new PlayersService();
    expect(playersService.getPlayerScore("b989bcb4a39c769d").score).toBe(10);
    expect(playersService.getPlayerScore("727f8fc5f18ce498").score).toBe(5);
  });
});
