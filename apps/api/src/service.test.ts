import { describe, expect, it } from "vitest";

import { openDatabase } from "./db.ts";
import {
  LeaderboardService,
  dailySeed,
  utcDateString,
  type InputMode,
} from "./service.ts";

function createService() {
  return new LeaderboardService(openDatabase(":memory:"));
}

function submit(
  service: LeaderboardService,
  gameId: string,
  score: number,
  inputMode: InputMode,
  now: number,
) {
  const run = service.createRun({ gameId, now });
  return service.submitScore({
    runId: run.runId,
    runToken: run.runToken,
    score,
    durationMs: Math.max(1000, score * 10),
    inputMode,
    now: now + 1,
  });
}

describe("LeaderboardService", () => {
  it("issues a run and accepts a valid score", () => {
    const service = createService();
    const run = service.createRun({ gameId: "neon-dodge", now: 1000 });

    expect(run.runToken.length).toBeGreaterThan(0);
    expect(run.seed).toBeGreaterThanOrEqual(0);

    const result = service.submitScore({
      runId: run.runId,
      runToken: run.runToken,
      score: 500,
      durationMs: 10_000,
      inputMode: "keyboard",
      now: 2000,
    });

    expect(result).toEqual({ ok: true, rank: 1 });
  });

  it("rejects a reused run", () => {
    const service = createService();
    const run = service.createRun({ gameId: "demo", now: 1000 });
    const submission = {
      runId: run.runId,
      runToken: run.runToken,
      score: 100,
      durationMs: 2000,
      inputMode: "keyboard" as const,
      now: 2000,
    };

    expect(service.submitScore(submission)).toEqual({ ok: true, rank: 1 });
    expect(service.submitScore(submission)).toEqual({
      ok: false,
      reason: "RUN_ALREADY_USED",
    });
  });

  it("rejects an invalid token", () => {
    const service = createService();
    const run = service.createRun({ gameId: "demo", now: 1000 });

    expect(
      service.submitScore({
        runId: run.runId,
        runToken: "wrong",
        score: 100,
        durationMs: 2000,
        inputMode: "keyboard",
        now: 2000,
      }),
    ).toEqual({ ok: false, reason: "INVALID_TOKEN" });
  });

  it("rejects an unknown run", () => {
    const service = createService();

    expect(
      service.submitScore({
        runId: "missing",
        runToken: "token",
        score: 100,
        durationMs: 2000,
        inputMode: "keyboard",
        now: 2000,
      }),
    ).toEqual({ ok: false, reason: "RUN_NOT_FOUND" });
  });

  it("rejects an expired run", () => {
    const service = createService();
    const run = service.createRun({ gameId: "demo", now: 0 });

    expect(
      service.submitScore({
        runId: run.runId,
        runToken: run.runToken,
        score: 100,
        durationMs: 2000,
        inputMode: "keyboard",
        now: 11 * 60 * 1000,
      }),
    ).toEqual({ ok: false, reason: "RUN_EXPIRED" });
  });

  it("rejects implausible scores", () => {
    const service = createService();
    const run = service.createRun({ gameId: "demo", now: 0 });

    expect(
      service.submitScore({
        runId: run.runId,
        runToken: run.runToken,
        score: 100_000,
        durationMs: 1000,
        inputMode: "keyboard",
        now: 1000,
      }),
    ).toEqual({ ok: false, reason: "IMPLAUSIBLE_SCORE" });
  });

  it("rejects invalid input modes", () => {
    const service = createService();
    const run = service.createRun({ gameId: "demo", now: 0 });

    expect(
      service.submitScore({
        runId: run.runId,
        runToken: run.runToken,
        score: 100,
        durationMs: 2000,
        inputMode: "arcade" as unknown as InputMode,
        now: 1000,
      }),
    ).toEqual({ ok: false, reason: "INVALID_INPUT_MODE" });
  });

  it("orders and filters the leaderboard", () => {
    const service = createService();
    expect(submit(service, "demo", 100, "keyboard", 1000)).toMatchObject({ ok: true });
    expect(submit(service, "demo", 300, "keyboard", 2000)).toMatchObject({ ok: true });
    expect(submit(service, "demo", 200, "gamepad", 3000)).toMatchObject({ ok: true });

    const keyboard = service.leaderboard({ gameId: "demo", inputMode: "keyboard" });
    expect(keyboard.map((entry) => entry.score)).toEqual([300, 100]);
    expect(keyboard[0]?.rank).toBe(1);

    const all = service.leaderboard({ gameId: "demo" });
    expect(all.map((entry) => entry.score)).toEqual([300, 200, 100]);
  });

  it("clamps the leaderboard limit", () => {
    const service = createService();
    for (let index = 0; index < 5; index += 1) {
      submit(service, "demo", 10 * (index + 1), "keyboard", 1000 + index * 10);
    }

    expect(service.leaderboard({ gameId: "demo", limit: 2 })).toHaveLength(2);
    expect(service.leaderboard({ gameId: "demo", limit: 0 })).toHaveLength(1);
  });

  it("derives a stable daily seed from UTC date and game", () => {
    const now = Date.UTC(2026, 0, 15, 12, 0, 0);
    expect(utcDateString(now)).toBe("2026-01-15");
    expect(dailySeed("demo", "2026-01-15")).toBe(
      dailySeed("demo", "2026-01-15"),
    );
    expect(dailySeed("demo", "2026-01-15")).not.toBe(
      dailySeed("demo", "2026-01-16"),
    );
  });

  it("uses the daily seed for daily runs", () => {
    const service = createService();
    const now = Date.UTC(2026, 0, 15, 12, 0, 0);
    const run = service.createRun({ gameId: "demo", mode: "daily", now });

    expect(run.seed).toBe(dailySeed("demo", "2026-01-15"));
  });

  it("isolates daily leaderboards by date and mode", () => {
    const service = createService();
    const dayOne = Date.UTC(2026, 0, 15, 12, 0, 0);
    const dayTwo = Date.UTC(2026, 0, 16, 12, 0, 0);

    const submitDaily = (now: number, score: number): void => {
      const run = service.createRun({ gameId: "demo", mode: "daily", now });
      const result = service.submitScore({
        runId: run.runId,
        runToken: run.runToken,
        score,
        durationMs: 10_000,
        inputMode: "keyboard",
        now: now + 1,
      });
      expect(result.ok).toBe(true);
    };

    submitDaily(dayOne, 100);
    submitDaily(dayTwo, 200);

    expect(
      service.leaderboard({
        gameId: "demo",
        mode: "daily",
        date: "2026-01-15",
      }).map((entry) => entry.score),
    ).toEqual([100]);

    expect(
      service.leaderboard({
        gameId: "demo",
        mode: "daily",
        date: "2026-01-16",
      }).map((entry) => entry.score),
    ).toEqual([200]);

    expect(
      service.leaderboard({ gameId: "demo", mode: "daily", date: "2026-01-17" }),
    ).toHaveLength(0);

    expect(service.leaderboard({ gameId: "demo", mode: "normal" })).toHaveLength(0);
  });
});
