import { apiEnabled, apiRequest } from "./api";
import { getToken } from "./auth";

export type ItemType = "frame" | "theme" | "cabinet";

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  type: ItemType;
  price: number;
  owned: boolean;
  equipped: boolean;
}

export interface ShopData {
  balance: number;
  items: ShopItem[];
}

export async function fetchShop(): Promise<ShopData | null> {
  const token = getToken();
  if (!token) {
    return null;
  }

  const result = await apiRequest<{
    ok?: boolean;
    balance?: number;
    items?: ShopItem[];
  }>("/shop", { token });

  if (
    result === null ||
    result.status !== 200 ||
    result.body === null ||
    typeof result.body.balance !== "number" ||
    !Array.isArray(result.body.items)
  ) {
    return null;
  }

  return { balance: result.body.balance, items: result.body.items };
}

export type BuyResult =
  | { ok: true; balance: number }
  | { ok: false; reason: string }
  | null;

export async function buyItem(itemId: string): Promise<BuyResult> {
  const token = getToken();
  if (!token) {
    return null;
  }

  const result = await apiRequest<{
    ok?: boolean;
    balance?: number;
    reason?: string;
  }>(`/shop/${encodeURIComponent(itemId)}/buy`, { method: "POST", token });

  if (result === null || result.body === null) {
    return null;
  }
  if (result.status === 200 && result.body.ok === true) {
    return { ok: true, balance: result.body.balance ?? 0 };
  }
  return { ok: false, reason: result.body.reason ?? `http_${result.status}` };
}

export type EquipResult =
  | { ok: true; equipped: Record<string, string> }
  | { ok: false; reason: string }
  | null;

export async function equipItem(
  slot: ItemType,
  itemId: string | null,
): Promise<EquipResult> {
  const token = getToken();
  if (!token) {
    return null;
  }

  const result = await apiRequest<{
    ok?: boolean;
    equipped?: Record<string, string>;
    reason?: string;
  }>("/profile/equip", {
    method: "POST",
    token,
    body: { slot, itemId },
  });

  if (result === null || result.body === null) {
    return null;
  }
  if (result.status === 200 && result.body.ok === true) {
    return { ok: true, equipped: result.body.equipped ?? {} };
  }
  return { ok: false, reason: result.body.reason ?? `http_${result.status}` };
}

export function shopEnabled(): boolean {
  return apiEnabled && getToken() !== null;
}
