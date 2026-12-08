import { describe, expect, it } from "vitest";
import type { ActionFrame } from "@arcade/input";
import type { ActionName } from "@arcade/shared";

import { BreakoutGame, type BreakoutSnapshot } from "./game";

function frame(options: {
  held?: ActionName[];
  pressed?: ActionName[];
  axis?: { x: number; y: number };
} = {}): ActionFrame {
  return {
    held: new Set(options.held ?? []),
    justPressed: new Set(options.pressed ?? []),
    justReleased: new Set(),
    axis: options.axis ?? { x: 0, y: 0 },
  };
}

describe("BreakoutGame", () => {
  it("starts with a full brick wall and three lives", () => {
    const game = new BreakoutGame(1);
    const snapshot = game.snapshot();
    expect(snapshot.status).toBe("running");
    expect(snapshot.lives).toBe(3);
    expect(snapshot.bricksLeft).toBe(50);
    expect(snapshot.bricks.every((brick) => brick.alive)).toBe(true);
  });

  it("moves the paddle with the axis and clamps to the wall", () => {
    const game = new BreakoutGame(1);
    const startX = game.snapshot().paddle.x;

    game.step(frame({ axis: { x: 1, y: 0 } }));
    expect(game.snapshot().paddle.x).toBeGreaterThan(startX);

    for (let index = 0; index < 100; index += 1) {
      game.step(frame({ held: ["right"] }));
    }
    const snapshot = game.snapshot();
    expect(snapshot.paddle.x).toBe(snapshot.width - snapshot.paddle.w - 12);
  });

  it("breaks bricks and increases the score", () => {
    const game = new BreakoutGame(1);
    for (let index = 0; index < 220; index += 1) {
      game.step(frame());
    }
    const snapshot = game.snapshot();
    expect(snapshot.score).toBeGreaterThan(0);
    expect(snapshot.bricksLeft).toBeLessThan(50);
  });

  it("is deterministic for the same input sequence", () => {
    const play = (): BreakoutSnapshot => {
      const game = new BreakoutGame(7);
      for (let index = 0; index < 300; index += 1) {
        game.step(frame({ held: index % 40 < 20 ? ["left"] : ["right"] }));
      }
      return game.snapshot();
    };

    expect(play()).toEqual(play());
  });

  it("resets score and bricks", () => {
    const game = new BreakoutGame(1);
    for (let index = 0; index < 220; index += 1) {
      game.step(frame());
    }
    game.reset(1);
    const snapshot = game.snapshot();
    expect(snapshot.score).toBe(0);
    expect(snapshot.bricksLeft).toBe(50);
    expect(snapshot.tick).toBe(0);
  });
});
