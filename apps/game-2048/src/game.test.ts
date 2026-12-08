import { describe, expect, it } from "vitest";
import type { ActionFrame } from "@arcade/input";
import type { ActionName } from "@arcade/shared";

import { Game2048 } from "./game";

function frame(pressed: ActionName[] = []): ActionFrame {
  return {
    held: new Set(pressed),
    justPressed: new Set(pressed),
    justReleased: new Set(),
    axis: { x: 0, y: 0 },
  };
}

describe("Game2048", () => {
  it("starts with two tiles", () => {
    const game = new Game2048(1);
    const flat = game.snapshot().grid.flat();
    expect(flat.filter((value) => value > 0)).toHaveLength(2);
  });

  it("merges equal tiles and adds the merged value to the score", () => {
    const game = new Game2048(1, [
      [2, 2, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);

    game.step(frame(["left"]));
    const snapshot = game.snapshot();
    expect(snapshot.grid[0]?.[0]).toBe(4);
    expect(snapshot.score).toBe(4);
    expect(snapshot.moves).toBe(1);
  });

  it("does not spawn a tile when the move changes nothing", () => {
    const game = new Game2048(1, [
      [2, 4, 8, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);

    game.step(frame(["left"]));
    expect(game.snapshot().moves).toBe(0);
    expect(game.snapshot().grid.flat().filter((value) => value > 0)).toHaveLength(3);
  });

  it("ends when the board is full with no adjacent equals", () => {
    const game = new Game2048(1, [
      [2, 4, 2, 4],
      [4, 2, 4, 2],
      [2, 4, 2, 4],
      [4, 2, 4, 2],
    ]);
    expect(game.isOver).toBe(true);
  });

  it("is deterministic for the same input sequence", () => {
    const play = () => {
      const game = new Game2048(99);
      for (const action of ["left", "up", "right", "down"] as const) {
        for (let index = 0; index < 20; index += 1) {
          game.step(frame([action]));
        }
      }
      return game.snapshot();
    };

    expect(play()).toEqual(play());
  });
});
