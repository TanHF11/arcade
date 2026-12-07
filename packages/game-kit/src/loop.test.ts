import { describe, expect, it } from "vitest";

import { advanceClock } from "./loop";

describe("advanceClock", () => {
  it("counts whole steps and keeps the remainder", () => {
    expect(advanceClock(0, 16, 10)).toEqual({ steps: 1, remainderMs: 6 });
  });

  it("carries the remainder into the next frame", () => {
    expect(advanceClock(6, 5, 10)).toEqual({ steps: 1, remainderMs: 1 });
  });

  it("does not step when there is not enough time", () => {
    expect(advanceClock(0, 4, 10)).toEqual({ steps: 0, remainderMs: 4 });
  });

  it("ignores negative deltas", () => {
    expect(advanceClock(3, -50, 10)).toEqual({ steps: 0, remainderMs: 3 });
  });

  it("caps the number of steps per frame", () => {
    expect(advanceClock(0, 1000, 10, 5)).toEqual({ steps: 5, remainderMs: 950 });
  });
});
