import { describe, expect, it } from "vitest";
import { dailyCoinsForDate } from "@arcade/shared";

import { openDatabase } from "./db.ts";
import { ProgressService } from "./progress.ts";
import { LeaderboardService, utcDateString } from "./service.ts";

function setup() {
  const db = openDatabase(":memory:");
  return {
    db,
    progress: new ProgressService(db),
    leaderboard: new LeaderboardService(db),
  };
}

describe("ProgressService", () => {
  it("grants and spends coins with an audit trail", () => {
    const { progress } = setup();

    expect(progress.grant("u1", 50, "test", null, 1000)).toBe(50);
    expect(progress.getBalance("u1")).toBe(50);

    expect(progress.spend("u1", 30, "shop", "frame-1", 2000)).toEqual({
      ok: true,
      balance: 20,
    });

    expect(progress.spend("u1", 100, "shop", "frame-2", 3000)).toEqual({
      ok: false,
      reason: "INSUFFICIENT_FUNDS",
    });

    const txns = progress.listTransactions("u1");
    expect(txns.map((txn) => txn.delta)).toEqual([-30, 50]);
    expect(txns[0]?.balanceAfter).toBe(20);
  });

  it("claims the daily bonus only once per UTC day", () => {
    const { progress } = setup();
    const now = Date.UTC(2026, 0, 15, 12, 0, 0);
    const amount = dailyCoinsForDate(utcDateString(now));

    expect(progress.claimDaily("u1", now)).toEqual({
      ok: true,
      amount,
      balance: amount,
    });
    expect(progress.claimDaily("u1", now + 1000)).toEqual({
      ok: false,
      reason: "ALREADY_CLAIMED",
    });
    expect(progress.getProfile("u1", now).dailyClaimed).toBe(true);
    expect(progress.getProfile("u1", now).dailyCoins).toBe(amount);
    expect(
      progress.claimDaily("u1", now + 24 * 60 * 60 * 1000).ok,
    ).toBe(true);
  });

  it("unlocks achievements after a scored run", () => {
    const { progress, leaderboard } = setup();

    const run = leaderboard.createRun({
      gameId: "snake",
      mode: "normal",
      userId: "u1",
      now: 1000,
    });
    const submitted = leaderboard.submitScore({
      runId: run.runId,
      runToken: run.runToken,
      score: 120,
      durationMs: 10_000,
      inputMode: "keyboard",
      now: 2000,
    });
    expect(submitted.ok).toBe(true);
    if (submitted.ok) {
      expect(submitted.userId).toBe("u1");
    }

    const result = progress.recordResult({ userId: "u1", now: 3000 });
    expect(result.unlocked.map((achievement) => achievement.code).sort()).toEqual([
      "first_run",
      "score_100",
    ]);
    expect(result.balance).toBe(40);

    const again = progress.recordResult({ userId: "u1", now: 4000 });
    expect(again.unlocked).toHaveLength(0);
    expect(again.balance).toBe(40);

    const profile = progress.getProfile("u1", 4000);
    expect(profile.unlockedCount).toBe(2);
    expect(profile.level).toBe(2);
    expect(profile.achievements.filter((item) => item.unlockedAt !== null)).toHaveLength(2);
  });

  it("unlocks the daily achievement for daily runs", () => {
    const { progress, leaderboard } = setup();
    const now = Date.UTC(2026, 0, 15, 12, 0, 0);

    const run = leaderboard.createRun({
      gameId: "snake",
      mode: "daily",
      userId: "u1",
      now,
    });
    leaderboard.submitScore({
      runId: run.runId,
      runToken: run.runToken,
      score: 10,
      durationMs: 2000,
      inputMode: "touch",
      now: now + 1000,
    });

    const result = progress.recordResult({ userId: "u1", now: now + 2000 });
    expect(result.unlocked.map((achievement) => achievement.code)).toContain(
      "daily_run",
    );
  });

  it("unlocks the gamepad achievement for gamepad runs", () => {
    const { progress, leaderboard } = setup();

    const run = leaderboard.createRun({
      gameId: "snake",
      mode: "normal",
      userId: "u1",
      now: 1000,
    });
    leaderboard.submitScore({
      runId: run.runId,
      runToken: run.runToken,
      score: 10,
      durationMs: 2000,
      inputMode: "gamepad",
      now: 2000,
    });

    const result = progress.recordResult({ userId: "u1", now: 3000 });
    expect(result.unlocked.map((achievement) => achievement.code)).toContain(
      "gamepad_run",
    );
    expect(progress.getProfile("u1", 3000).gamepadRuns).toBe(1);
  });

  it("does not grant achievements to anonymous runs", () => {
    const { progress, leaderboard } = setup();
    const run = leaderboard.createRun({ gameId: "snake", now: 1000 });
    const submitted = leaderboard.submitScore({
      runId: run.runId,
      runToken: run.runToken,
      score: 120,
      durationMs: 10_000,
      inputMode: "keyboard",
      now: 2000,
    });

    expect(submitted.ok).toBe(true);
    if (submitted.ok) {
      expect(submitted.userId).toBeUndefined();
    }
    expect(progress.getProfile("u1").unlockedCount).toBe(0);
  });
});
