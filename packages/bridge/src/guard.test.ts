import { describe, expect, it } from "vitest";

import { isTrustedMessage } from "./guard";

describe("isTrustedMessage", () => {
  const options = { allowedOrigins: ["https://host.test"] };

  it("accepts a trusted origin", () => {
    expect(isTrustedMessage({ origin: "https://host.test", source: null }, options)).toBe(
      true,
    );
  });

  it("rejects an untrusted origin", () => {
    expect(
      isTrustedMessage({ origin: "https://evil.test", source: null }, options),
    ).toBe(false);
  });

  it("rejects everything with an empty allowlist", () => {
    expect(
      isTrustedMessage({ origin: "https://host.test", source: null }, { allowedOrigins: [] }),
    ).toBe(false);
  });

  it("does not support wildcard origins", () => {
    expect(
      isTrustedMessage({ origin: "https://evil.test", source: null }, { allowedOrigins: ["*"] }),
    ).toBe(false);
  });

  it("matches the expected source when provided", () => {
    const source = {};

    expect(
      isTrustedMessage(
        { origin: "https://host.test", source },
        { ...options, expectedSource: source },
      ),
    ).toBe(true);

    expect(
      isTrustedMessage(
        { origin: "https://host.test", source: {} },
        { ...options, expectedSource: source },
      ),
    ).toBe(false);
  });
});
