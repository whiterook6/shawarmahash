import { Mutex, MutexInterface } from "async-mutex";
import { Block } from "../block/block";
import { broadcast } from "../broadcast/instance";
import { TO_TEAM } from "../broadcast/broadcast";
import { PlayerJoinedMessage } from "../broadcast/broadcast.types";
import { Chain } from "../chain/chain";
import { ChatService } from "../chat/chat.service";
import { getDatabaseService } from "../database";
import { Difficulty } from "../difficulty/difficulty";
import { EnvController } from "../env";
import { NotFoundError, ValidationError } from "../error/errors";
import { IdentityService } from "../identity";
import { Player } from "../player/player";
import { TeamScore } from "../score/score";
import { Timestamp } from "../timestamp/timestamp";

export type TeamMiningInfo = {
  team: string;
  index: number;
  previousHash: string;
  previousTimestamp: number;
  difficulty: string;
};

export type ChainState = {
  recent: Block[];
  difficulty: string;
};

type TeamScoreRow = {
  team: string;
  score: number;
};

const teamMutexes = new Map<string, MutexInterface>();
const DIFFICULTY_WINDOW = 201;

function getTeamMutex(team: string): MutexInterface {
  if (!teamMutexes.has(team)) {
    teamMutexes.set(team, new Mutex());
  }
  return teamMutexes.get(team)!;
}

export class TeamsService {
  getTopTeams(): TeamScore[] {
    return this.getAllTeamScores()
      .filter((teamScore) => teamScore.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  }

  getAllTeamScores(): TeamScore[] {
    const rows = getDatabaseService()
      .prepare(
        `SELECT team, COUNT(*) as score
         FROM blocks
         GROUP BY team
         ORDER BY team ASC`,
      )
      .all() as TeamScoreRow[];

    return rows.map((row) => ({
      team: row.team,
      score: Number(row.score),
    }));
  }

  getTeamScore(team: string): { team: string; score: number } {
    this.requireTeam(team);
    const row = getDatabaseService()
      .prepare(
        `SELECT COUNT(*) as score
         FROM blocks
         WHERE team = :team`,
      )
      .get({ team }) as { score: number } | undefined;

    return { team, score: Number(row?.score ?? 0) };
  }

  getTeamPlayers(team: string): Player[] {
    this.requireTeam(team);
    return getDatabaseService()
      .prepare(
        `SELECT DISTINCT player, identity
         FROM blocks
         WHERE team = :team
         ORDER BY player ASC, identity ASC`,
      )
      .all({ team }) as Player[];
  }

  getTeamNames(): string[] {
    const rows = getDatabaseService()
      .prepare(`SELECT DISTINCT team FROM blocks ORDER BY team ASC`)
      .all() as { team: string }[];
    return rows.map((row) => row.team);
  }

  loadChain(team: string): Chain {
    const rows = getDatabaseService()
      .prepare(
        `SELECT *
         FROM blocks
         WHERE team = :team
         ORDER BY "index" ASC`,
      )
      .all({ team }) as Record<string, unknown>[];

    return rows.map((row) => this.mapBlock(row));
  }

  verifyChain(team: string): void {
    const chain = this.loadChain(team);
    const verificationError = Chain.verifyChain(chain);
    if (verificationError) {
      throw new Error(
        `Chain verification failed for ${team}: ${verificationError}`,
      );
    }
  }

  verifyAllChains(): void {
    for (const team of this.getTeamNames()) {
      this.verifyChain(team);
    }
  }

  getTeamMiningInfo(team: string): TeamMiningInfo {
    const chainState = this.getChainState(team);
    const recent = chainState.recent;

    if (recent.length === 0) {
      return {
        team,
        index: -1,
        previousHash: Block.GENESIS_PREVIOUS_HASH,
        previousTimestamp: 0,
        difficulty: Difficulty.DEFAULT_DIFFICULTY_HASH,
      };
    }

    const lastBlock = recent[recent.length - 1];
    return {
      team,
      index: lastBlock.index,
      previousHash: lastBlock.hash,
      previousTimestamp: lastBlock.timestamp,
      difficulty: chainState.difficulty,
    };
  }

  getChainState(team: string): ChainState {
    const chain = this.loadRecentBlocks(team);
    if (chain.length === 0) {
      return {
        recent: [],
        difficulty: Difficulty.DEFAULT_DIFFICULTY_HASH,
      };
    }

    const difficulty = Difficulty.getDifficultyTargetFromChain(chain);
    return {
      recent: chain.slice(-5).map((block) => ({
        hash: block.hash,
        previousHash: block.previousHash,
        player: block.player,
        team: block.team,
        identity: block.identity,
        timestamp: block.timestamp,
        nonce: block.nonce,
        index: block.index,
      })),
      difficulty,
    };
  }

  async submitBlock(args: {
    team: string;
    previousHash: string;
    player: string;
    nonce: number;
    identity: string;
    hash: string;
    data?: Record<string, unknown>;
  }): Promise<{
    team: string;
    recent: Block[];
    difficulty: string;
  }> {
    const { team, previousHash, player, nonce, identity, hash, data } = args;
    const derivedIdentity = new IdentityService().generateDerivedIdentityToken({
      identityToken: identity,
      secret: EnvController.env.IDENTITY_SECRET,
    });

    const chainState = await getTeamMutex(team).runExclusive(() => {
      return this.submitVerifiedBlock({
        previousHash,
        player,
        team,
        nonce,
        identity: derivedIdentity,
        hash,
        data,
      });
    });

    return {
      team,
      ...chainState,
    };
  }

  private submitVerifiedBlock(args: {
    previousHash: string;
    hash: string;
    player: string;
    identity: string;
    team: string;
    nonce: number;
    data?: Record<string, unknown>;
  }): ChainState {
    const { team, previousHash, identity, player } = args;
    const isGenesisBlock = previousHash === Block.GENESIS_PREVIOUS_HASH;
    let newBlock: Block | undefined;
    let isNewPlayer = false;

    getDatabaseService().transaction(() => {
      const chainExists = this.teamExists(team);
      isNewPlayer = this.isNewIdentity(identity);

      if (isGenesisBlock && chainExists) {
        throw new ValidationError({
          team: [
            `Team ${team} already exists. Cannot submit genesis block to existing chain.`,
          ],
        });
      } else if (isGenesisBlock) {
        newBlock = {
          ...args,
          index: 0,
          timestamp: Timestamp.now(),
          data: args.data,
        };

        const error = Chain.verifyGenesisBlock(newBlock);
        if (error) {
          throw new ValidationError({
            team: [`Invalid genesis block: ${error}`],
          });
        }

        this.insertBlock(newBlock);
      } else if (!chainExists) {
        throw new ValidationError({
          team: [`Team ${team} does not exist. Mine a genesis block first.`],
        });
      } else {
        const teamChain = this.loadRecentBlocks(team);
        newBlock = Chain.verifyIncomingBlock(
          { ...args, data: args.data },
          teamChain,
        );
        this.insertBlock(newBlock);
      }
    });

    const chainState = this.getChainState(team);

    broadcast.cast(
      {
        type: "blockSubmitted",
        payload: {
          team,
          ...chainState,
        },
      },
      TO_TEAM(team),
    );

    if (isGenesisBlock) {
      broadcast.cast({
        type: "teamCreated",
        payload: {
          team,
        },
      });
    }

    if (isNewPlayer) {
      const playerJoined: PlayerJoinedMessage = {
        type: "playerJoined",
        payload: {
          player,
          team,
          identity,
        },
      };
      broadcast.cast(playerJoined);
    }

    if (args.data && newBlock) {
      this.parseBlockData(newBlock, args.data);
    }

    return chainState;
  }

  private parseBlockData(block: Block, data: Record<string, unknown>): void {
    switch (data.type) {
      case "chat_message":
        if (typeof data.message === "string") {
          new ChatService().handleChatMessage(data.message, block);
        }
        break;
    }
  }

  private insertBlock(block: Block): void {
    getDatabaseService()
      .prepare(
        `INSERT INTO blocks (
          hash,
          previousHash,
          "index",
          player,
          team,
          identity,
          timestamp,
          nonce,
          data
        ) VALUES (
          :hash,
          :previousHash,
          :index,
          :player,
          :team,
          :identity,
          :timestamp,
          :nonce,
          :data
        )`,
      )
      .run({
        hash: block.hash,
        previousHash: block.previousHash,
        index: block.index,
        player: block.player,
        team: block.team,
        identity: block.identity,
        timestamp: block.timestamp,
        nonce: block.nonce,
        data: JSON.stringify(block.data ?? {}),
      });
  }

  private loadRecentBlocks(team: string): Block[] {
    const rows = getDatabaseService()
      .prepare(
        `SELECT *
         FROM blocks
         WHERE team = :team
         ORDER BY "index" DESC
         LIMIT :limit`,
      )
      .all({ team, limit: DIFFICULTY_WINDOW }) as Record<string, unknown>[];

    return rows.map((row) => this.mapBlock(row)).reverse();
  }

  private mapBlock(row: Record<string, unknown>): Block {
    return {
      hash: row.hash,
      previousHash: row.previousHash,
      index: row.index,
      player: row.player,
      team: row.team,
      identity: row.identity,
      timestamp: row.timestamp,
      nonce: row.nonce,
      data: typeof row.data === "string" ? JSON.parse(row.data) : undefined,
    } as Block;
  }

  private teamExists(team: string): boolean {
    const row = getDatabaseService()
      .prepare(`SELECT 1 as found FROM blocks WHERE team = :team LIMIT 1`)
      .get({ team });
    return row !== undefined;
  }

  private requireTeam(team: string): void {
    if (!this.teamExists(team)) {
      throw new NotFoundError(`Team ${team} not found`);
    }
  }

  private isNewIdentity(identity: string): boolean {
    const row = getDatabaseService()
      .prepare(
        `SELECT 1 as found FROM blocks WHERE identity = :identity LIMIT 1`,
      )
      .get({ identity });
    return row === undefined;
  }
}
