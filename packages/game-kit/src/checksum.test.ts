import { describe, expect, it } from "vitest";

import { checksum } from "./checksum";

describe("checksum", () => {
  it("is stable for the same value", () => {
    expect(checksum({ score: 42, tick: 10 })).toBe(checksum({ score: 42, tick: 10 }));
  });

  it("changes when the value changes", () => {
    expect(checksum({ score: 42 })).not.toBe(checksum({ score: 43 }));
  });

  it("returns an 8-char hex string", () => {
    expect(checksum("arcade")).toMatch(/^[0-9a-f]{8}$/);
  });
});
