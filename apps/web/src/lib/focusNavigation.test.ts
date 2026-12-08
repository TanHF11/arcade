import { describe, expect, it } from "vitest";

import { pickDirectionalIndex, type FocusRect } from "./focusNavigation";

const current: FocusRect = { left: 100, top: 100, width: 80, height: 40 };

describe("pickDirectionalIndex", () => {
  it("picks the nearest element in the requested direction", () => {
    const candidates: FocusRect[] = [
      { left: 100, top: 20, width: 80, height: 40 },
      { left: 100, top: 180, width: 80, height: 40 },
      { left: 20, top: 100, width: 50, height: 40 },
      { left: 240, top: 100, width: 50, height: 40 },
    ];
    expect(pickDirectionalIndex(current, candidates, "up")).toBe(0);
    expect(pickDirectionalIndex(current, candidates, "down")).toBe(1);
    expect(pickDirectionalIndex(current, candidates, "left")).toBe(2);
    expect(pickDirectionalIndex(current, candidates, "right")).toBe(3);
  });

  it("returns -1 when nothing lies in that direction", () => {
    const candidates: FocusRect[] = [
      { left: 100, top: 20, width: 80, height: 40 },
    ];
    expect(pickDirectionalIndex(current, candidates, "down")).toBe(-1);
  });
});
