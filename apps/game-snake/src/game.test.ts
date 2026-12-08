import type { ActionFrame } from "@arcade/input";
import type { ActionName } from "@arcade/shared";
import { describe, expect, it } from "vitest";

import { SnakeGame } from "./game";

function frame(
  held: ActionName[] = [],
  justPressed: ActionName[] = [],
): ActionFrame {
  return {
    held: new Set<ActionName>(held),
    justPressed: new Set<ActionName>(justPressed),
    justReleased: new Set<ActionName>(),
    axis: { x: 0, y: 0 },
  };
}

describe("SnakeGame", () => {
  it("is deterministic for the same seed and inputs", () => {
    const run = () => {
      const game = new SnakeGame(7);
      for (let tick = 0; tick < 400; tick += 1) {
        game.step(tick % 40 === 0 ? frame([], ["down"]) : frame());
      }
      return game.snapshot();
    };

    expect(run()).toEqual(run());
  });

  it("moves one cell right every interval", () => {
    const game = new SnakeGame(1);
    const before = game.snapshot().snake[0];

    for (let tick = 0; tick < 7; tick += 1) {
      game.step(frame());
    }
    expect(game.snapshot().snake[0]).toEqual(before);

    game.step(frame());
    expect(game.snapshot().snake[0]).toEqual({
      x: (before?.x ?? 0) + 1,
      y: before?.y ?? 0,
    });
  });

  it("ignores a direct reversal", () => {
    const game = new SnakeGame(1);
    const startX = game.snapshot().snake[0]?.x ?? 0;

    for (let tick = 0; tick < 8; tick += 1) {
      game.step(frame([], tick === 0 ? ["left"] : []));
    }

    expect(game.snapshot().snake[0]?.x).toBe(startX + 1);
    expect(game.isOver).toBe(false);
  });

  it("ends when hitting the wall", () => {
    const game = new SnakeGame(1);
    for (let tick = 0; tick < 600 && !game.isOver; tick += 1) {
      game.step(frame());
    }
    expect(game.isOver).toBe(true);
  });

  it("eats the first food and grows", () => {
    const game = new SnakeGame(1);
    const lengthBefore = game.snapshot().snake.length;

    for (let tick = 0; tick < 60 && game.score === 0; tick += 1) {
      game.step(frame());
    }

    expect(game.score).toBe(10);
    expect(game.snapshot().snake.length).toBe(lengthBefore + 1);
  });

  it("resets to a clean run", () => {
    const game = new SnakeGame(1);
    for (let tick = 0; tick < 600 && !game.isOver; tick += 1) {
      game.step(frame());
    }
    expect(game.isOver).toBe(true);

    game.reset(1);
    expect(game.isOver).toBe(false);
    expect(game.score).toBe(0);
    expect(game.tick).toBe(0);
  });
});
