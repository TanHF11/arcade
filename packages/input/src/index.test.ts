import { describe, expect, it } from "vitest";

import { DEFAULT_INPUT_MAP, applyDeadzone, normalizeAxis, resolveAction } from "./index";

describe("resolveAction", () => {
  it("maps WASD and arrows to the same actions", () => {
    expect(resolveAction("KeyW")).toBe("up");
    expect(resolveAction("ArrowUp")).toBe("up");
    expect(resolveAction("KeyD")).toBe("right");
    expect(resolveAction("ArrowRight")).toBe("right");
  });

  it("maps jump and attack", () => {
    expect(resolveAction("Space")).toBe("jump");
    expect(resolveAction("KeyK")).toBe("attack");
  });

  it("returns null for unmapped keys", () => {
    expect(resolveAction("KeyZ")).toBe(null);
  });

  it("respects a custom map", () => {
    const custom = {
      deadzone: 0.2,
      actions: { jump: { keys: ["KeyZ"] } },
    };

    expect(resolveAction("KeyZ", custom)).toBe("jump");
    expect(resolveAction("Space", custom)).toBe(null);
  });

  it("ignores unknown action keys in a malformed map", () => {
    const map = { deadzone: 0.2, actions: { fly: { keys: ["KeyZ"] } } };
    expect(resolveAction("KeyZ", map)).toBe(null);
  });
});

describe("applyDeadzone", () => {
  it("zeroes values inside the deadzone", () => {
    expect(applyDeadzone(0.1, 0.25)).toBe(0);
    expect(applyDeadzone(-0.2, 0.25)).toBe(0);
  });

  it("rescales values outside the deadzone", () => {
    expect(applyDeadzone(0.625, 0.25)).toBeCloseTo(0.5);
    expect(applyDeadzone(-1, 0.25)).toBeCloseTo(-1);
  });

  it("clamps the threshold to [0, 1]", () => {
    expect(applyDeadzone(0.5, 2)).toBe(0);
    expect(applyDeadzone(0.5, -1)).toBe(0.5);
  });
});

describe("normalizeAxis", () => {
  it("keeps vectors within the unit circle unchanged", () => {
    expect(normalizeAxis(0.3, 0.4)).toEqual({ x: 0.3, y: 0.4 });
  });

  it("scales diagonal overflow back to length 1", () => {
    const { x, y } = normalizeAxis(3, 4);
    expect(Math.hypot(x, y)).toBeCloseTo(1);
  });
});

describe("DEFAULT_INPUT_MAP", () => {
  it("has a sane deadzone", () => {
    expect(DEFAULT_INPUT_MAP.deadzone).toBeGreaterThan(0);
    expect(DEFAULT_INPUT_MAP.deadzone).toBeLessThan(1);
  });
});
