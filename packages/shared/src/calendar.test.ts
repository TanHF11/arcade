import { describe, expect, it } from "vitest";

import {
  arcadeCalendarDay,
  dailyCoinsForDate,
  featuredGameIndex,
  isDoubleCoinDay,
  nextDoubleCoinDay,
} from "./calendar";

const DATE = "2026-01-15";

describe("arcade calendar", () => {
  it("is deterministic for the same date", () => {
    expect(arcadeCalendarDay(DATE)).toEqual(arcadeCalendarDay(DATE));
    expect(isDoubleCoinDay(DATE)).toBe(isDoubleCoinDay(DATE));
    expect(featuredGameIndex(DATE, 10)).toBe(featuredGameIndex(DATE, 10));
  });

  it("keeps daily coins at 10 or double", () => {
    const day = arcadeCalendarDay(DATE);
    expect([10, 20]).toContain(day.dailyCoins);
    expect(day.dailyCoins).toBe(day.doubleCoins ? 20 : 10);
    expect(dailyCoinsForDate(DATE)).toBe(day.dailyCoins);
  });

  it("finds a double coin day within 60 days", () => {
    const next = nextDoubleCoinDay(DATE);
    expect(next > DATE).toBe(true);
    expect(isDoubleCoinDay(next)).toBe(true);
  });

  it("keeps the featured game index in range", () => {
    for (const count of [1, 4, 10]) {
      const index = featuredGameIndex(DATE, count);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(count);
    }
    expect(featuredGameIndex(DATE, 0)).toBe(0);
  });
});
