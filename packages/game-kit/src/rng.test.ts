import { describe, expect, it } from "vitest";

import { createRng } from "./rng";

function sequence(seed: number, count: number): number[] {
  const rng = createRng(seed);
  return Array.from({ length: count }, () => rng.next());
}

describe("createRng", () => {
  it("is deterministic for the same seed", () => {
    expect(sequence(123, 5)).toEqual(sequence(123, 5));
  });

  it("differs for different seeds", () => {
    expect(sequence(123, 5)).not.toEqual(sequence(124, 5));
  });

  it("returns values in [0, 1)", () => {
    for (const value of sequence(7, 200)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("keeps range within bounds", () => {
    const rng = createRng(9);
    for (let index = 0; index < 100; index += 1) {
      const value = rng.range(5, 8);
      expect(value).toBeGreaterThanOrEqual(5);
      expect(value).toBeLessThan(8);
    }
  });

  it("produces inclusive integer bounds", () => {
    const rng = createRng(11);
    const seen = new Set<number>();
    for (let index = 0; index < 200; index += 1) {
      const value = rng.int(1, 3);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(3);
      seen.add(value);
    }
    expect(seen).toEqual(new Set([1, 2, 3]));
  });
});
