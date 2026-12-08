import { describe, expect, it } from "vitest";
import type { ActionFrame } from "@arcade/input";
import type { ActionName } from "@arcade/shared";

import { WhackGame } from "./game";

function frame(pressed: ActionName[] = []): ActionFrame {
  return {
    held: new Set(pressed),
    justPressed: new Set(pressed),
    justReleased: new Set(),
    axis: { x: 0, y: 0 },
  };
}

function moveTo(game: WhackGame, cell: number): void {
  const start = game.snapshot().cursor;
  const startX = start % 3;
  const startY = Math.floor(start / 3);
  const targetX = cell % 3;
  const targetY = Math.floor(cell / 3);

  for (let index = startX; index < targetX; index += 1) {
    game.step(frame(["right"]));
  }
  for (let index = startX; index > targetX; index -= 1) {
    game.step(frame(["left"]));
  }
  for (let index = startY; index < targetY; index += 1) {
    game.step(frame(["down"]));
  }
  for (let index = startY; index > targetY; index -= 1) {
    game.step(frame(["up"]));
  }
}

describe("WhackGame", () => {
  it("spawns a mole after the initial delay", () => {
    const game = new WhackGame(1);
    for (let index = 0; index < 30; index += 1) {
      game.step(frame());
    }
    expect(game.snapshot().moles).toHaveLength(1);
  });

  it("scores a hit and increments the combo", () => {
    const game = new WhackGame(1);
    for (let index = 0; index < 30; index += 1) {
      game.step(frame());
    }
    const mole = game.snapshot().moles[0];
    expect(mole).toBeDefined();
    if (mole === undefined) {
      return;
    }

    moveTo(game, mole.cell);
    game.step(frame(["attack"]));
    const snapshot = game.snapshot();
    expect(snapshot.hits).toBe(1);
    expect(snapshot.combo).toBe(1);
    expect(snapshot.score).toBe(12);
    expect(snapshot.moles).toHaveLength(0);
  });

  it("counts a miss when no mole is under the cursor", () => {
    const game = new WhackGame(1);
    const mole = game.snapshot().moles[0];
    expect(mole).toBeUndefined();
    game.step(frame(["attack"]));
    expect(game.snapshot().misses).toBe(1);
    expect(game.snapshot().combo).toBe(0);
  });

  it("ends when the timer runs out", () => {
    const game = new WhackGame(1, 5);
    for (let index = 0; index < 5; index += 1) {
      game.step(frame());
    }
    expect(game.isOver).toBe(true);
    expect(game.snapshot().status).toBe("over");
  });

  it("is deterministic for the same seed and inputs", () => {
    const play = () => {
      const game = new WhackGame(42);
      for (let index = 0; index < 200; index += 1) {
        game.step(frame(index % 40 === 0 ? ["attack"] : []));
      }
      return game.snapshot();
    };

    expect(play()).toEqual(play());
  });
});
