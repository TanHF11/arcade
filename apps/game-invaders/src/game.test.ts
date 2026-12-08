import { describe, expect, it } from "vitest";
import type { ActionFrame } from "@arcade/input";
import type { ActionName } from "@arcade/shared";

import { InvadersGame, type InvadersSnapshot } from "./game";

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

describe("InvadersGame", () => {
  it("moves the ship and fires bullets", () => {
    const game = new InvadersGame(1);
    const start = game.snapshot().playerX;
    game.step(frame({ held: ["right"] }));
    expect(game.snapshot().playerX).toBeGreaterThan(start);

    game.step(frame({ pressed: ["attack"] }));
    expect(game.snapshot().bullets).toHaveLength(1);
  });

  it("scores when a bullet hits an invader", () => {
    const game = new InvadersGame(1);
    for (let index = 0; index < 220; index += 1) {
      game.step(frame({ pressed: index % 14 === 0 ? ["attack"] : [] }));
    }
    expect(game.snapshot().score).toBeGreaterThan(0);
  });

  it("is deterministic for the same inputs", () => {
    const play = (): InvadersSnapshot => {
      const game = new InvadersGame(9);
      for (let index = 0; index < 300; index += 1) {
        game.step(
          frame({
            held: index % 50 < 25 ? ["left"] : ["right"],
            pressed: index % 20 === 0 ? ["attack"] : [],
          }),
        );
      }
      return game.snapshot();
    };

    expect(play()).toEqual(play());
  });

  it("resets the wave", () => {
    const game = new InvadersGame(1);
    game.step(frame({ pressed: ["attack"] }));
    game.reset(1);
    const snapshot = game.snapshot();
    expect(snapshot.tick).toBe(0);
    expect(snapshot.score).toBe(0);
    expect(snapshot.bullets).toHaveLength(0);
    expect(snapshot.invaders.filter((invader) => invader.alive)).toHaveLength(32);
  });
});
