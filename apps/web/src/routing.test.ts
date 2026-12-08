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
      daily: false,
    });
  });

  it("parses a daily play route", () => {
    expect(parseRoute("#/play/neon-dodge/daily")).toEqual({
      name: "play",
      slug: "neon-dodge",
      daily: true,
    });
  });

  it("parses auth routes", () => {
    expect(parseRoute("#/auth")).toEqual({ name: "auth", mode: "login" });
    expect(parseRoute("#/auth/register")).toEqual({
      name: "auth",
      mode: "register",
    });
  });

  it("parses the passport route", () => {
    expect(parseRoute("#/passport")).toEqual({ name: "passport" });
  });

  it("parses the shop route", () => {
    expect(parseRoute("#/shop")).toEqual({ name: "shop" });
  });

  it("parses the settings route", () => {
    expect(parseRoute("#/settings")).toEqual({ name: "settings" });
  });

  it("parses the friends route", () => {
    expect(parseRoute("#/friends")).toEqual({ name: "friends" });
  });

  it("parses the replay route", () => {
    expect(parseRoute("#/replay/snake")).toEqual({
      name: "replay",
      slug: "snake",
    });
  });

  it("parses the guild route", () => {
    expect(parseRoute("#/guild")).toEqual({ name: "guild" });
  });

  it("parses the party route", () => {
    expect(parseRoute("#/party")).toEqual({ name: "party" });
  });

  it("parses the phone controller route", () => {
    expect(parseRoute("#/controller/ABC123")).toEqual({
      name: "controller",
      code: "ABC123",
    });
  });

  it("parses a custom seed play route", () => {
    expect(parseRoute("#/play/snake/seed/12345")).toEqual({
      name: "play",
      slug: "snake",
      daily: false,
      customSeed: 12345,
    });
  });

  it("parses the challenges route", () => {
    expect(parseRoute("#/challenges")).toEqual({ name: "challenges" });
  });

  it("parses the developers route", () => {
    expect(parseRoute("#/developers")).toEqual({ name: "developers" });
  });

  it("round-trips through routeToHash", () => {
    const detail = { name: "detail" as const, slug: "neon-dodge" };
    const play = { name: "play" as const, slug: "neon-dodge", daily: false };
    const daily = { name: "play" as const, slug: "neon-dodge", daily: true };
    const auth = { name: "auth" as const, mode: "register" as const };

    expect(parseRoute(routeToHash(detail))).toEqual(detail);
    expect(parseRoute(routeToHash(play))).toEqual(play);
    expect(parseRoute(routeToHash(daily))).toEqual(daily);
    expect(parseRoute(routeToHash(auth))).toEqual(auth);
    expect(parseRoute(routeToHash({ name: "lobby" }))).toEqual({ name: "lobby" });
  });
});
