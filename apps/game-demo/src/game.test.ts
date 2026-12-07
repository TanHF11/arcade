import type { ActionFrame } from "@arcade/input";
import type { ActionName } from "@arcade/shared";
import { describe, expect, it } from "vitest";

import { DemoGame, overlaps } from "./game";

function frame(held: ActionName[] = []): ActionFrame {
  return {
    held: new Set<ActionName>(held),
    justPressed: new Set<ActionName>(),
    justReleased: new Set<ActionName>(),
    axis: { x: 0, y: 0 },
  };
}

function run(
  seed: number,
  ticks: number,
  script: (tick: number) => ActionName[],
): DemoGame {
  const game = new DemoGame({ seed });
  for (let index = 0; index < ticks; index += 1) {
    game.step(frame(script(game.tick)));
  }
  return game;
}

describe("DemoGame", () => {
  it("is deterministic for the same seed and inputs", () => {
    const script = (tick: number): ActionName[] =>
      Math.floor(tick / 40) % 2 === 0 ? ["left"] : ["right"];

    const first = run(42, 600, script).snapshot();
    const second = run(42, 600, script).snapshot();

    expect(first).toEqual(second);
  });

  it("produces different layouts for different seeds", () => {
    const first = run(42, 120, () => []).snapshot();
    const second = run(43, 120, () => []).snapshot();

    expect(first.hazards).not.toEqual(second.hazards);
  });

  it("increments the score every tick", () => {
    const game = new DemoGame({ seed: 2 });
    for (let index = 0; index < 10; index += 1) {
      game.step(frame());
    }
    expect(game.score).toBe(10);
  });

  it("clamps the player inside the arena", () => {
    const game = run(1, 120, () => ["left"]);
    expect(game.snapshot().player.x).toBe(0);
  });

  it("ends when a hazard hits the player", () => {
    const game = new DemoGame({ seed: 7, width: 80 });
    for (let index = 0; index < 400 && !game.isOver; index += 1) {
      game.step(frame());
    }

    expect(game.isOver).toBe(true);
    expect(game.score).toBeGreaterThan(0);
  });

  it("stops advancing after game over", () => {
    const game = new DemoGame({ seed: 7, width: 80 });
    for (let index = 0; index < 400 && !game.isOver; index += 1) {
      game.step(frame());
    }

    const scoreAtOver = game.score;
    game.step(frame());
    expect(game.score).toBe(scoreAtOver);
  });

  it("resets to a clean run", () => {
    const game = new DemoGame({ seed: 7, width: 80 });
    for (let index = 0; index < 400 && !game.isOver; index += 1) {
      game.step(frame());
    }
    expect(game.isOver).toBe(true);

    game.reset(7);
    expect(game.isOver).toBe(false);
    expect(game.tick).toBe(0);
    expect(game.score).toBe(0);
  });
});

describe("overlaps", () => {
  it("detects intersecting rectangles", () => {
    expect(overlaps({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 })).toBe(
      true,
    );
  });

  it("rejects separated rectangles", () => {
    expect(overlaps({ x: 0, y: 0, w: 10, h: 10 }, { x: 20, y: 0, w: 5, h: 5 })).toBe(
      false,
    );
  });

  it("rejects touching edges", () => {
    expect(overlaps({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 5, h: 5 })).toBe(
      false,
    );
  });
});
