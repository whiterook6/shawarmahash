import { Chain } from "../chain/chain";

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
    return Chain.getPlayerBlocks(chain, identity).length;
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

    const playerScores = new Map<string, PlayerScore>();
    for (const block of chain) {
      const current = playerScores.get(block.identity);
      if (!current) {
        playerScores.set(block.identity, {
          player: block.player,
          identity: block.identity,
          score: 1,
        });
        continue;
      }

      current.score += 1;
      current.player = block.player;
    }

    return Array.from(playerScores.values()).sort((a, b) =>
      a.player.localeCompare(b.player),
    );
  },
};
