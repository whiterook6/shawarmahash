import { Chain, ChainController } from "../chain/chain.controller";

export type IdentityScore = {
  player: string;
  team: string;
  identity: string;
  score: number;
};

export type PlayerScore = {
  player: string;
  identity: string;
  score: number;
};

export type TeamScore = {
  team: string;
  score: number;
};

export const Score = {
  /**
   * Currently, a chain only has one team.
   */
  getTeamScore: (chain: Chain): number => {
    return chain.length;
  },

  /**
   * A single chain may have multiple identities, so this filters the chain by identity then counts the number of blocks.
   */
  getPlayerScore: (chain: Chain, identity: string): number => {
    return ChainController.getPlayerBlocks(chain, identity).length;
  },

  /**
   * Currently, a chain only has one team.
   */
  getAllTeamScores: (chain: Chain): TeamScore[] => {
    if (chain.length === 0) {
      return [];
    }
    return [
      {
        team: chain[0].team,
        score: chain.length,
      },
    ];
  },

  /**
   * Counts blocks per identity on this chain. The display name is the
   * most recent name that identity mined with on this chain.
   */
  getAllPlayerScores: (chain: Chain): PlayerScore[] => {
    if (chain.length === 0) {
      return [];
    }

    const playerScores = new Map<
      string,
      PlayerScore & { lastTimestamp: number }
    >();
    for (const block of chain) {
      const current = playerScores.get(block.identity);
      if (!current) {
        playerScores.set(block.identity, {
          player: block.player,
          identity: block.identity,
          score: 1,
          lastTimestamp: block.timestamp,
        });
        continue;
      }

      current.score += 1;
      if (block.timestamp >= current.lastTimestamp) {
        current.player = block.player;
        current.lastTimestamp = block.timestamp;
      }
    }

    return Array.from(playerScores.values())
      .map(({ player, identity, score }) => ({ player, identity, score }))
      .sort((a, b) => a.player.localeCompare(b.player));
  },
};
