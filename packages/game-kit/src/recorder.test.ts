import { describe, expect, it } from "vitest";

import { InputRecorder } from "./recorder";

describe("InputRecorder", () => {
  it("records press and release edges", () => {
    const recorder = new InputRecorder();
    recorder.record(1, ["jump"], []);
    recorder.record(5, [], ["jump"]);

    expect(recorder.size).toBe(2);
    expect(recorder.toLog()).toEqual([
      { tick: 1, actions: [{ a: "jump", p: "down" }] },
      { tick: 5, actions: [{ a: "jump", p: "up" }] },
    ]);
  });

  it("skips ticks without edges", () => {
    const recorder = new InputRecorder();
    recorder.record(1, [], []);
    expect(recorder.size).toBe(0);
  });

  it("returns a deep copy", () => {
    const recorder = new InputRecorder();
    recorder.record(1, ["attack"], []);

    const log = recorder.toLog();
    log[0]?.actions.push({ a: "jump", p: "down" });

    expect(recorder.toLog()[0]?.actions).toHaveLength(1);
  });

  it("clears all frames", () => {
    const recorder = new InputRecorder();
    recorder.record(1, ["jump"], []);
    recorder.clear();
    expect(recorder.size).toBe(0);
  });

  it("respects the capacity", () => {
    const recorder = new InputRecorder(2);
    recorder.record(1, ["jump"], []);
    recorder.record(2, [], ["jump"]);
    recorder.record(3, ["attack"], []);

    expect(recorder.size).toBe(2);
  });
});
