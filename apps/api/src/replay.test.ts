import { describe, expect, it } from "vitest";

import { openDatabase } from "./db.ts";
import { ReplayService, type ReplayRecord } from "./replay.ts";
import { LeaderboardService } from "./service.ts";

function setup() {
  const db = openDatabase(":memory:");
  const leaderboard = new LeaderboardService(db);
  return { db, leaderboard, replays: new ReplayService(db) };
}

function replayFor(seed: number, score: number): ReplayRecord {
  return {
    version: 1,
    seed,
    tickRate: 60,
    totalTicks: 120,
    inputLog: [
      { tick: 10, actions: [{ a: "jump", p: "down" }] },
      { tick: 12, actions: [{ a: "jump", p: "up" }] },
    ],
    result: { score, checksum: "deadbeef" },
  };
}

function play(
  leaderboard: LeaderboardService,
  gameId: string,
  score: number,
  mode: "normal" | "daily",
  now: number,
): { runId: string; runToken: string } {
  const run = leaderboard.createRun({ gameId, mode, userId: "u1", now });
  leaderboard.submitScore({
    runId: run.runId,
    runToken: run.runToken,
    score,
    durationMs: 10_000,
    inputMode: "keyboard",
    now: now + 1,
  });
  return run;
}

describe("ReplayService", () => {
  it("stores a replay and returns the top normal replay", () => {
    const { leaderboard, replays } = setup();
    const now = Date.now();
    const run = play(leaderboard, "snake", 100, "normal", now);

    expect(replays.save(run.runId, run.runToken, replayFor(7, 100), now + 2)).toEqual({
      ok: true,
    });

    const top = replays.top("snake", "normal");
    expect(top?.score).toBe(100);
    expect(top?.replay.seed).toBe(7);
    expect(top?.replay.inputLog).toHaveLength(2);
  });

  it("rejects wrong tokens and invalid actions", () => {
    const { leaderboard, replays } = setup();
    const run = play(leaderboard, "snake", 100, "normal", 1000);

    expect(replays.save(run.runId, "wrong", replayFor(7, 100))).toEqual({
      ok: false,
      reason: "TOKEN_MISMATCH",
    });

    const invalid = replayFor(7, 100) as unknown as {
      inputLog: Array<{ tick: number; actions: Array<{ a: string; p: string }> }>;
    };
    invalid.inputLog[0] = { tick: 1, actions: [{ a: "teleport", p: "down" }] };
    expect(replays.save(run.runId, run.runToken, invalid)).toEqual({
      ok: false,
      reason: "INVALID_REPLAY",
    });
  });

  it("filters daily replays by date seed", () => {
    const { leaderboard, replays } = setup();
    const now = Date.UTC(2026, 11, 8, 12, 0, 0);
    const run = play(leaderboard, "snake", 200, "daily", now);
    replays.save(run.runId, run.runToken, replayFor(9, 200), now + 2);

    const top = replays.top("snake", "daily", "2026-12-08");
    expect(top?.score).toBe(200);
    expect(replays.top("snake", "daily", "2026-12-09")).toBeNull();
  });

  it("returns null when no replay exists", () => {
    const { replays } = setup();
    expect(replays.top("snake", "normal")).toBeNull();
  });
});
