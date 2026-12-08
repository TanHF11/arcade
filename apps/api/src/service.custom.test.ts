import { describe, expect, it } from "vitest";

import { openDatabase } from "./db.ts";
import { LeaderboardService } from "./service.ts";

describe("custom seed runs", () => {
  it("keeps custom seeds out of the normal leaderboard", () => {
    const db = openDatabase(":memory:");
    const service = new LeaderboardService(db);
    const now = 1000;

    const normal = service.createRun({ gameId: "snake", now });
    service.submitScore({
      runId: normal.runId,
      runToken: normal.runToken,
      score: 100,
      durationMs: 10_000,
      inputMode: "keyboard",
      now: 1001,
    });

    const custom = service.createRun({
      gameId: "snake",
      mode: "custom",
      seed: 12345,
      now: 2000,
    });
    expect(custom.seed).toBe(12345);
    service.submitScore({
      runId: custom.runId,
      runToken: custom.runToken,
      score: 500,
      durationMs: 10_000,
      inputMode: "keyboard",
      now: 2001,
    });

    expect(service.leaderboard({ gameId: "snake", mode: "normal" })).toHaveLength(1);
    expect(
      service.leaderboard({ gameId: "snake", mode: "custom", seed: 12345 })[0]
        ?.score,
    ).toBe(500);
    expect(
      service.leaderboard({ gameId: "snake", mode: "custom", seed: 999 }),
    ).toHaveLength(0);
  });
});
