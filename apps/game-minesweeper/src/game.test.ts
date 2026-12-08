import { describe, expect, it } from "vitest";
import type { ActionFrame } from "@arcade/input";
import type { ActionName } from "@arcade/shared";

import { MinesweeperGame } from "./game";

function frame(options: {
  pressed?: ActionName[];
} = {}): ActionFrame {
  return {
    held: new Set(options.pressed ?? []),
    justPressed: new Set(options.pressed ?? []),
    justReleased: new Set(),
    axis: { x: 0, y: 0 },
  };
}

function moveTo(game: MinesweeperGame, target: number): void {
  const size = game.snapshot().size;
  let cursor = game.snapshot().cursor;
  const tx = target % size;
  const ty = Math.floor(target / size);

  while (cursor % size < tx) {
    game.step(frame({ pressed: ["right"] }));
    cursor = game.snapshot().cursor;
  }
  while (cursor % size > tx) {
    game.step(frame({ pressed: ["left"] }));
    cursor = game.snapshot().cursor;
  }
  while (Math.floor(cursor / size) < ty) {
    game.step(frame({ pressed: ["down"] }));
    cursor = game.snapshot().cursor;
  }
  while (Math.floor(cursor / size) > ty) {
    game.step(frame({ pressed: ["up"] }));
    cursor = game.snapshot().cursor;
  }
}

describe("MinesweeperGame", () => {
  it("places mines only after the first reveal", () => {
    const game = new MinesweeperGame(1);
    expect(game.snapshot().values.every((value) => value === 0)).toBe(true);

    game.step(frame({ pressed: ["attack"] }));
    const snapshot = game.snapshot();
    expect(snapshot.revealed.filter(Boolean).length).toBeGreaterThan(0);
    expect(snapshot.values).toHaveLength(81);
    expect(snapshot.status).toBe("running");
  });

  it("toggles flags without revealing", () => {
    const game = new MinesweeperGame(1);
    game.step(frame({ pressed: ["jump"] }));
    expect(game.snapshot().flagged[40]).toBe(true);

    game.step(frame({ pressed: ["jump"] }));
    expect(game.snapshot().flagged[40]).toBe(false);
  });

  it("ends when revealing a mine", () => {
    const game = new MinesweeperGame(1);
    game.step(frame({ pressed: ["attack"] }));
    const mine = game.snapshot().values.findIndex((value) => value === -1);
    expect(mine).toBeGreaterThanOrEqual(0);

    moveTo(game, mine);
    game.step(frame({ pressed: ["attack"] }));
    expect(game.isOver).toBe(true);
    expect(game.snapshot().won).toBe(false);
  });

  it("is deterministic for the same seed and inputs", () => {
    const play = () => {
      const game = new MinesweeperGame(42);
      game.step(frame({ pressed: ["attack"] }));
      for (let index = 0; index < 40; index += 1) {
        game.step(frame({ pressed: index % 5 === 0 ? ["attack"] : [] }));
      }
      return game.snapshot();
    };

    expect(play()).toEqual(play());
  });
});
