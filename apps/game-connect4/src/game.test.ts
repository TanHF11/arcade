import { describe, expect, it } from "vitest";
import type { ActionFrame } from "@arcade/input";
import type { ActionName } from "@arcade/shared";

import { Connect4Game } from "./game";

function frame(pressed: ActionName[] = []): ActionFrame {
  return {
    held: new Set(pressed),
    justPressed: new Set(pressed),
    justReleased: new Set(),
    axis: { x: 0, y: 0 },
  };
}

function emptyBoard(): number[][] {
  return Array.from({ length: 6 }, () => Array.from({ length: 7 }, () => 0));
}

describe("Connect4Game", () => {
  it("drops a player disc and lets the AI answer", () => {
    const game = new Connect4Game(1);
    game.step(frame(["attack"]));
    expect(game.snapshot().board[5]?.[3]).toBe(1);

    game.step(frame());
    const snapshot = game.snapshot();
    expect(snapshot.moves).toBe(2);
    expect(snapshot.board.flat().filter((value) => value === 2)).toHaveLength(1);
  });

  it("detects a vertical four and ends the game", () => {
    const board = emptyBoard();
    board[3]![3] = 1;
    board[4]![3] = 1;
    board[5]![3] = 1;

    const game = new Connect4Game(1, board);
    game.step(frame(["attack"]));
    const snapshot = game.snapshot();
    expect(snapshot.status).toBe("over");
    expect(snapshot.won).toBe(true);
    expect(snapshot.score).toBeGreaterThan(0);
  });

  it("makes the AI block an immediate player threat", () => {
    const board = emptyBoard();
    board[5]![0] = 1;
    board[5]![1] = 1;

    const game = new Connect4Game(1, board);
    game.step(frame(["left"]));
    game.step(frame(["attack"]));
    expect(game.snapshot().board[5]?.[2]).toBe(1);

    game.step(frame());
    expect(game.snapshot().lastAiColumn).toBe(3);
    expect(game.snapshot().board[5]?.[3]).toBe(2);
  });

  it("is deterministic", () => {
    const play = () => {
      const game = new Connect4Game(7);
      for (let index = 0; index < 30; index += 1) {
        game.step(frame(index % 3 === 0 ? ["left"] : index % 5 === 0 ? ["attack"] : []));
      }
      return game.snapshot();
    };

    expect(play()).toEqual(play());
  });
});
