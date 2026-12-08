import { describe, expect, it, vi } from "vitest";

import { applyDeadzone, normalizeAxis, rumble } from "./math";

describe("applyDeadzone", () => {
  it("zeroes values inside the deadzone", () => {
    expect(applyDeadzone(0.1, 0.25)).toBe(0);
  });
});

describe("normalizeAxis", () => {
  it("scales overflow back to length 1", () => {
    const { x, y } = normalizeAxis(3, 4);
    expect(Math.hypot(x, y)).toBeCloseTo(1);
  });
});

describe("rumble", () => {
  it("calls the haptic actuator with clamped strength", () => {
    const playEffect = vi.fn();
    const gamepad = {
      vibrationActuator: { playEffect },
    } as unknown as Gamepad;

    rumble(gamepad, 2, 100);

    expect(playEffect).toHaveBeenCalledWith("dual-rumble", {
      duration: 100,
      startDelay: 0,
      strongMagnitude: 1,
      weakMagnitude: 0.6,
    });
  });

  it("ignores gamepads without haptics", () => {
    const gamepad = {} as Gamepad;
    expect(() => rumble(gamepad, 0.5)).not.toThrow();
  });
});
