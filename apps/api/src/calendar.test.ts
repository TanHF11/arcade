import { describe, expect, it } from "vitest";
import * as shared from "@arcade/shared";

import * as api from "./calendar.ts";

describe("API calendar parity", () => {
  it("matches the shared implementation", () => {
    for (const date of [
      "2026-01-01",
      "2026-01-15",
      "2026-02-28",
      "2026-12-08",
      "2030-06-30",
    ]) {
      expect(api.arcadeCalendarDay(date)).toEqual(shared.arcadeCalendarDay(date));
      expect(api.dailyCoinsForDate(date)).toBe(shared.dailyCoinsForDate(date));
      expect(api.isDoubleCoinDay(date)).toBe(shared.isDoubleCoinDay(date));
      expect(api.nextDoubleCoinDay(date)).toBe(shared.nextDoubleCoinDay(date));
    }
  });
});
