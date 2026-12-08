import type { ActionFrame } from "@arcade/input";
import type { ActionName } from "@arcade/shared";
import { describe, expect, it } from "vitest";

import { SnakeGame } from "./game";

function frame(pressed: ActionName[] = []): ActionFrame {
  return {
    held: new Set<ActionName>(),
    justPressed: new Set<ActionName>(pressed),
    justReleased: new Set<ActionName>(),
    axis: { x: 0, y: 0 },
  };
}

function run(seed: number, ticks: number, script: (tick: number) => ActionName[]): SnakeGame {
  const game = new SnakeGame({ seed });
  for (let tick = 0; tick < ticks; tick += 1) {
    game.step(frame(script(game.tick)));
  }
  return game;
}

describe("SnakeGame", () => {
  it("starts with a running snake and valid food", () => {
    const game = new SnakeGame({ seed: 1 });
    const snapshot = game.snapshot();

    expect(snapshot.status).toBe("running");
    expect(snapshot.snake).toHaveLength(3);
    expect(snapshot.score).toBe(0);
    expect(snapshot.food.x).toBeGreaterThanOrEqual(0);
    expect(snapshot.food.x).toBeLessThan(snapshot.cols);
    expect(snapshot.food.y).toBeGreaterThanOrEqual(0);
    expect(snapshot.food.y).toBeLessThan(snapshot.rows);
  });

  it("is deterministic for the same seed and inputs", () => {
    const script = (tick: number): ActionName[] => (tick === 30 ? ["up"] : []);
    const first = run(42, 120, script).snapshot();
    const second = run(42, 120, script).snapshot();

    expect(first).toEqual(second);
  });

  it("ends when hitting a wall", () => {
    const game = run(1, 200, () => []);
    expect(game.isOver).toBe(true);
  });

  it("ignores an immediate reverse", () => {
    const game = run(1, 40, (tick) => (tick === 2 ? ["left"] : []));
    expect(game.isOver).toBe(false);
    const head = game.snapshot().snake[0];
    expect(head?.x).toBeGreaterThan(5);
  });

  it("resets to a clean run", () => {
    const game = run(1, 200, () => []);
    expect(game.isOver).toBe(true);

    game.reset(1);
    expect(game.isOver).toBe(false);
    expect(game.tick).toBe(0);
    expect(game.score).toBe(0);
    expect(game.snapshot().snake).toHaveLength(3);
  });
});
