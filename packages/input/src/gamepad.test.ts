import { describe, expect, it } from "vitest";

import { readGamepadState } from "./gamepad";
import { DEFAULT_INPUT_MAP } from "./map";

function fakeGamepad(partial: { buttons?: boolean[]; axes?: number[] }): Gamepad {
  const buttons = (partial.buttons ?? []).map((pressed) => ({
    pressed,
    touched: pressed,
    value: pressed ? 1 : 0,
  }));

  return {
    id: "fake",
    index: 0,
    connected: true,
    mapping: "standard",
    timestamp: 0,
    axes: partial.axes ?? [0, 0, 0, 0],
    buttons,
    vibrationActuator: null,
  } as unknown as Gamepad;
}

describe("readGamepadState", () => {
  it("maps buttons to actions", () => {
    const state = readGamepadState(fakeGamepad({ buttons: [true] }), DEFAULT_INPUT_MAP);

    expect(state.actions.has("jump")).toBe(true);
    expect(state.actions.has("attack")).toBe(false);
  });

  it("ignores small axis values inside the deadzone", () => {
    const state = readGamepadState(fakeGamepad({ axes: [0.1, 0, 0, 0] }), DEFAULT_INPUT_MAP);

    expect(state.axis.x).toBe(0);
    expect(state.actions.has("right")).toBe(false);
  });

  it("maps a positive axis to the right action", () => {
    const state = readGamepadState(fakeGamepad({ axes: [1, 0, 0, 0] }), DEFAULT_INPUT_MAP);

    expect(state.actions.has("right")).toBe(true);
    expect(state.axis.x).toBeGreaterThan(0.5);
  });

  it("maps a negative axis to the left action", () => {
    const state = readGamepadState(fakeGamepad({ axes: [-1, 0, 0, 0] }), DEFAULT_INPUT_MAP);

    expect(state.actions.has("left")).toBe(true);
    expect(state.axis.x).toBeLessThan(-0.5);
  });

  it("maps vertical axes to up and down", () => {
    const up = readGamepadState(fakeGamepad({ axes: [0, -1, 0, 0] }), DEFAULT_INPUT_MAP);
    const down = readGamepadState(fakeGamepad({ axes: [0, 1, 0, 0] }), DEFAULT_INPUT_MAP);

    expect(up.actions.has("up")).toBe(true);
    expect(down.actions.has("down")).toBe(true);
  });
});
