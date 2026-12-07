import { describe, expect, it } from "vitest";

import { createInput } from "./controller";
import { DEFAULT_INPUT_MAP } from "./map";

class FakeTarget {
  private readonly listeners = new Map<string, Set<(event: unknown) => void>>();

  addEventListener(type: string, listener: (event: unknown) => void): void {
    let set = this.listeners.get(type);
    if (set === undefined) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener);
  }

  removeEventListener(type: string, listener: (event: unknown) => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  dispatch(type: string, event: unknown): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event);
    }
  }
}

function fakeWindow(target: FakeTarget): Window {
  return target as unknown as Window;
}

function keyEvent(code: string): {
  code: string;
  repeat: boolean;
  preventDefault: () => void;
} {
  return { code, repeat: false, preventDefault: () => undefined };
}

function fakeGamepad(): Gamepad {
  return {
    id: "fake",
    index: 0,
    connected: true,
    mapping: "standard",
    timestamp: 0,
    axes: [0, 0, 0, 0],
    buttons: [{ pressed: true, touched: true, value: 1 }],
  } as unknown as Gamepad;
}

describe("createInput", () => {
  it("tracks the keyboard as the last source", () => {
    const target = new FakeTarget();
    const controller = createInput({
      map: DEFAULT_INPUT_MAP,
      keyboardTarget: fakeWindow(target),
      getGamepads: () => [],
    });

    controller.start();
    target.dispatch("keydown", keyEvent("KeyD"));

    expect(controller.lastSource).toBe("keyboard");
    expect(controller.tracker.isHeld("right")).toBe(true);

    controller.stop();
    expect(controller.lastSource).toBeNull();
    expect(controller.tracker.isHeld("right")).toBe(false);
  });

  it("releases a key on keyup", () => {
    const target = new FakeTarget();
    const controller = createInput({
      map: DEFAULT_INPUT_MAP,
      keyboardTarget: fakeWindow(target),
      getGamepads: () => [],
    });

    controller.start();
    target.dispatch("keydown", keyEvent("Space"));
    expect(controller.tracker.isHeld("jump")).toBe(true);

    target.dispatch("keyup", keyEvent("Space"));
    expect(controller.tracker.isHeld("jump")).toBe(false);

    controller.stop();
  });

  it("tracks the gamepad as the last source", () => {
    const target = new FakeTarget();
    const controller = createInput({
      map: DEFAULT_INPUT_MAP,
      keyboardTarget: fakeWindow(target),
      getGamepads: () => [fakeGamepad()],
    });

    controller.start();
    controller.poll();

    expect(controller.lastSource).toBe("gamepad");
    expect(controller.tracker.isHeld("jump")).toBe(true);

    controller.stop();
  });

  it("ignores a connected but idle gamepad", () => {
    const target = new FakeTarget();
    const idle = {
      id: "idle",
      index: 0,
      connected: true,
      mapping: "standard",
      timestamp: 0,
      axes: [0, 0, 0, 0],
      buttons: [],
    } as unknown as Gamepad;

    const controller = createInput({
      map: DEFAULT_INPUT_MAP,
      keyboardTarget: fakeWindow(target),
      getGamepads: () => [idle],
    });

    controller.start();
    controller.poll();

    expect(controller.lastSource).toBeNull();
    controller.stop();
  });
});
