import { describe, expect, it } from "vitest";

import { ChallengeService } from "./challenges.ts";
import { openDatabase } from "./db.ts";

function setup() {
  const db = openDatabase(":memory:");
  return { db, challenges: new ChallengeService(db) };
}

describe("ChallengeService", () => {
  it("creates and lists creator seed challenges", () => {
    const { challenges } = setup();
    const result = challenges.create(
      "u1",
      {
        gameId: "snake",
        title: "蛇形种子",
        description: "固定种子挑战",
        seed: 12345,
        targetScore: 50,
      },
      1000,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.challenge.seed).toBe(12345);
      expect(result.challenge.targetScore).toBe(50);
    }

    expect(challenges.list()).toHaveLength(1);
    expect(challenges.list("u1")[0]?.liked).toBe(false);
  });

  it("increments plays and toggles likes", () => {
    const { challenges } = setup();
    const created = challenges.create("u1", {
      gameId: "snake",
      title: "Title",
      description: "",
    });
    if (!created.ok) {
      throw new Error("create failed");
    }

    expect(challenges.play(created.challenge.id)?.plays).toBe(1);
    const liked = challenges.like("u2", created.challenge.id, 2000);
    expect(liked).toEqual({ ok: true, liked: true, likes: 1 });
    expect(challenges.get(created.challenge.id, "u2")?.liked).toBe(true);

    const unliked = challenges.like("u2", created.challenge.id, 3000);
    expect(unliked).toEqual({ ok: true, liked: false, likes: 0 });
  });

  it("rejects invalid challenge data", () => {
    const { challenges } = setup();
    expect(
      challenges.create("u1", { gameId: "snake", title: "x", description: "" }),
    ).toEqual({ ok: false, reason: "INVALID_DATA" });
    expect(
      challenges.create("u1", {
        gameId: "snake",
        title: "Valid",
        description: "",
        seed: -1,
      }),
    ).toEqual({ ok: false, reason: "INVALID_DATA" });
  });
});
