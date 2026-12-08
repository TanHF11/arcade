import { describe, expect, it } from "vitest";

import { recommendGames } from "./recommendations";

const games = [
  { slug: "snake", title: "SNAKE", tags: ["经典", "反应"] },
  { slug: "tetris", title: "TETRIS", tags: ["经典", "益智"] },
  { slug: "2048", title: "2048", tags: ["益智"] },
  { slug: "dino", title: "DINO", tags: ["反应"] },
  { slug: "memory", title: "MEMORY", tags: ["记忆"] },
];

describe("recommendGames", () => {
  it("uses recent tags to rank games", () => {
    const result = recommendGames(games, ["snake"], 2);
    expect(result.map((game) => game.slug)).toEqual(["dino", "tetris"]);
  });

  it("excludes recently played games", () => {
    const result = recommendGames(games, ["snake", "tetris"], 5);
    expect(result.some((game) => game.slug === "snake")).toBe(false);
    expect(result.some((game) => game.slug === "tetris")).toBe(false);
  });

  it("falls back to the first games without history", () => {
    expect(recommendGames(games, [], 2).map((game) => game.slug)).toEqual([
      "snake",
      "tetris",
    ]);
  });
});
