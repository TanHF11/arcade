import { describe, expect, it } from "vitest";

import { AuthService } from "./auth.ts";
import { openDatabase } from "./db.ts";
import { FriendsService } from "./friends.ts";
import { LeaderboardService } from "./service.ts";

function setup() {
  const db = openDatabase(":memory:");
  const auth = new AuthService(db);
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
    friends: new FriendsService(db),
    leaderboard: new LeaderboardService(db),
    alice: alice.value.user,
    bob: bob.value.user,
    aliceToken: alice.value.token,
    bobToken: bob.value.token,
  };
}

function play(
  leaderboard: LeaderboardService,
  userId: string,
  gameId: string,
  score: number,
  now: number,
): void {
  const run = leaderboard.createRun({ gameId, userId, now });
  leaderboard.submitScore({
    runId: run.runId,
    runToken: run.runToken,
    score,
    durationMs: Math.max(5000, score * 10),
    inputMode: "keyboard",
    now: now + 1,
  });
}

describe("FriendsService", () => {
  it("adds a mutual friendship by username", () => {
    const { friends, alice, bob } = setup();

    const result = friends.add(alice.id, "BOB", 2000);
    expect(result.ok).toBe(true);

    expect(friends.list(alice.id).map((friend) => friend.username)).toEqual([
      "bob",
    ]);
    expect(friends.list(bob.id).map((friend) => friend.username)).toEqual([
      "alice",
    ]);
  });

  it("rejects self, unknown and duplicate friends", () => {
    const { friends, alice } = setup();

    expect(friends.add(alice.id, "alice")).toEqual({
      ok: false,
      reason: "SELF",
    });
    expect(friends.add(alice.id, "nobody")).toEqual({
      ok: false,
      reason: "NOT_FOUND",
    });

    friends.add(alice.id, "bob");
    expect(friends.add(alice.id, "bob")).toEqual({
      ok: false,
      reason: "ALREADY_FRIENDS",
    });
  });

  it("removes a friendship both ways", () => {
    const { friends, alice, bob } = setup();
    friends.add(alice.id, "bob");

    expect(friends.remove(alice.id, bob.id)).toBe(true);
    expect(friends.list(alice.id)).toHaveLength(0);
    expect(friends.list(bob.id)).toHaveLength(0);
  });

  it("compares friends' best scores", () => {
    const { friends, leaderboard, alice, bob } = setup();
    friends.add(alice.id, "bob");

    play(leaderboard, alice.id, "snake", 100, 1000);
    play(leaderboard, bob.id, "snake", 300, 2000);

    const entries = friends.leaderboard(alice.id, "snake");
    expect(entries.map((entry) => entry.score)).toEqual([300, 100]);
    expect(entries.find((entry) => entry.isSelf)?.username).toBe("我");
    expect(entries.find((entry) => !entry.isSelf)?.username).toBe("bob");
  });

  it("filters friend scores by input mode", () => {
    const { friends, leaderboard, alice, bob } = setup();
    friends.add(alice.id, "bob");

    play(leaderboard, alice.id, "snake", 100, 1000);
    play(leaderboard, bob.id, "snake", 300, 2000);

    expect(friends.leaderboard(alice.id, "snake", "gamepad")).toHaveLength(0);
    expect(friends.leaderboard(alice.id, "snake", "keyboard")).toHaveLength(2);
  });
});
