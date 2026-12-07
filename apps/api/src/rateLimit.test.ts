import { describe, expect, it } from "vitest";

import { RateLimiter } from "./rateLimit.ts";

describe("RateLimiter", () => {
  it("allows requests up to the limit", () => {
    const limiter = new RateLimiter(2, 1000);

    expect(limiter.allow("ip", 0)).toBe(true);
    expect(limiter.allow("ip", 10)).toBe(true);
    expect(limiter.allow("ip", 20)).toBe(false);
  });

  it("resets after the window", () => {
    const limiter = new RateLimiter(1, 1000);

    expect(limiter.allow("ip", 0)).toBe(true);
    expect(limiter.allow("ip", 500)).toBe(false);
    expect(limiter.allow("ip", 1001)).toBe(true);
  });

  it("tracks keys independently", () => {
    const limiter = new RateLimiter(1, 1000);

    expect(limiter.allow("a", 0)).toBe(true);
    expect(limiter.allow("b", 0)).toBe(true);
    expect(limiter.allow("a", 0)).toBe(false);
  });
});
