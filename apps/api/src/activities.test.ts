import { describe, expect, it } from "vitest";

import { ActivitiesService } from "./activities.ts";
import { openDatabase } from "./db.ts";
import { ProgressService } from "./progress.ts";
import { LeaderboardService } from "./service.ts";

function setup() {
  const db = openDatabase(":memory:");
  const progress = new ProgressService(db);
  return {
    progress,
    activities: new ActivitiesService(db, progress),
    leaderboard: new LeaderboardService(db),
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

describe("ActivitiesService", () => {
  it("seeds an active welcome activity", () => {
    const { activities } = setup();
    const list = activities.listPublic();

    expect(list.some((activity) => activity.id === "welcome")).toBe(true);
  });

  it("claims a welcome reward once", () => {
    const { activities, progress } = setup();

    expect(activities.claim("u1", "welcome", 1000)).toEqual({
      ok: true,
      reward: 20,
      balance: 20,
    });
    expect(activities.claim("u1", "welcome", 2000)).toEqual({
      ok: false,
      reason: "ALREADY_CLAIMED",
    });
    expect(progress.getBalance("u1")).toBe(20);
    expect(
      activities.listForUser("u1", 3000).find((item) => item.id === "welcome")
        ?.claimed,
    ).toBe(true);
  });

  it("rejects unknown and inactive activities", () => {
    const { activities } = setup();
    const now = 10_000;

    activities.create({
      id: "past",
      name: "已结束",
      description: "测试",
      startsAt: 0,
      endsAt: 5000,
      rewardCoins: 10,
    });

    expect(activities.claim("u1", "missing", now)).toEqual({
      ok: false,
      reason: "NOT_FOUND",
    });
    expect(activities.claim("u1", "past", now)).toEqual({
      ok: false,
      reason: "NOT_ACTIVE",
    });
    expect(activities.listPublic(now).some((item) => item.id === "past")).toBe(
      false,
    );
  });

  it("supports admin-created activities", () => {
    const { activities, progress } = setup();
    const now = 1000;

    const created = activities.create({
      id: "weekend",
      name: "周末活动",
      description: "领取 50 币",
      startsAt: 0,
      endsAt: 10_000,
      rewardCoins: 50,
      now,
    });

    expect(created.active).toBe(true);
    expect(activities.listAll(now).some((item) => item.id === "weekend")).toBe(
      true,
    );
    expect(activities.claim("u1", "weekend", now)).toEqual({
      ok: true,
      reward: 50,
      balance: 50,
    });
    expect(progress.getBalance("u1")).toBe(50);
  });

  it("requires run count before claiming a task", () => {
    const { activities, leaderboard } = setup();
    const now = Date.UTC(2026, 0, 15, 12, 0, 0);

    activities.create({
      id: "runs-task",
      name: "完成 2 局",
      description: "任意游戏完成 2 局",
      startsAt: now - 10_000,
      endsAt: now + 10_000_000,
      rewardCoins: 40,
      rule: { type: "runs", count: 2 },
      now,
    });

    expect(activities.claim("u1", "runs-task", now)).toEqual({
      ok: false,
      reason: "NOT_COMPLETE",
    });

    play(leaderboard, "u1", "snake", 10, now);
    const afterOne = activities.listForUser("u1", now).find(
      (item) => item.id === "runs-task",
    );
    expect(afterOne?.progress).toBe(1);
    expect(afterOne?.claimable).toBe(false);

    play(leaderboard, "u1", "snake", 10, now + 1000);
    const afterTwo = activities.listForUser("u1", now + 2000).find(
      (item) => item.id === "runs-task",
    );
    expect(afterTwo?.claimable).toBe(true);

    expect(activities.claim("u1", "runs-task", now + 2000)).toEqual({
      ok: true,
      reward: 40,
      balance: 40,
    });
  });

  it("supports distinct-game and score rules", () => {
    const { activities, leaderboard } = setup();
    const now = 5000;

    activities.create({
      id: "games-task",
      name: "体验两款游戏",
      description: "玩两款不同游戏",
      startsAt: 0,
      endsAt: 10_000,
      rewardCoins: 30,
      rule: { type: "runs", count: 2, distinctGames: 2 },
      now,
    });
    activities.create({
      id: "score-task",
      name: "得分挑战",
      description: "单局达到 100 分",
      startsAt: 0,
      endsAt: 10_000,
      rewardCoins: 30,
      rule: { type: "score", minScore: 100 },
      now,
    });

    play(leaderboard, "u1", "snake", 10, now);
    expect(activities.claim("u1", "games-task", now + 100)).toEqual({
      ok: false,
      reason: "NOT_COMPLETE",
    });

    play(leaderboard, "u1", "paddle-duel", 120, now + 1000);
    expect(activities.claim("u1", "games-task", now + 2000).ok).toBe(true);
    expect(activities.claim("u1", "score-task", now + 2000).ok).toBe(true);
  });
});
