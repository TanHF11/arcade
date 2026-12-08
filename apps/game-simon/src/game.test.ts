import { describe, expect, it } from "vitest";
import type { ActionFrame } from "@arcade/input";
import type { ActionName } from "@arcade/shared";

import { SimonGame } from "./game";

const ACTIONS: ActionName[] = ["up", "right", "down", "left"];

function frame(pressed: ActionName[] = []): ActionFrame {
  return {
    held: new Set(pressed),
    justPressed: new Set(pressed),
    justReleased: new Set(),
    axis: { x: 0, y: 0 },
  };
}

function finishShowing(game: SimonGame): void {
  let guard = 0;
  while (game.snapshot().phase === "showing" && guard < 200) {
    game.step(frame());
    guard += 1;
  }
}

describe("SimonGame", () => {
  it("starts by showing a one-pad sequence", () => {
    const snapshot = new SimonGame(1).snapshot();
    expect(snapshot.phase).toBe("showing");
    expect(snapshot.sequence).toHaveLength(1);
    expect(snapshot.round).toBe(1);
  });

  it("switches to input after the sequence finishes", () => {
    const game = new SimonGame(1);
    finishShowing(game);
    const snapshot = game.snapshot();
    expect(snapshot.phase).toBe("input");
    expect(snapshot.expected).toBe(0);
    expect(snapshot.activePad).toBeNull();
  });

  it("scores a correct repeat and adds a new pad", () => {
    const game = new SimonGame(7);
    finishShowing(game);
    const pad = game.snapshot().sequence[0] ?? 0;

    game.step(frame([ACTIONS[pad] ?? "up"]));
    const snapshot = game.snapshot();
    expect(snapshot.phase).toBe("showing");
    expect(snapshot.round).toBe(2);
    expect(snapshot.sequence).toHaveLength(2);
    expect(snapshot.score).toBe(50);
  });

  it("ends on a wrong pad", () => {
    const game = new SimonGame(7);
    finishShowing(game);
    const pad = game.snapshot().sequence[0] ?? 0;
    const wrong = ACTIONS[(pad + 1) % 4] ?? "up";

    game.step(frame([wrong]));
    expect(game.isOver).toBe(true);
  });

  it("is deterministic for the same seed", () => {
    const first = new SimonGame(123).snapshot().sequence;
    const second = new SimonGame(123).snapshot().sequence;
    expect(first).toEqual(second);
  });
});
