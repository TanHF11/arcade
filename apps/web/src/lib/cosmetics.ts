import { useEffect, useState } from "react";

const FRAME_KEY = "arcade.cosmetics.frame";
const THEME_KEY = "arcade.cosmetics.theme";
export const COSMETICS_EVENT = "arcade:cosmetics";

export interface Cosmetics {
  frame: string | null;
  theme: string | null;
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
  return { frame: read(FRAME_KEY), theme: read(THEME_KEY) };
}

export function saveCosmetic(slot: "frame" | "theme", itemId: string | null): void {
  try {
    const key = slot === "frame" ? FRAME_KEY : THEME_KEY;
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
