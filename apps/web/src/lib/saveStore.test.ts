import { describe, expect, it } from "vitest";

import { SaveStore, createMemoryStorage } from "./saveStore";

describe("SaveStore", () => {
  it("round-trips a save", () => {
    const store = new SaveStore({ storage: createMemoryStorage() });
    const result = store.save("demo", "default", 2, { best: 120 });

    expect(result.ok).toBe(true);
    const loaded = store.load("demo");
    expect(loaded?.slot).toBe("default");
    expect(loaded?.schemaVersion).toBe(2);
    expect(loaded?.data).toEqual({ best: 120 });
  });

  it("isolates saves per game and slot", () => {
    const store = new SaveStore({ storage: createMemoryStorage() });
    store.save("a", "default", 1, { best: 1 });
    store.save("b", "default", 1, { best: 2 });
    store.save("a", "slot2", 1, { best: 3 });

    expect(store.load("a")?.data).toEqual({ best: 1 });
    expect(store.load("b")?.data).toEqual({ best: 2 });
    expect(store.load("a", "slot2")?.data).toEqual({ best: 3 });
  });

  it("rejects oversized saves", () => {
    const store = new SaveStore({ storage: createMemoryStorage(), maxBytes: 8 });
    const result = store.save("demo", "default", 1, { best: 123456789 });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("SAVE_TOO_LARGE");
    }
    expect(store.load("demo")).toBeNull();
  });

  it("keeps a backup of the previous save", () => {
    const store = new SaveStore({ storage: createMemoryStorage() });
    store.save("demo", "default", 1, { best: 10 });
    store.save("demo", "default", 1, { best: 20 });

    expect(store.load("demo")?.data).toEqual({ best: 20 });
    expect(store.loadBackup("demo")?.data).toEqual({ best: 10 });
  });

  it("ignores corrupt data", () => {
    const storage = createMemoryStorage();
    storage.setItem("arcade.save:demo:default", "{not json");

    const store = new SaveStore({ storage });
    expect(store.load("demo")).toBeNull();
  });

  it("reports storage failures", () => {
    const storage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => undefined,
    };

    const store = new SaveStore({ storage });
    const result = store.save("demo", "default", 1, { best: 1 });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("STORAGE_WRITE_FAILED");
    }
  });

  it("rejects non-serializable data", () => {
    const store = new SaveStore({ storage: createMemoryStorage() });
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    const result = store.save("demo", "default", 1, circular);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("INVALID_DATA");
    }
  });

  it("clears a save", () => {
    const store = new SaveStore({ storage: createMemoryStorage() });
    store.save("demo", "default", 1, { best: 1 });
    store.clear("demo");

    expect(store.load("demo")).toBeNull();
  });
});
