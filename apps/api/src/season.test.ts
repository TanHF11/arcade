import { describe, expect, it } from "vitest";

import { openDatabase } from "./db.ts";
import { ProgressService } from "./progress.ts";
import { SEASON, SeasonService, xpFor } from "./season.ts";
import { LeaderboardService } from "./service.ts";

const START = Date.UTC(2026, 11, 5, 12, 0, 0);

function setup() {
  const db = openDatabase(":memory:");
  const progress = new ProgressService(db);
  const leaderboard = new LeaderboardService(db);
  return {
    db,
    progress,
    leaderboard,
    season: new SeasonService(db, progress),
  };
}

function play(
  leaderboard: LeaderboardService,
  userId: string,
  gameId: string,
  score: number,
  mode: "normal" | "daily",
  now: number,
): void {
  const run = leaderboard.createRun({ gameId, mode, userId, now });
  leaderboard.submitScore({
    runId: run.runId,
    runToken: run.runToken,
    score,
    durationMs: Math.max(5000, score * 10),
    inputMode: "keyboard",
    now: now + 1,
  });
}

describe("SeasonService", () => {
  it("starts at level 1 and claims the entry reward once", () => {
    const { season, progress } = setup();
    const view = season.get("u1", START);

    expect(view.xp).toBe(0);
    expect(view.level).toBe(1);
    expect(view.tiers[0]?.claimable).toBe(true);

    expect(season.claim("u1", "t1", START)).toEqual({
      ok: true,
      reward: { type: "coins", amount: 30 },
      balance: 30,
    });
    expect(progress.getBalance("u1")).toBe(30);
    expect(season.claim("u1", "t1", START)).toEqual({
      ok: false,
      reason: "ALREADY_CLAIMED",
    });
  });

  it("computes xp from runs, daily runs, distinct games and best score", () => {
    const { season, leaderboard } = setup();
    play(leaderboard, "u1", "snake", 100, "normal", START);
    play(leaderboard, "u1", "tetris", 50, "daily", START + 1000);

    const stats = { runs: 2, daily_runs: 1, distinct_games: 2, max_score: 100 };
    expect(xpFor(stats)).toBe(102);

    const view = season.get("u1", START + 2000);
    expect(view.xp).toBe(102);
    expect(view.level).toBe(2);
    expect(view.nextXp).toBe(250);
    expect(view.tiers.find((tier) => tier.id === "t2")?.claimable).toBe(true);
    expect(view.tiers.find((tier) => tier.id === "t3")?.claimable).toBe(false);
  });

  it("grants cosmetic items and locks unreached tiers", () => {
    const { season, leaderboard, db } = setup();
    play(leaderboard, "u1", "snake", 100, "normal", START);
    play(leaderboard, "u1", "tetris", 50, "daily", START + 1000);

    expect(season.claim("u1", "t3", START + 2000)).toEqual({
      ok: false,
      reason: "LOCKED",
    });

    const result = season.claim("u1", "t2", START + 2000);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.reward).toEqual({
        type: "item",
        itemId: "frame-neon",
      });
    }

    const owned = db
      .prepare("SELECT item_id FROM user_items WHERE user_id = ? AND item_id = ?")
      .get("u1", "frame-neon") as unknown as { item_id: string } | undefined;
    expect(owned?.item_id).toBe("frame-neon");
  });

  it("rejects claims outside the season window", () => {
    const { season } = setup();
    expect(season.claim("u1", "t1", SEASON.startsAt - 1)).toEqual({
      ok: false,
      reason: "NOT_ACTIVE",
    });
    expect(season.claim("u1", "t1", SEASON.endsAt)).toEqual({
      ok: false,
      reason: "NOT_ACTIVE",
    });
  });
});
