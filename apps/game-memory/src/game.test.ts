import { describe, expect, it } from "vitest";
import type { ActionFrame } from "@arcade/input";
import type { ActionName } from "@arcade/shared";

import { MemoryGame } from "./game";

function frame(pressed: ActionName[] = []): ActionFrame {
  return {
    held: new Set(pressed),
    justPressed: new Set(pressed),
    justReleased: new Set(),
    axis: { x: 0, y: 0 },
  };
}

function moveTo(
  game: MemoryGame,
  x: number,
  y: number,
): void {
  for (let index = 0; index < x; index += 1) {
    game.step(frame(["right"]));
  }
  for (let index = 0; index < y; index += 1) {
    game.step(frame(["down"]));
  }
}

describe("MemoryGame", () => {
  it("shuffles eight pairs deterministically", () => {
    const first = new MemoryGame(42).snapshot().cards;
    const second = new MemoryGame(42).snapshot().cards;
    expect(first).toEqual(second);

    const counts = new Map<number, number>();
    for (const value of first) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    expect([...counts.values()]).toEqual(Array.from({ length: 8 }, () => 2));
  });

  it("matches two equal cards and scores", () => {
    const game = new MemoryGame(7);
    const cards = game.snapshot().cards;
    const first = cards[0] ?? 0;
    const matchIndex = cards.findIndex(
      (value, index) => index > 0 && value === first,
    );
    expect(matchIndex).toBeGreaterThan(0);

    game.step(frame(["attack"]));
    moveTo(game, matchIndex % 4, Math.floor(matchIndex / 4));
    game.step(frame(["attack"]));

    const snapshot = game.snapshot();
    expect(snapshot.matched[0]).toBe(true);
    expect(snapshot.matched[matchIndex]).toBe(true);
    expect(snapshot.score).toBe(100);
    expect(snapshot.flipped).toEqual([]);
  });

  it("locks mismatched cards and clears them after a delay", () => {
    const game = new MemoryGame(7);
    const cards = game.snapshot().cards;
    const first = cards[0] ?? 0;
    const mismatchIndex = cards.findIndex(
      (value, index) => index > 0 && value !== first,
    );

    game.step(frame(["attack"]));
    moveTo(game, mismatchIndex % 4, Math.floor(mismatchIndex / 4));
    game.step(frame(["attack"]));

    expect(game.snapshot().lockTimer).toBe(45);
    expect(game.snapshot().flipped).toHaveLength(2);

    for (let index = 0; index < 45; index += 1) {
      game.step(frame());
    }
    expect(game.snapshot().flipped).toEqual([]);
  });

  it("clamps the cursor at the board edges", () => {
    const game = new MemoryGame(1);
    game.step(frame(["left"]));
    game.step(frame(["up"]));
    expect(game.snapshot().cursor).toEqual({ x: 0, y: 0 });

    for (let index = 0; index < 6; index += 1) {
      game.step(frame(["right"]));
      game.step(frame(["down"]));
    }
    expect(game.snapshot().cursor).toEqual({ x: 3, y: 3 });
  });
});
