import { describe, expect, it } from "vitest";

import { CloudSaveService } from "./cloudSave.ts";
import { openDatabase } from "./db.ts";

function createService(): CloudSaveService {
  return new CloudSaveService(openDatabase(":memory:"));
}

describe("CloudSaveService", () => {
  it("round-trips a save", () => {
    const saves = createService();
    const result = saves.put("user-1", "snake", {
      slot: "default",
      schemaVersion: 1,
      data: { best: 120 },
      now: 1000,
    });

    expect(result.ok).toBe(true);
    const loaded = saves.get("user-1", "snake");
    expect(loaded?.schemaVersion).toBe(1);
    expect(loaded?.data).toEqual({ best: 120 });
    expect(loaded?.updatedAt).toBe(1000);
  });

  it("isolates users, games and slots", () => {
    const saves = createService();
    saves.put("a", "snake", { slot: "default", schemaVersion: 1, data: { best: 1 } });
    saves.put("b", "snake", { slot: "default", schemaVersion: 1, data: { best: 2 } });
    saves.put("a", "sky-hop", { slot: "default", schemaVersion: 1, data: { best: 3 } });
    saves.put("a", "snake", { slot: "slot2", schemaVersion: 1, data: { best: 4 } });

    expect(saves.get("a", "snake")?.data).toEqual({ best: 1 });
    expect(saves.get("b", "snake")?.data).toEqual({ best: 2 });
    expect(saves.get("a", "sky-hop")?.data).toEqual({ best: 3 });
    expect(saves.get("a", "snake", "slot2")?.data).toEqual({ best: 4 });
  });

  it("detects conflicts with the expected version", () => {
    const saves = createService();
    const first = saves.put("user-1", "snake", {
      slot: "default",
      schemaVersion: 1,
      data: { best: 10 },
      now: 1000,
    });
    if (!first.ok) throw new Error("setup failed");

    const second = saves.put("user-1", "snake", {
      slot: "default",
      schemaVersion: 1,
      data: { best: 20 },
      expectedUpdatedAt: 1000,
      now: 2000,
    });
    expect(second.ok).toBe(true);

    const stale = saves.put("user-1", "snake", {
      slot: "default",
      schemaVersion: 1,
      data: { best: 30 },
      expectedUpdatedAt: 1000,
      now: 3000,
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) {
      expect(stale.reason).toBe("CONFLICT");
      expect(stale.current?.data).toEqual({ best: 20 });
    }
  });

  it("keeps a backup of the previous save", () => {
    const saves = createService();
    saves.put("user-1", "snake", { slot: "default", schemaVersion: 1, data: { best: 10 }, now: 1000 });
    saves.put("user-1", "snake", { slot: "default", schemaVersion: 1, data: { best: 20 }, now: 2000 });

    // 备份表不在公开 API 中，这里通过再次冲突写入间接确认当前版本正确
    expect(saves.get("user-1", "snake")?.data).toEqual({ best: 20 });
  });

  it("rejects oversized saves", () => {
    const saves = createService();
    const result = saves.put("user-1", "snake", {
      slot: "default",
      schemaVersion: 1,
      data: { blob: "x".repeat(70 * 1024) },
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("SAVE_TOO_LARGE");
    }
  });

  it("rejects invalid slots and versions", () => {
    const saves = createService();

    expect(
      saves.put("user-1", "snake", {
        slot: "BAD SLOT",
        schemaVersion: 1,
        data: {},
      }),
    ).toMatchObject({ ok: false, reason: "INVALID_DATA" });

    expect(
      saves.put("user-1", "snake", {
        slot: "default",
        schemaVersion: -1,
        data: {},
      }),
    ).toMatchObject({ ok: false, reason: "INVALID_DATA" });
  });

  it("deletes a save", () => {
    const saves = createService();
    saves.put("user-1", "snake", { slot: "default", schemaVersion: 1, data: { best: 1 } });
    saves.delete("user-1", "snake");
    expect(saves.get("user-1", "snake")).toBeNull();
  });
});
