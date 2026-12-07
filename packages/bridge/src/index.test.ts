import { PROTOCOL_VERSION } from "@arcade/shared";
import { describe, expect, it } from "vitest";

import { createEnvelope, parseEnvelope } from "./index";

const TYPE = "game:ready";

describe("createEnvelope", () => {
  it("fills protocol version, id and ts", () => {
    const envelope = createEnvelope(TYPE, { ok: true }, { id: "fixed", ts: 42 });

    expect(envelope).toEqual({
      v: PROTOCOL_VERSION,
      id: "fixed",
      type: TYPE,
      ts: 42,
      payload: { ok: true },
    });
  });

  it("omits replyTo unless provided", () => {
    const envelope = createEnvelope(TYPE, {}, { id: "a", ts: 1 });
    expect("replyTo" in envelope).toBe(false);
  });

  it("keeps replyTo when provided", () => {
    const envelope = createEnvelope(TYPE, {}, { id: "a", ts: 1, replyTo: "b" });
    expect(envelope.replyTo).toBe("b");
  });

  it("rejects an empty type", () => {
    expect(() => createEnvelope("", {})).toThrow();
  });
});

describe("parseEnvelope", () => {
  const valid = {
    v: PROTOCOL_VERSION,
    id: "id-1",
    type: TYPE,
    ts: 123,
    payload: { seed: 7 },
  };

  it("accepts a well-formed envelope", () => {
    const result = parseEnvelope(valid);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.envelope.type).toBe(TYPE);
      expect(result.envelope.payload).toEqual({ seed: 7 });
    }
  });

  it("accepts a well-formed envelope with an allowed type", () => {
    expect(parseEnvelope(valid, [TYPE]).ok).toBe(true);
  });

  it("rejects non-objects", () => {
    expect(parseEnvelope(null).ok).toBe(false);
    expect(parseEnvelope("nope").ok).toBe(false);
    expect(parseEnvelope(42).ok).toBe(false);
  });

  it("rejects a wrong protocol version", () => {
    expect(parseEnvelope({ ...valid, v: 99 }).ok).toBe(false);
  });

  it("rejects missing or invalid fields", () => {
    expect(parseEnvelope({ ...valid, id: "" }).ok).toBe(false);
    expect(parseEnvelope({ ...valid, type: "" }).ok).toBe(false);
    expect(parseEnvelope({ ...valid, ts: "now" }).ok).toBe(false);
    expect(parseEnvelope({ ...valid, ts: Number.NaN }).ok).toBe(false);
    expect(parseEnvelope({ ...valid, replyTo: 5 }).ok).toBe(false);
  });

  it("rejects a missing payload", () => {
    const { payload: _payload, ...withoutPayload } = valid;
    expect(parseEnvelope(withoutPayload).ok).toBe(false);
  });

  it("rejects types outside the allowlist", () => {
    const result = parseEnvelope(valid, ["game:score"]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("unexpected type");
    }
  });
});
