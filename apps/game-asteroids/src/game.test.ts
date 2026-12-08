import { describe, expect, it } from "vitest";
import type { ActionFrame } from "@arcade/input";
import type { ActionName } from "@arcade/shared";

import { AsteroidsGame } from "./game";

function frame(options: {
  held?: ActionName[];
  pressed?: ActionName[];
} = {}): ActionFrame {
  return {
    held: new Set(options.held ?? []),
    justPressed: new Set(options.pressed ?? []),
    justReleased: new Set(),
    axis: { x: 0, y: 0 },
  };
}

describe("AsteroidsGame", () => {
  it("rotates and thrusts the ship", () => {
    const game = new AsteroidsGame(1);
    const angle = game.snapshot().ship.angle;
    game.step(frame({ held: ["right"] }));
    expect(game.snapshot().ship.angle).toBeGreaterThan(angle);

    game.step(frame({ held: ["up"] }));
    expect(game.snapshot().ship.vx).toBeGreaterThan(0);
  });

  it("fires bullets with a cooldown", () => {
    const game = new AsteroidsGame(1);
    game.step(frame({ pressed: ["attack"] }));
    expect(game.snapshot().bullets).toHaveLength(1);
    game.step(frame({ pressed: ["attack"] }));
    expect(game.snapshot().bullets).toHaveLength(1);
  });

  it("scores and splits asteroids when shot", () => {
    const game = new AsteroidsGame(1);
    for (let index = 0; index < 700; index += 1) {
      game.step(
        frame({
          held: index % 90 < 45 ? ["left"] : ["right"],
          pressed: index % 10 === 0 ? ["attack"] : [],
        }),
      );
    }
    expect(game.snapshot().score).toBeGreaterThan(0);
  });

  it("is deterministic for the same inputs", () => {
    const play = () => {
      const game = new AsteroidsGame(7);
      for (let index = 0; index < 400; index += 1) {
        game.step(
          frame({
            held: index % 80 < 40 ? ["right", "up"] : ["left"],
            pressed: index % 12 === 0 ? ["attack"] : [],
          }),
        );
      }
      return game.snapshot();
    };

    expect(play()).toEqual(play());
  });
});
