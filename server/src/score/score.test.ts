import { describe, it } from "node:test";
import expect from "expect";
import { BlockFaker } from "../block/block.faker";
import { Score } from "./score";

describe("Score", () => {
  describe("getAllPlayerScores", () => {
    it("aggregates by identity and uses the name from the latest timestamp", () => {
      const chain = [
        BlockFaker.one({
          player: "TIM",
          identity: "b989bcb4a39c769d",
          timestamp: 100,
          index: 0,
        }),
        BlockFaker.one({
          player: "MIT",
          identity: "b989bcb4a39c769d",
          timestamp: 200,
          index: 1,
        }),
        BlockFaker.one({
          player: "OLD",
          identity: "b989bcb4a39c769d",
          timestamp: 150,
          index: 2,
        }),
        BlockFaker.one({
          player: "ASD",
          identity: "727f8fc5f18ce498",
          timestamp: 180,
          index: 3,
        }),
      ];

      expect(Score.getAllPlayerScores(chain)).toEqual([
        {
          player: "ASD",
          identity: "727f8fc5f18ce498",
          score: 1,
        },
        {
          player: "MIT",
          identity: "b989bcb4a39c769d",
          score: 3,
        },
      ]);
    });
  });
});
