import { describe, expect, it } from "vitest";
import type { ActionFrame } from "@arcade/input";
import type { ActionName } from "@arcade/shared";

import { TetrisGame } from "./game";

function frame(pressed: ActionName[] = []): ActionFrame {
  return {
    held: new Set(pressed),
    justPressed: new Set(pressed),
    justReleased: new Set(),
    axis: { x: 0, y: 0 },
  };
}

describe("TetrisGame", () => {
  it("spawns a four-cell piece on an empty board", () => {
    const snapshot = new TetrisGame(1).snapshot();
    expect(snapshot.active).toHaveLength(4);
    expect(snapshot.board.flat().every((value) => value === 0)).toBe(true);
    expect(snapshot.status).toBe("running");
  });

  it("moves and rotates the active piece", () => {
    const game = new TetrisGame(1);
    const start = game.snapshot().active;
    game.step(frame(["left"]));
    const moved = game.snapshot().active;
    expect(moved[0]?.x).toBe((start[0]?.x ?? 0) - 1);

    game.step(frame(["up"]));
    const rotated = game.snapshot().active;
    expect(rotated).toHaveLength(4);
    expect(game.snapshot().status).toBe("running");
  });

  it("locks a hard-dropped piece and scores", () => {
    const game = new TetrisGame(3);
    game.step(frame(["attack"]));
    const snapshot = game.snapshot();
    expect(snapshot.score).toBeGreaterThan(0);
    expect(snapshot.board.flat().filter((value) => value > 0)).toHaveLength(4);
    expect(snapshot.active).toHaveLength(4);
    expect(snapshot.active.some((cell) => cell.y >= 0)).toBe(true);
  });

  it("is deterministic for the same input sequence", () => {
    const play = () => {
      const game = new TetrisGame(55);
      for (let index = 0; index < 120; index += 1) {
        if (index % 11 === 0) {
          game.step(frame(["attack"]));
        } else if (index % 5 === 0) {
          game.step(frame(["left"]));
        } else {
          game.step(frame());
        }
      }
      return game.snapshot();
    };

    expect(play()).toEqual(play());
  });

  it("resets to an empty board", () => {
    const game = new TetrisGame(1);
    game.step(frame(["attack"]));
    game.reset(1);
    const snapshot = game.snapshot();
    expect(snapshot.score).toBe(0);
    expect(snapshot.board.flat().every((value) => value === 0)).toBe(true);
    expect(snapshot.tick).toBe(0);
  });
});
