import { describe, expect, it } from "vitest";

import { resolveHostOrigin } from "./host";

describe("resolveHostOrigin", () => {
  it("returns the host origin when embedded", () => {
    expect(
      resolveHostOrigin("?host=https%3A%2F%2Fhost.test%2Froom", true),
    ).toBe("https://host.test");
  });

  it("returns null when standalone", () => {
    expect(resolveHostOrigin("?host=https%3A%2F%2Fhost.test", false)).toBeNull();
  });

  it("returns null without a host param", () => {
    expect(resolveHostOrigin("", true)).toBeNull();
  });

  it("returns null for an invalid host", () => {
    expect(resolveHostOrigin("?host=not-a-url", true)).toBeNull();
  });
});
