import type { ActionFrame } from "@arcade/input";
import type { ActionName } from "@arcade/shared";
import { describe, expect, it } from "vitest";

import { SkyHopGame } from "./game";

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

describe("SkyHopGame", () => {
  it("is deterministic for the same seed and inputs", () => {
    const run = () => {
      const game = new SkyHopGame(11);
      for (let tick = 0; tick < 500; tick += 1) {
        game.step(tick % 18 === 0 ? frame([], ["jump"]) : frame());
      }
      return game.snapshot();
    };

    expect(run()).toEqual(run());
  });

  it("jumps on the jump action", () => {
    const game = new SkyHopGame(1);
    const startY = game.snapshot().birdY;

    game.step(frame([], ["jump"]));

    expect(game.snapshot().birdY).toBeLessThan(startY);
  });

  it("applies gravity over time", () => {
    const game = new SkyHopGame(1);
    const startY = game.snapshot().birdY;

    for (let tick = 0; tick < 5; tick += 1) {
      game.step(frame());
    }

    expect(game.snapshot().birdY).toBeGreaterThan(startY);
  });

  it("ends when the bird hits the ground", () => {
    const game = new SkyHopGame(1);
    for (let tick = 0; tick < 600 && !game.isOver; tick += 1) {
      game.step(frame());
    }
    expect(game.isOver).toBe(true);
  });

  it("resets to a clean run", () => {
    const game = new SkyHopGame(1);
    for (let tick = 0; tick < 600 && !game.isOver; tick += 1) {
      game.step(frame());
    }
    expect(game.isOver).toBe(true);

    game.reset(1);
    expect(game.isOver).toBe(false);
    expect(game.score).toBe(0);
    expect(game.tick).toBe(0);
    expect(game.snapshot().pipes).toHaveLength(0);
  });
});
