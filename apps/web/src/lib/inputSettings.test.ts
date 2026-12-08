import { DEFAULT_INPUT_MAP } from "@arcade/input";
import { describe, expect, it } from "vitest";

import {
  DEFAULT_INPUT_SETTINGS,
  buildInputMap,
  validateInputSettings,
} from "./inputSettings";

describe("validateInputSettings", () => {
  it("returns defaults for invalid input", () => {
    expect(validateInputSettings(null).preset).toBe(
      DEFAULT_INPUT_SETTINGS.preset,
    );
    expect(validateInputSettings("nope").deadzone).toBe(
      DEFAULT_INPUT_SETTINGS.deadzone,
    );
  });

  it("merges valid customization over defaults", () => {
    const settings = validateInputSettings({
      preset: "playstation",
      deadzone: 0.4,
      rumble: 0.3,
      keys: { jump: ["KeyZ"] },
    });

    expect(settings.preset).toBe("playstation");
    expect(settings.deadzone).toBe(0.4);
    expect(settings.rumble).toBe(0.3);
    expect(settings.keys.jump).toEqual(["KeyZ"]);
    expect(settings.keys.attack).toEqual(
      DEFAULT_INPUT_MAP.actions.attack?.keys,
    );
  });

  it("clamps numeric values and drops invalid keys", () => {
    const settings = validateInputSettings({
      preset: "xbox",
      deadzone: 5,
      rumble: -3,
      keys: { jump: ["KeyZ", 42, ""], attack: "nope" },
    });

    expect(settings.deadzone).toBe(1);
    expect(settings.rumble).toBe(0);
    expect(settings.keys.jump).toEqual(["KeyZ"]);
    expect(settings.keys.attack).toEqual(
      DEFAULT_INPUT_MAP.actions.attack?.keys,
    );
  });
});

describe("buildInputMap", () => {
  it("applies custom keys and deadzone", () => {
    const settings = validateInputSettings({
      preset: "xbox",
      deadzone: 0.4,
      rumble: 0.5,
      keys: { jump: ["KeyZ"] },
    });

    const map = buildInputMap(settings);
    expect(map.deadzone).toBe(0.4);
    expect(map.actions.jump?.keys).toEqual(["KeyZ"]);
    expect(map.actions.attack?.keys).toEqual(
      DEFAULT_INPUT_MAP.actions.attack?.keys,
    );
  });
});
