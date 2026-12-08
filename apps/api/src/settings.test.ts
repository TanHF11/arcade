import { describe, expect, it } from "vitest";

import { openDatabase } from "./db.ts";
import { SettingsService } from "./settings.ts";

function createService(): SettingsService {
  return new SettingsService(openDatabase(":memory:"));
}

const valid = {
  preset: "xbox",
  deadzone: 0.25,
  rumble: 0.7,
  keys: { jump: ["Space"], attack: ["KeyK"] },
};

describe("SettingsService", () => {
  it("round-trips input settings", () => {
    const settings = createService();
    expect(settings.saveInput("u1", valid, 1000)).toEqual(valid);
    expect(settings.getInput("u1")).toEqual(valid);
  });

  it("returns null when no settings exist", () => {
    const settings = createService();
    expect(settings.getInput("u1")).toBeNull();
  });

  it("rejects invalid payloads", () => {
    const settings = createService();

    expect(settings.saveInput("u1", { ...valid, preset: "nope" })).toBeNull();
    expect(settings.saveInput("u1", { ...valid, deadzone: 2 })).toBeNull();
    expect(settings.saveInput("u1", { ...valid, rumble: -1 })).toBeNull();
    expect(settings.saveInput("u1", { ...valid, keys: { jump: [1] } })).toBeNull();
    expect(settings.saveInput("u1", { ...valid, keys: "nope" })).toBeNull();
  });

  it("keeps settings per user", () => {
    const settings = createService();
    settings.saveInput("u1", valid);
    expect(settings.getInput("u2")).toBeNull();
  });
});
