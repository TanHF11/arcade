import { describe, expect, it } from "vitest";

import {
  GAME_TO_HOST_TYPES,
  HOST_TO_GAME_TYPES,
  isGameToHostType,
  isHostToGameType,
} from "./messages";

describe("message catalog", () => {
  it("keeps the game→host list free of duplicates", () => {
    expect(new Set(GAME_TO_HOST_TYPES).size).toBe(GAME_TO_HOST_TYPES.length);
  });

  it("keeps the host→game list free of duplicates", () => {
    expect(new Set(HOST_TO_GAME_TYPES).size).toBe(HOST_TO_GAME_TYPES.length);
  });

  it("keeps both namespaces separate", () => {
    for (const type of GAME_TO_HOST_TYPES) {
      expect(type.startsWith("game:")).toBe(true);
    }
    for (const type of HOST_TO_GAME_TYPES) {
      expect(type.startsWith("host:")).toBe(true);
    }
  });

  it("recognizes known message types", () => {
    expect(isGameToHostType("game:ready")).toBe(true);
    expect(isGameToHostType("game:score")).toBe(true);
    expect(isHostToGameType("host:init")).toBe(true);
    expect(isHostToGameType("host:score:ok")).toBe(true);
  });

  it("rejects cross-namespace and unknown types", () => {
    expect(isGameToHostType("host:init")).toBe(false);
    expect(isHostToGameType("game:ready")).toBe(false);
    expect(isGameToHostType("game:fly")).toBe(false);
    expect(isHostToGameType(42)).toBe(false);
  });
});
