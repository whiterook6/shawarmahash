import { describe, it, afterEach } from "node:test";
import { join } from "node:path";
import expect from "expect";
import { ChatService } from "./chat.service";
import {
  closeDatabase,
  getDatabaseService,
  initializeDatabase,
} from "../database";
import { BlockFaker } from "../block/block.faker";

async function createTestDatabase(): Promise<void> {
  const database = initializeDatabase(":memory:");
  database.createMigrationsTable();
  await database.runMigrations(
    join(process.cwd(), "src", "database", "migrations"),
  );
}

function insertTestMessage(params: {
  id: string;
  fromIdentity: string;
  fromPlayer: string;
  fromTeam: string;
  toTeam: string | null;
  toPlayer: string | null;
  message: string;
  createdAt: number;
}): void {
  const database = getDatabaseService();
  database
    .prepare(
      `INSERT OR IGNORE INTO players (identity, player, team) VALUES (?, ?, ?)`,
    )
    .run(params.fromIdentity, params.fromPlayer, params.fromTeam);

  database
    .prepare(
      `INSERT INTO messages (id, replyTo, fromIdentity, fromPlayer, fromTeam, toTeam, toPlayer, message, createdAt)
       VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      params.id,
      params.fromIdentity,
      params.fromPlayer,
      params.fromTeam,
      params.toTeam,
      params.toPlayer,
      params.message,
      params.createdAt,
    );
}

describe("ChatService", () => {
  afterEach(() => {
    closeDatabase();
  });

  describe("getTeamChatMessages", () => {
    it("returns only team chat messages for the given team", async () => {
      await createTestDatabase();
      insertTestMessage({
        id: "a".repeat(32),
        fromIdentity: "b989bcb4a39c769d",
        fromPlayer: "ABC",
        fromTeam: "ABC",
        toTeam: "ABC",
        toPlayer: null,
        message: "#ABC Hello, team!",
        createdAt: 124,
      });
      insertTestMessage({
        id: "b".repeat(32),
        fromIdentity: "b989bcb4a39c769e",
        fromPlayer: "DEF",
        fromTeam: "ABC",
        toTeam: null,
        toPlayer: null,
        message: "Hello, world!",
        createdAt: 120,
      });

      const messages = new ChatService().getTeamChatMessages("ABC");

      expect(messages).toHaveLength(1);
      expect(messages[0].message).toBe("#ABC Hello, team!");
      expect(messages[0]).toMatchObject({
        team: "ABC",
        message: "#ABC Hello, team!",
      });
    });
  });

  describe("getPlayerChatMessages", () => {
    it("returns only player chat messages for the given player", async () => {
      await createTestDatabase();
      insertTestMessage({
        id: "c".repeat(32),
        fromIdentity: "b989bcb4a39c769d",
        fromPlayer: "TST",
        fromTeam: "TST",
        toTeam: null,
        toPlayer: "TST",
        message: "@TST Hello, player!",
        createdAt: 124,
      });
      insertTestMessage({
        id: "d".repeat(32),
        fromIdentity: "b989bcb4a39c769e",
        fromPlayer: "TST",
        fromTeam: "TST",
        toTeam: null,
        toPlayer: null,
        message: "Public message",
        createdAt: 120,
      });

      const messages = new ChatService().getPlayerChatMessages("TST");

      expect(messages).toHaveLength(1);
      expect(messages[0].message).toBe("@TST Hello, player!");
    });
  });

  describe("getPublicChatMessages", () => {
    it("returns only public chat messages (no team or player prefix)", async () => {
      await createTestDatabase();
      insertTestMessage({
        id: "e".repeat(32),
        fromIdentity: "b989bcb4a39c769d",
        fromPlayer: "TST",
        fromTeam: "TST",
        toTeam: null,
        toPlayer: null,
        message: "Hello, everyone!",
        createdAt: 120,
      });
      insertTestMessage({
        id: "f".repeat(32),
        fromIdentity: "b989bcb4a39c769e",
        fromPlayer: "TST",
        fromTeam: "TST",
        toTeam: "TST",
        toPlayer: null,
        message: "#TST Team only",
        createdAt: 124,
      });

      const messages = new ChatService().getPublicChatMessages();

      expect(messages).toHaveLength(1);
      expect(messages[0].message).toBe("Hello, everyone!");
    });
  });

  describe("handleChatMessage", () => {
    it("inserts message into database", async () => {
      await createTestDatabase();
      const block = BlockFaker.one({
        hash: "1".repeat(32),
        player: "ABC",
        team: "ABC",
        identity: "b989bcb4a39c769d",
        timestamp: 100,
        data: {
          type: "chat_message",
          message: "Hello, world!",
        },
      });

      new ChatService().handleChatMessage("Hello, world!", block);

      const messages = new ChatService().getPublicChatMessages();
      expect(messages).toHaveLength(1);
      expect(messages[0]).toMatchObject({
        hashCode: "1".repeat(32),
        player: "ABC",
        team: "ABC",
        identity: "b989bcb4a39c769d",
        message: "Hello, world!",
      });
    });
  });
});
