import { describe, expect, it } from "vitest";

import { AuthService } from "./auth.ts";
import { openDatabase } from "./db.ts";
import { GuildService } from "./guild.ts";
import { LeaderboardService } from "./service.ts";

const NOW = Date.UTC(2026, 11, 8, 12, 0, 0);

function setup() {
  const db = openDatabase(":memory:");
  const auth = new AuthService(db);
  const leaderboard = new LeaderboardService(db);
  const guilds = new GuildService(db);
  const alice = auth.register({
    username: "alice",
    password: "password123",
    now: NOW,
  });
  const bob = auth.register({
    username: "bob",
    password: "password123",
    now: NOW,
  });
  if (!alice.ok || !bob.ok) {
    throw new Error("setup failed");
  }
  return { db, leaderboard, guilds, alice: alice.value.user, bob: bob.value.user };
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

describe("GuildService", () => {
  it("creates and joins a guild by name", () => {
    const { guilds, alice, bob } = setup();
    const created = guilds.create(alice.id, "霓虹小队", NOW);
    expect(created.ok).toBe(true);

    const joined = guilds.join(bob.id, "霓虹小队", NOW + 10);
    expect(joined.ok).toBe(true);
    if (joined.ok) {
      expect(joined.guild.members).toHaveLength(2);
      expect(joined.guild.owner).toBe("alice");
    }
    expect(guilds.getForUser(bob.id, NOW)?.name).toBe("霓虹小队");
  });

  it("enforces one guild per user and unique names", () => {
    const { guilds, alice, bob } = setup();
    guilds.create(alice.id, "First", NOW);
    guilds.create(bob.id, "Second", NOW);

    expect(guilds.create(alice.id, "Another", NOW)).toEqual({
      ok: false,
      reason: "ALREADY_IN_GUILD",
    });
    expect(guilds.join(bob.id, "First", NOW)).toEqual({
      ok: false,
      reason: "ALREADY_IN_GUILD",
    });
    expect(guilds.create(bob.id, "First", NOW)).toEqual({
      ok: false,
      reason: "ALREADY_IN_GUILD",
    });
  });

  it("transfers ownership when the owner leaves", () => {
    const { guilds, alice, bob } = setup();
    guilds.create(alice.id, "Transfer", NOW);
    guilds.join(bob.id, "Transfer", NOW + 10);

    expect(guilds.leave(alice.id)).toBe(true);
    expect(guilds.getForUser(alice.id)).toBeNull();
    const view = guilds.getForUser(bob.id, NOW);
    expect(view?.owner).toBe("bob");
    expect(view?.members[0]?.role).toBe("owner");
  });

  it("computes weekly scores and leaderboard rank", () => {
    const { guilds, leaderboard, alice, bob } = setup();
    guilds.create(alice.id, "Score Squad", NOW);
    guilds.join(bob.id, "Score Squad", NOW + 10);
    play(leaderboard, alice.id, "snake", 100, NOW);
    play(leaderboard, alice.id, "snake", 150, NOW + 100);
    play(leaderboard, bob.id, "tetris", 80, NOW + 200);

    const view = guilds.getForUser(alice.id, NOW + 300);
    expect(view?.weeklyScore).toBe(230);
    const board = guilds.leaderboard(NOW + 300);
    expect(board[0]?.name).toBe("Score Squad");
    expect(board[0]?.weeklyScore).toBe(230);
  });
});
