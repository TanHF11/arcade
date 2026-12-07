import type { ActionFrame } from "@arcade/input";
import type { ActionName } from "@arcade/shared";
import { describe, expect, it } from "vitest";

import { PaddleGame } from "./game";

function frame(held: ActionName[] = []): ActionFrame {
  return {
    held: new Set<ActionName>(held),
    justPressed: new Set<ActionName>(),
    justReleased: new Set<ActionName>(),
    axis: { x: 0, y: 0 },
  };
}

function run(seed: number, ticks: number, held: ActionName[] = []): PaddleGame {
  const game = new PaddleGame({ seed });
  for (let index = 0; index < ticks; index += 1) {
    game.step(frame(held));
  }
  return game;
}

describe("PaddleGame", () => {
  it("is deterministic for the same seed and inputs", () => {
    const first = run(42, 1200, ["up"]).snapshot();
    const second = run(42, 1200, ["up"]).snapshot();
    expect(first).toEqual(second);
  });

  it("differs across seeds", () => {
    const first = run(42, 600).snapshot();
    const second = run(43, 600).snapshot();
    expect(first.ball).not.toEqual(second.ball);
  });

  it("clamps the player paddle inside the court", () => {
    const game = run(1, 120, ["up"]);
    expect(game.snapshot().player.y).toBe(0);
  });

  it("ends the match when the AI reaches five points", () => {
    const game = new PaddleGame({ seed: 7 });
    for (let index = 0; index < 20_000 && !game.isOver; index += 1) {
      game.step(frame());
    }

    expect(game.isOver).toBe(true);
    expect(game.snapshot().aiPoints).toBeGreaterThanOrEqual(5);
  });

  it("stops advancing after the match ends", () => {
    const game = new PaddleGame({ seed: 7 });
    for (let index = 0; index < 20_000 && !game.isOver; index += 1) {
      game.step(frame());
    }

    const tickAtEnd = game.tick;
    game.step(frame());
    expect(game.tick).toBe(tickAtEnd);
  });

  it("resets to a clean match", () => {
    const game = new PaddleGame({ seed: 7 });
    for (let index = 0; index < 20_000 && !game.isOver; index += 1) {
      game.step(frame());
    }
    expect(game.isOver).toBe(true);

    game.reset(7);
    expect(game.isOver).toBe(false);
    expect(game.tick).toBe(0);
    expect(game.score).toBe(0);
  });
});
