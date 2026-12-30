import { Block } from "../block/block";
import { getGame } from "../context";
import { Difficulty } from "../difficulty/difficulty";
import { EnvController } from "../env";
import { IdentityService } from "../identity";
import { Player } from "../player/player";
import { TeamScore } from "../score/score";

export type TeamMiningInfo = {
  team: string;
  index: number;
  previousHash: string;
  previousTimestamp: number;
  difficulty: string;
};

export class TeamsService {
  getTopTeams(): TeamScore[] {
    return getGame().getTopTeams();
  }

  getAllTeamScores(): TeamScore[] {
    return getGame().getAllTeamScores();
  }

  getTeamScore(team: string): { team: string; score: number } {
    const score = getGame().getTeamScore(team);
    return { team, score };
  }

  getTeamPlayers(team: string): Player[] {
    return getGame().getTeamPlayers(team);
  }

  getTeamMiningInfo(team: string): TeamMiningInfo {
    const chainState = getGame().getChainState(team);
    const recent = chainState.recent;

    // If there's no chain (genesis block case)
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

    const chainState = await getGame().submitBlock({
      previousHash,
      player,
      team,
      nonce,
      identity: derivedIdentity,
      hash,
      data,
    });

    return {
      team,
      ...chainState,
    };
  }
}
