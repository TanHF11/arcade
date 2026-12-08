import type { DatabaseSync } from "node:sqlite";

import type { ProgressService } from "./progress.js";

export type ItemType = "frame" | "theme" | "cabinet";
export type EquipSlot = ItemType;

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  type: ItemType;
  price: number;
}

export interface ShopItemView extends ShopItem {
  owned: boolean;
  equipped: boolean;
}

export interface ShopState {
  ownedItems: string[];
  equipped: Record<string, string>;
}

export type BuyResult =
  | { ok: true; item: ShopItem; balance: number }
  | { ok: false; reason: "NOT_FOUND" | "ALREADY_OWNED" | "INSUFFICIENT_FUNDS" };

export type EquipResult =
  | { ok: true; equipped: Record<string, string> }
  | { ok: false; reason: "NOT_FOUND" | "NOT_OWNED" | "SLOT_MISMATCH" };

export const SHOP_ITEMS: readonly ShopItem[] = [
  {
    id: "frame-neon",
    name: "霓虹边框",
    description: "青色霓虹头像框",
    type: "frame",
    price: 80,
  },
  {
    id: "frame-gold",
    name: "黄金边框",
    description: "金色头像框，闪闪发光",
    type: "frame",
    price: 150,
  },
  {
    id: "frame-pixel",
    name: "像素边框",
    description: "复古像素风头像框",
    type: "frame",
    price: 100,
  },
  {
    id: "theme-midnight",
    name: "深空主题",
    description: "深蓝紫渐变页面主题",
    type: "theme",
    price: 120,
  },
  {
    id: "cabinet-neon",
    name: "霓虹机台",
    description: "青色霓虹灯带，街机厅最亮的一台",
    type: "cabinet",
    price: 160,
  },
  {
    id: "cabinet-wood",
    name: "木质机台",
    description: "复古木质边框与暖色灯牌",
    type: "cabinet",
    price: 120,
  },
  {
    id: "cabinet-void",
    name: "深空机台",
    description: "暗紫玻璃与星尘面板",
    type: "cabinet",
    price: 200,
  },
];

export class ShopService {
  private readonly db: DatabaseSync;
  private readonly progress: ProgressService;

  constructor(db: DatabaseSync, progress: ProgressService) {
    this.db = db;
    this.progress = progress;
    this.ensureItems();
  }

  list(userId: string): ShopItemView[] {
    const owned = new Set(
      (
        this.db
          .prepare("SELECT item_id FROM user_items WHERE user_id = ?")
          .all(userId) as unknown as Array<{ item_id: string }>
      ).map((row) => row.item_id),
    );
    const equipped = this.getEquipped(userId);
    const equippedItems = new Set(Object.values(equipped));

    return SHOP_ITEMS.map((item) => ({
      ...item,
      owned: owned.has(item.id),
      equipped: equippedItems.has(item.id),
    }));
  }

  getState(userId: string): ShopState {
    const owned = (
      this.db
        .prepare("SELECT item_id FROM user_items WHERE user_id = ?")
        .all(userId) as unknown as Array<{ item_id: string }>
    ).map((row) => row.item_id);

    return { ownedItems: owned, equipped: this.getEquipped(userId) };
  }

  buy(
    userId: string,
    itemId: string,
    now = Date.now(),
  ): BuyResult {
    const item = SHOP_ITEMS.find((candidate) => candidate.id === itemId);
    if (item === undefined) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    const owned = this.db
      .prepare("SELECT 1 AS present FROM user_items WHERE user_id = ? AND item_id = ?")
      .get(userId, itemId) as unknown as { present: number } | undefined;
    if (owned !== undefined) {
      return { ok: false, reason: "ALREADY_OWNED" };
    }

    const spent = this.progress.spend(userId, item.price, "shop", item.id, now);
    if (!spent.ok) {
      return { ok: false, reason: "INSUFFICIENT_FUNDS" };
    }

    this.db
      .prepare(
        "INSERT INTO user_items (user_id, item_id, purchased_at) VALUES (?, ?, ?)",
      )
      .run(userId, item.id, now);

    return { ok: true, item, balance: spent.balance };
  }

  equip(userId: string, slot: string, itemId: string | null, now = Date.now()): EquipResult {
    if (slot !== "frame" && slot !== "theme" && slot !== "cabinet") {
      return { ok: false, reason: "SLOT_MISMATCH" };
    }

    if (itemId === null) {
      this.db
        .prepare("DELETE FROM equipped WHERE user_id = ? AND slot = ?")
        .run(userId, slot);
      return { ok: true, equipped: this.getEquipped(userId) };
    }

    const item = SHOP_ITEMS.find((candidate) => candidate.id === itemId);
    if (item === undefined) {
      return { ok: false, reason: "NOT_FOUND" };
    }
    if (item.type !== slot) {
      return { ok: false, reason: "SLOT_MISMATCH" };
    }

    const owned = this.db
      .prepare("SELECT 1 AS present FROM user_items WHERE user_id = ? AND item_id = ?")
      .get(userId, itemId) as unknown as { present: number } | undefined;
    if (owned === undefined) {
      return { ok: false, reason: "NOT_OWNED" };
    }

    this.db
      .prepare(
        "INSERT INTO equipped (user_id, slot, item_id, equipped_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, slot) DO UPDATE SET item_id = excluded.item_id, equipped_at = excluded.equipped_at",
      )
      .run(userId, slot, itemId, now);

    return { ok: true, equipped: this.getEquipped(userId) };
  }

  private getEquipped(userId: string): Record<string, string> {
    const rows = this.db
      .prepare("SELECT slot, item_id FROM equipped WHERE user_id = ?")
      .all(userId) as unknown as Array<{ slot: string; item_id: string }>;

    const equipped: Record<string, string> = {};
    for (const row of rows) {
      equipped[row.slot] = row.item_id;
    }
    return equipped;
  }

  private ensureItems(): void {
    const insert = this.db.prepare(
      "INSERT OR IGNORE INTO items (id, name, description, type, price) VALUES (?, ?, ?, ?, ?)",
    );
    for (const item of SHOP_ITEMS) {
      insert.run(item.id, item.name, item.description, item.type, item.price);
    }
  }
}
