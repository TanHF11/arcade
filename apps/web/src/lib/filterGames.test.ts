import { describe, expect, it } from "vitest";

import { collectTags, filterGames } from "./filterGames";

const games = [
  { title: "NEON DODGE", description: "闪避红块", tags: ["街机", "反应"] },
  { title: "PADDLE DUEL", description: "双人对打", tags: ["体育", "反应"] },
  { title: "SNAKE", description: "吃豆变长", tags: ["经典"] },
];

describe("filterGames", () => {
  it("returns everything with no query and no tag", () => {
    expect(filterGames(games, "", null)).toHaveLength(3);
    expect(filterGames(games, "   ", null)).toHaveLength(3);
  });

  it("matches title case-insensitively", () => {
    expect(filterGames(games, "neon", null).map((game) => game.title)).toEqual([
      "NEON DODGE",
    ]);
  });

  it("matches description and tags", () => {
    expect(filterGames(games, "吃豆", null)[0]?.title).toBe("SNAKE");
    expect(filterGames(games, "反应", null)).toHaveLength(2);
  });

  it("filters by tag", () => {
    expect(filterGames(games, "", "经典").map((game) => game.title)).toEqual(["SNAKE"]);
  });

  it("combines query and tag", () => {
    expect(filterGames(games, "对打", "体育")).toHaveLength(1);
    expect(filterGames(games, "对打", "经典")).toHaveLength(0);
  });
});

describe("collectTags", () => {
  it("returns unique sorted tags", () => {
    expect(collectTags(games)).toEqual(["体育", "反应", "经典", "街机"].sort((a, b) =>
      a.localeCompare(b, "zh-Hans-CN"),
    ));
  });
});
