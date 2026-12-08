import { describe, expect, it } from "vitest";

import { ActivitiesService } from "./activities.ts";
import { openDatabase } from "./db.ts";
import { ProgressService } from "./progress.ts";

function setup() {
  const db = openDatabase(":memory:");
  const progress = new ProgressService(db);
  return { progress, activities: new ActivitiesService(db, progress) };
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
});
