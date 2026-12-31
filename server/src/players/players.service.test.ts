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
  timestamp?: number;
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
      timestamp: args.timestamp ?? 1000 + args.index,
      nonce: 1,
      data: "{}",
    });
}

async function withDatabase(): Promise<void> {
  const database = initializeDatabase(":memory:");
  database.createMigrationsTable();
  await database.runMigrations(
    join(process.cwd(), "src", "database", "migrations"),
  );
}

describe("PlayersService", () => {
  afterEach(() => {
    closeDatabase();
  });

  it("returns top players by score", async () => {
    await withDatabase();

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

  it("aggregates all-time scores by identity and uses the most recent name", async () => {
    await withDatabase();

    for (let index = 0; index < 5; index++) {
      insertBlock({
        hash: `tst${index}`.padEnd(32, "0"),
        team: "TST",
        player: index < 3 ? "TIM" : "MIT",
        identity: "b989bcb4a39c769d",
        index,
        timestamp: 1767315426 + index,
      });
    }
    for (let index = 0; index < 2; index++) {
      insertBlock({
        hash: `tmo${index}`.padEnd(32, "0"),
        team: "TMO",
        player: "TMO",
        identity: "b989bcb4a39c769d",
        index,
        timestamp: 1767315432 + index,
      });
    }
    for (let index = 0; index < 4; index++) {
      insertBlock({
        hash: `asd${index}`.padEnd(32, "0"),
        team: "ASD",
        player: "TIM",
        identity: "727f8fc5f18ce498",
        index,
        timestamp: 1767315426 + index,
      });
    }

    const playersService = new PlayersService();
    expect(playersService.getAllPlayerScores()).toEqual([
      {
        player: "TIM",
        identity: "727f8fc5f18ce498",
        score: 4,
      },
      {
        player: "TMO",
        identity: "b989bcb4a39c769d",
        score: 7,
      },
    ]);
    expect(playersService.getTopPlayers()).toEqual([
      {
        player: "TMO",
        identity: "b989bcb4a39c769d",
        score: 7,
      },
      {
        player: "TIM",
        identity: "727f8fc5f18ce498",
        score: 4,
      },
    ]);
  });

  it("keeps the latest name even if a later block has an older timestamp", async () => {
    await withDatabase();

    insertBlock({
      hash: "a".repeat(32),
      team: "TST",
      player: "TIM",
      identity: "b989bcb4a39c769d",
      index: 0,
      timestamp: 100,
    });
    insertBlock({
      hash: "b".repeat(32),
      team: "TST",
      player: "MIT",
      identity: "b989bcb4a39c769d",
      index: 1,
      timestamp: 200,
    });
    insertBlock({
      hash: "c".repeat(32),
      team: "TST",
      player: "OLD",
      identity: "b989bcb4a39c769d",
      index: 2,
      timestamp: 150,
    });

    expect(new PlayersService().getAllPlayerScores()).toEqual([
      {
        player: "MIT",
        identity: "b989bcb4a39c769d",
        score: 3,
      },
    ]);
  });
});
