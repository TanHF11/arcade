import { describe, expect, it } from "vitest";

import { parseRoute, routeToHash } from "./routing";

describe("parseRoute", () => {
  it("defaults to the lobby", () => {
    expect(parseRoute("")).toEqual({ name: "lobby" });
    expect(parseRoute("#/")).toEqual({ name: "lobby" });
    expect(parseRoute("#/unknown")).toEqual({ name: "lobby" });
  });

  it("parses a game detail route", () => {
    expect(parseRoute("#/games/neon-dodge")).toEqual({
      name: "detail",
      slug: "neon-dodge",
    });
  });

  it("parses a play route", () => {
    expect(parseRoute("#/play/neon-dodge")).toEqual({
      name: "play",
      slug: "neon-dodge",
    });
  });

  it("round-trips through routeToHash", () => {
    const detail = { name: "detail" as const, slug: "neon-dodge" };
    const play = { name: "play" as const, slug: "neon-dodge" };

    expect(parseRoute(routeToHash(detail))).toEqual(detail);
    expect(parseRoute(routeToHash(play))).toEqual(play);
    expect(parseRoute(routeToHash({ name: "lobby" }))).toEqual({ name: "lobby" });
  });
});
