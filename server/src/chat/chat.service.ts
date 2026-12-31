import { Block } from "../block/block.controller";
import { TO_PLAYER, TO_TEAM } from "../broadcast/broadcast.service";
import type { ChatMessageReceivedMessage } from "../broadcast/broadcast.types";
import { broadcast } from "../broadcast/instance";
import { getDatabaseService } from "../database";
import type { ChatMessage } from "./chat.types";

const PLAYER_REGEX = /^@([A-Z]{3})\b/;
const TEAM_REGEX = /^#([A-Z]{3})\b/;
const MESSAGE_MAX_LENGTH = 1024;

type ChatMessageRow = {
  id: string;
  fromPlayer: string;
  fromTeam: string;
  fromIdentity: string;
  message: string;
};

export class ChatService {
  getPublicChatMessages(): ChatMessage[] {
    const rows = getDatabaseService()
      .prepare(
        `SELECT id, fromPlayer, fromTeam, fromIdentity, message
         FROM messages
         WHERE toTeam IS NULL AND toPlayer IS NULL
         ORDER BY createdAt DESC
         LIMIT 25`,
      )
      .all() as ChatMessageRow[];

    return this.mapMessages(rows);
  }

  getTeamChatMessages(team: string): ChatMessage[] {
    const rows = getDatabaseService()
      .prepare(
        `SELECT id, fromPlayer, fromTeam, fromIdentity, message
         FROM messages
         WHERE toTeam = :team
         ORDER BY createdAt DESC
         LIMIT 25`,
      )
      .all({ team }) as ChatMessageRow[];

    return this.mapMessages(rows);
  }

  getPlayerChatMessages(player: string): ChatMessage[] {
    const rows = getDatabaseService()
      .prepare(
        `SELECT id, fromPlayer, fromTeam, fromIdentity, message
         FROM messages
         WHERE toPlayer = :player
         ORDER BY createdAt DESC
         LIMIT 25`,
      )
      .all({ player }) as ChatMessageRow[];

    return this.mapMessages(rows);
  }

  handleChatMessage(message: string, block: Block): void {
    this.insertMessage(block, message);

    const chatMessage = this.convertBlockToChatMessage(message, block);
    const messageBroadcast: ChatMessageReceivedMessage = {
      type: "chatMessageReceived",
      payload: chatMessage,
    };

    const team = this.isTeamMessage(message);
    if (team) {
      return broadcast.cast(messageBroadcast, TO_TEAM(team));
    }

    const player = this.isPlayerMessage(message);
    if (player) {
      return broadcast.cast(messageBroadcast, TO_PLAYER(player));
    }

    return broadcast.cast(messageBroadcast);
  }

  insertMessage(block: Block, message: string): void {
    const trimmed = message.trim();
    if (trimmed.length === 0) {
      return;
    }

    const messageToStore =
      trimmed.length > MESSAGE_MAX_LENGTH
        ? trimmed.slice(0, MESSAGE_MAX_LENGTH)
        : trimmed;

    const toTeam = this.isTeamMessage(message) ?? null;
    const toPlayer = this.isPlayerMessage(message) ?? null;
    const database = getDatabaseService();

    database
      .prepare(
        `INSERT OR IGNORE INTO players (identity, player, team) VALUES (?, ?, ?)`,
      )
      .run(block.identity, block.player, block.team);

    database
      .prepare(
        `INSERT OR IGNORE INTO messages (id, replyTo, fromIdentity, fromPlayer, fromTeam, toTeam, toPlayer, message, createdAt)
         VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        block.hash,
        block.identity,
        block.player,
        block.team,
        toTeam,
        toPlayer,
        messageToStore,
        block.timestamp,
      );
  }

  private mapMessages(rows: ChatMessageRow[]): ChatMessage[] {
    return rows
      .map((row) => ({
        hashCode: row.id,
        player: row.fromPlayer,
        team: row.fromTeam,
        identity: row.fromIdentity,
        message: row.message,
      }))
      .reverse();
  }

  private isTeamMessage(message: string): string | undefined {
    const isTeamMessage = message.match(TEAM_REGEX);
    if (isTeamMessage && isTeamMessage.length > 1 && message.length > 4) {
      return isTeamMessage[1];
    }
    return undefined;
  }

  private isPlayerMessage(message: string): string | undefined {
    const isPlayerMessage = message.match(PLAYER_REGEX);
    if (isPlayerMessage && isPlayerMessage.length > 1 && message.length > 4) {
      return isPlayerMessage[1];
    }
    return undefined;
  }

  private convertBlockToChatMessage(
    message: string,
    block: Block,
  ): ChatMessage {
    return {
      hashCode: block.hash,
      player: block.player,
      team: block.team,
      identity: block.identity,
      message,
    };
  }
}
