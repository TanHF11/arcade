import { useEffect, useState } from "react";

const KEYS = {
  frame: "arcade.cosmetics.frame",
  theme: "arcade.cosmetics.theme",
  cabinet: "arcade.cosmetics.cabinet",
} as const;

export const COSMETICS_EVENT = "arcade:cosmetics";

export type CosmeticSlot = keyof typeof KEYS;

export interface Cosmetics {
  frame: string | null;
  theme: string | null;
  cabinet: string | null;
}

function read(key: string): string | null {
  try {
    const value = localStorage.getItem(key);
    return value !== null && value.length > 0 ? value : null;
  } catch {
    return null;
  }
}

export function loadCosmetics(): Cosmetics {
  return {
    frame: read(KEYS.frame),
    theme: read(KEYS.theme),
    cabinet: read(KEYS.cabinet),
  };
}

export function saveCosmetic(
  slot: CosmeticSlot,
  itemId: string | null,
): void {
  try {
    const key = KEYS[slot];
    if (itemId === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, itemId);
    }
  } catch {
    // ignore storage failures
  }
  window.dispatchEvent(new Event(COSMETICS_EVENT));
}

/** 用服务端已装备的外观覆盖本地，登录后换设备也能恢复。 */
export function applyEquippedCosmetics(
  equipped: Record<string, string>,
): void {
  const current = loadCosmetics();
  let changed = false;

  for (const slot of Object.keys(KEYS) as CosmeticSlot[]) {
    const desired = equipped[slot] ?? null;
    if (current[slot] === desired) {
      continue;
    }
    try {
      const key = KEYS[slot];
      if (desired === null) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, desired);
      }
    } catch {
      // ignore storage failures
    }
    changed = true;
  }

  if (changed) {
    window.dispatchEvent(new Event(COSMETICS_EVENT));
  }
}

export function useCosmetics(): Cosmetics {
  const [cosmetics, setCosmetics] = useState<Cosmetics>(loadCosmetics);

  useEffect(() => {
    const onChange = (): void => setCosmetics(loadCosmetics());
    window.addEventListener(COSMETICS_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(COSMETICS_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  return cosmetics;
}
