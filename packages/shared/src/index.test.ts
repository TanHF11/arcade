import { describe, expect, it } from "vitest";

import { ACTIONS, PROTOCOL_VERSION, isActionName, isInputMode } from "./index";

describe("@arcade/shared", () => {
  it("exposes protocol version 1", () => {
    expect(PROTOCOL_VERSION).toBe(1);
  });

  it("recognizes every input mode", () => {
    expect(isInputMode("keyboard")).toBe(true);
    expect(isInputMode("mouse")).toBe(true);
    expect(isInputMode("touch")).toBe(true);
    expect(isInputMode("gamepad")).toBe(true);
  });

  it("rejects unknown input modes", () => {
    expect(isInputMode("arcade")).toBe(false);
    expect(isInputMode(undefined)).toBe(false);
    expect(isInputMode(3)).toBe(false);
  });

  it("recognizes action names", () => {
    expect(isActionName("jump")).toBe(true);
    expect(isActionName("attack")).toBe(true);
    expect(isActionName("fly")).toBe(false);
  });

  it("keeps the canonical action set free of duplicates", () => {
    expect(new Set(ACTIONS).size).toBe(ACTIONS.length);
    expect(ACTIONS).toContain("pause");
  });
});
