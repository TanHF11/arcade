import { describe, expect, it } from "vitest";
import type { ActionFrame } from "@arcade/input";
import type { ActionName } from "@arcade/shared";

import { DinoGame } from "./game";

function frame(pressed: ActionName[] = []): ActionFrame {
  return {
    held: new Set(pressed),
    justPressed: new Set(pressed),
    justReleased: new Set(),
    axis: { x: 0, y: 0 },
  };
}

describe("DinoGame", () => {
  it("jumps and lands under gravity", () => {
    const game = new DinoGame(1);
    const ground = game.snapshot().dinoY;
    game.step(frame(["jump"]));
    const jumping = game.snapshot();
    expect(jumping.onGround).toBe(false);
    expect(jumping.dinoY).toBeLessThan(ground);

    for (let index = 0; index < 120; index += 1) {
      game.step(frame());
    }
    expect(game.snapshot().onGround).toBe(true);
    expect(game.snapshot().dinoY).toBe(ground);
  });

  it("spawns obstacles and increases score", () => {
    const game = new DinoGame(1);
    for (let index = 0; index < 120; index += 1) {
      game.step(frame());
    }
    expect(game.snapshot().obstacles.length).toBeGreaterThan(0);
    expect(game.snapshot().score).toBeGreaterThan(0);
  });

  it("is deterministic for the same seed and inputs", () => {
    const play = () => {
      const game = new DinoGame(9);
      for (let index = 0; index < 400; index += 1) {
        game.step(frame(index % 90 === 0 ? ["jump"] : []));
      }
      return game.snapshot();
    };

    expect(play()).toEqual(play());
  });

  it("resets the run", () => {
    const game = new DinoGame(1);
    for (let index = 0; index < 90; index += 1) {
      game.step(frame());
    }
    game.reset(1);
    const snapshot = game.snapshot();
    expect(snapshot.tick).toBe(0);
    expect(snapshot.score).toBe(0);
    expect(snapshot.obstacles).toHaveLength(0);
    expect(snapshot.onGround).toBe(true);
  });
});
