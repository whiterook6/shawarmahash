import { describe, it } from "node:test";
import { Game } from "./game";
import { Chain } from "../chain/chain";
import expect from "expect";
import { BlockFaker } from "../block/block.faker";

describe("Game", () => {
  describe("Scores", () => {
    it("Can get the score for a player", () => {
      const chains = new Map<string, Chain>();
      chains.set(
        "TIM",
        BlockFaker.many(10, (index) => {
          return {
            player: "TIM",
            identity: "b989bcb4a39c769d",
            timestamp: 1767315426 + index * 2,
          };
        }),
      );
      chains.set(
        "ASD",
        BlockFaker.many(5, (index) => {
          return {
            player: "ASD",
            identity: "727f8fc5f18ce498",
            timestamp: 1767315426 + index * 2 + 1,
          };
        }),
      );
      const game = new Game();
      game.setChains(chains);
      expect(game.getPlayerScore("b989bcb4a39c769d")).toBe(10);
      expect(game.getPlayerScore("727f8fc5f18ce498")).toBe(5);
    });

    it("aggregates all-time scores by identity and uses the most recent name", () => {
      const chains = new Map<string, Chain>();
      chains.set(
        "TST",
        BlockFaker.many(5, (index) => {
          return {
            player: index < 3 ? "TIM" : "MIT",
            identity: "b989bcb4a39c769d",
            timestamp: 1767315426 + index,
          };
        }),
      );
      chains.set(
        "TMO",
        BlockFaker.many(2, (index) => {
          return {
            player: "TMO",
            identity: "b989bcb4a39c769d",
            timestamp: 1767315432 + index,
          };
        }),
      );
      chains.set(
        "ASD",
        BlockFaker.many(4, (index) => {
          return {
            player: "TIM",
            identity: "727f8fc5f18ce498",
            timestamp: 1767315426 + index,
          };
        }),
      );

      const game = new Game();
      game.setChains(chains);

      expect(game.getAllPlayerScores()).toEqual([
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
      expect(game.getTopPlayers()).toEqual([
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
  });
});
