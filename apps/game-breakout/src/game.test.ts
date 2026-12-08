import type { ActionFrame } from "@arcade/input";
import type { ActionName } from "@arcade/shared";
import { describe, expect, it } from "vitest";

import { BreakoutGame } from "./game";

function frame(held: ActionName[] = []): ActionFrame {
  return {
    held: new Set<ActionName>(held),
    justPressed: new Set<ActionName>(),
    justReleased: new Set<ActionName>(),
    axis: { x: 0, y: 0 },
  };
}

function run(
  seed: number,
  ticks: number,
  script: (tick: number) => ActionName[],
): BreakoutGame {
  const game = new BreakoutGame({ seed });
  for (let tick = 0; tick < ticks; tick += 1) {
    game.step(frame(script(game.tick)));
  }
  return game;
}

describe("BreakoutGame", () => {
  it("starts with bricks, lives and a ball above the paddle", () => {
    const game = new BreakoutGame({ seed: 1 });
    const snapshot = game.snapshot();

    expect(snapshot.status).toBe("running");
    expect(snapshot.lives).toBe(3);
    expect(snapshot.bricks).toHaveLength(50);
    expect(snapshot.bricks.every((brick) => brick.alive)).toBe(true);
    expect(snapshot.ball.y).toBeLessThan(snapshot.paddle.y);
  });

  it("is deterministic for the same seed and inputs", () => {
    const script = (tick: number): ActionName[] =>
      Math.floor(tick / 80) % 2 === 0 ? ["left"] : ["right"];

    const first = run(42, 600, script).snapshot();
    const second = run(42, 600, script).snapshot();

    expect(first).toEqual(second);
  });

  it("loses lives when the paddle is out of position", () => {
    const game = new BreakoutGame({ seed: 3 });
    for (let tick = 0; tick < 300; tick += 1) {
      game.step(frame(["left"]));
    }
    for (let tick = 0; tick < 8000 && !game.isOver; tick += 1) {
      game.step(frame());
    }

    expect(game.isOver || game.snapshot().lives < 3).toBe(true);
  });

  it("resets to a full board", () => {
    const game = new BreakoutGame({ seed: 1 });
    for (let tick = 0; tick < 300; tick += 1) {
      game.step(frame());
    }
    game.reset(1);
    expect(game.isOver).toBe(false);
    expect(game.tick).toBe(0);
    expect(game.score).toBe(0);
    expect(game.snapshot().lives).toBe(3);
    expect(game.snapshot().bricks.every((brick) => brick.alive)).toBe(true);
  });
});
