import { describe, expect, it } from "vitest";

import { AuthService } from "./auth.ts";
import { openDatabase } from "./db.ts";
import { RelayService } from "./relay.ts";
import { LeaderboardService } from "./service.ts";

function setup() {
  const db = openDatabase(":memory:");
  const auth = new AuthService(db);
  const leaderboard = new LeaderboardService(db);
  const relays = new RelayService(db);
  const alice = auth.register({
    username: "alice",
    password: "password123",
    now: 1000,
  });
  const bob = auth.register({
    username: "bob",
    password: "password123",
    now: 1000,
  });
  if (!alice.ok || !bob.ok) {
    throw new Error("setup failed");
  }
  return {
    db,
    leaderboard,
    relays,
    alice: alice.value.user,
    bob: bob.value.user,
  };
}

function play(
  leaderboard: LeaderboardService,
  userId: string,
  gameId: string,
  score: number,
  now: number,
): { runId: string; runToken: string } {
  const run = leaderboard.createRun({ gameId, userId, now });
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

describe("RelayService", () => {
  it("creates a relay from the challenger's best score", () => {
    const { relays, leaderboard, alice, bob } = setup();
    play(leaderboard, alice.id, "snake", 120, 2000);
    play(leaderboard, alice.id, "snake", 80, 3000);

    const result = relays.create(alice.id, bob.id, "snake", 4000);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.relay.targetScore).toBe(120);
    }

    const inbox = relays.list(bob.id);
    expect(inbox.incoming).toHaveLength(1);
    expect(inbox.incoming[0]?.challenger.name).toBe("alice");
    expect(inbox.outgoing).toHaveLength(0);
  });

  it("completes when the opponent beats the target", () => {
    const { relays, leaderboard, alice, bob } = setup();
    play(leaderboard, alice.id, "snake", 100, 2000);
    const created = relays.create(alice.id, bob.id, "snake", 3000);
    if (!created.ok) {
      throw new Error("create failed");
    }

    const low = play(leaderboard, bob.id, "snake", 50, 4000);
    expect(relays.recordScore(bob.id, low.runId, 50, 4001)).toBe(0);
    expect(relays.list(bob.id).incoming[0]?.status).toBe("pending");

    const high = play(leaderboard, bob.id, "snake", 150, 5000);
    expect(relays.recordScore(bob.id, high.runId, 150, 5001)).toBe(1);
    expect(relays.list(bob.id).incoming[0]?.status).toBe("completed");
    expect(relays.list(alice.id).outgoing[0]?.status).toBe("completed");
  });

  it("rejects self, unknown opponents and missing scores", () => {
    const { relays, alice, bob } = setup();
    expect(relays.create(alice.id, alice.id, "snake", 1000)).toEqual({
      ok: false,
      reason: "SELF",
    });
    expect(relays.create(alice.id, "nobody", "snake", 1000)).toEqual({
      ok: false,
      reason: "NOT_FOUND",
    });
    expect(relays.create(alice.id, bob.id, "snake", 1000)).toEqual({
      ok: false,
      reason: "NO_SCORE",
    });
  });
});
