import { describe, expect, it } from "vitest";

import { openDatabase } from "./db.ts";
import { ProgressService } from "./progress.ts";
import { ShopService } from "./shop.ts";

function setup() {
  const db = openDatabase(":memory:");
  const progress = new ProgressService(db);
  return { progress, shop: new ShopService(db, progress) };
}

describe("ShopService", () => {
  it("lists seeded items as not owned", () => {
    const { shop } = setup();
    const items = shop.list("u1");

    expect(items.length).toBeGreaterThanOrEqual(4);
    expect(items.every((item) => item.owned === false)).toBe(true);
    expect(items.some((item) => item.type === "frame")).toBe(true);
  });

  it("buys an item and deducts coins", () => {
    const { progress, shop } = setup();
    progress.grant("u1", 200, "test", null, 1000);

    const result = shop.buy("u1", "frame-neon", 2000);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.balance).toBe(120);
      expect(result.item.id).toBe("frame-neon");
    }

    const items = shop.list("u1");
    expect(items.find((item) => item.id === "frame-neon")?.owned).toBe(true);
  });

  it("rejects duplicate purchases", () => {
    const { progress, shop } = setup();
    progress.grant("u1", 500, "test", null, 1000);
    shop.buy("u1", "frame-neon", 2000);

    expect(shop.buy("u1", "frame-neon", 3000)).toEqual({
      ok: false,
      reason: "ALREADY_OWNED",
    });
  });

  it("rejects purchases without enough coins", () => {
    const { shop } = setup();

    expect(shop.buy("u1", "frame-gold", 1000)).toEqual({
      ok: false,
      reason: "INSUFFICIENT_FUNDS",
    });
  });

  it("equips owned items and rejects mismatched slots", () => {
    const { progress, shop } = setup();
    progress.grant("u1", 500, "test", null, 1000);
    shop.buy("u1", "frame-neon", 2000);
    shop.buy("u1", "theme-midnight", 2100);

    expect(shop.equip("u1", "frame", "frame-neon", 3000)).toEqual({
      ok: true,
      equipped: { frame: "frame-neon" },
    });

    expect(shop.equip("u1", "theme", "frame-neon", 3100)).toEqual({
      ok: false,
      reason: "SLOT_MISMATCH",
    });

    expect(shop.equip("u1", "frame", "theme-midnight", 3200)).toEqual({
      ok: false,
      reason: "SLOT_MISMATCH",
    });
  });

  it("rejects equipping an item that is not owned", () => {
    const { shop } = setup();

    expect(shop.equip("u1", "frame", "frame-gold", 1000)).toEqual({
      ok: false,
      reason: "NOT_OWNED",
    });
  });

  it("supports cabinet skins as a separate slot", () => {
    const { progress, shop } = setup();
    progress.grant("u1", 500, "test", null, 1000);
    shop.buy("u1", "cabinet-wood", 2000);

    expect(shop.list("u1").some((item) => item.type === "cabinet")).toBe(true);
    expect(shop.equip("u1", "cabinet", "cabinet-wood", 3000)).toEqual({
      ok: true,
      equipped: { cabinet: "cabinet-wood" },
    });
    expect(shop.equip("u1", "cabinet", "frame-neon", 3100)).toEqual({
      ok: false,
      reason: "SLOT_MISMATCH",
    });
  });

  it("supports unequipping", () => {
    const { progress, shop } = setup();
    progress.grant("u1", 500, "test", null, 1000);
    shop.buy("u1", "frame-neon", 2000);
    shop.equip("u1", "frame", "frame-neon", 3000);

    expect(shop.equip("u1", "frame", null, 4000)).toEqual({
      ok: true,
      equipped: {},
    });
  });
});
