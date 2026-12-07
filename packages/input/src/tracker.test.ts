import { describe, expect, it } from "vitest";

import { ActionTracker } from "./tracker";

describe("ActionTracker", () => {
  it("merges actions across sources", () => {
    const tracker = new ActionTracker();
    tracker.setSource("keyboard", ["jump"] as const);
    tracker.setSource("gamepad", ["jump", "attack"] as const);

    const frame = tracker.consume();
    expect([...frame.held].sort()).toEqual(["attack", "jump"]);
  });

  it("does not release an action while another source holds it", () => {
    const tracker = new ActionTracker();
    tracker.setSource("keyboard", ["jump"] as const);
    tracker.setSource("gamepad", ["jump"] as const);
    tracker.consume();

    tracker.clearSource("gamepad");
    const frame = tracker.consume();

    expect(frame.held.has("jump")).toBe(true);
    expect(frame.justReleased.has("jump")).toBe(false);
  });

  it("emits a press edge only once", () => {
    const tracker = new ActionTracker();
    tracker.setSource("keyboard", ["jump", "attack"] as const);
    tracker.setSource("keyboard", ["jump", "attack"] as const);

    const first = tracker.consume();
    expect([...first.justPressed].sort()).toEqual(["attack", "jump"]);

    const second = tracker.consume();
    expect(second.justPressed.size).toBe(0);
  });

  it("emits a release edge when the last source lets go", () => {
    const tracker = new ActionTracker();
    tracker.setSource("keyboard", ["jump"] as const);
    tracker.consume();

    tracker.setSource("keyboard", [] as const);
    const frame = tracker.consume();

    expect(frame.held.size).toBe(0);
    expect([...frame.justReleased]).toEqual(["jump"]);
  });

  it("records a press and release within the same frame", () => {
    const tracker = new ActionTracker();
    tracker.setSource("keyboard", ["jump"] as const);
    tracker.setSource("keyboard", [] as const);

    const frame = tracker.consume();
    expect(frame.held.size).toBe(0);
    expect(frame.justPressed.has("jump")).toBe(true);
    expect(frame.justReleased.has("jump")).toBe(true);
  });

  it("normalizes the axis and keeps it across frames", () => {
    const tracker = new ActionTracker();
    tracker.setAxis(3, 4);

    const frame = tracker.consume();
    expect(Math.hypot(frame.axis.x, frame.axis.y)).toBeCloseTo(1);

    const again = tracker.consume();
    expect(again.axis).toEqual(frame.axis);
  });

  it("releases everything on clearAll", () => {
    const tracker = new ActionTracker();
    tracker.setSource("keyboard", ["jump"] as const);
    tracker.consume();

    tracker.clearAll();
    const frame = tracker.consume();

    expect(frame.held.size).toBe(0);
    expect(frame.justReleased.has("jump")).toBe(true);
  });
});
