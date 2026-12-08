import { useEffect, useState } from "react";

const STORAGE_KEY = "arcade.display.settings";
export const DISPLAY_EVENT = "arcade:display";

export interface DisplaySettings {
  reducedMotion: boolean;
  highContrast: boolean;
  largeText: boolean;
  tvMode: boolean;
}

export const DEFAULT_DISPLAY_SETTINGS: DisplaySettings = {
  reducedMotion: false,
  highContrast: false,
  largeText: false,
  tvMode: false,
};

function readBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function validateDisplaySettings(value: unknown): DisplaySettings {
  if (typeof value !== "object" || value === null) {
    return { ...DEFAULT_DISPLAY_SETTINGS };
  }
  const record = value as Record<string, unknown>;
  return {
    reducedMotion: readBoolean(
      record.reducedMotion,
      DEFAULT_DISPLAY_SETTINGS.reducedMotion,
    ),
    highContrast: readBoolean(
      record.highContrast,
      DEFAULT_DISPLAY_SETTINGS.highContrast,
    ),
    largeText: readBoolean(record.largeText, DEFAULT_DISPLAY_SETTINGS.largeText),
    tvMode: readBoolean(record.tvMode, DEFAULT_DISPLAY_SETTINGS.tvMode),
  };
}

export function loadDisplaySettings(): DisplaySettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw === null
      ? { ...DEFAULT_DISPLAY_SETTINGS }
      : validateDisplaySettings(JSON.parse(raw) as unknown);
  } catch {
    return { ...DEFAULT_DISPLAY_SETTINGS };
  }
}

export function saveDisplaySettings(settings: DisplaySettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage failures
  }
  window.dispatchEvent(new Event(DISPLAY_EVENT));
}

export function applyDisplaySettings(settings: DisplaySettings): void {
  const root = document.documentElement;
  root.dataset.contrast = settings.highContrast ? "high" : "";
  root.dataset.text = settings.largeText ? "large" : "";
  root.dataset.motion = settings.reducedMotion ? "reduced" : "";
  root.dataset.tv = settings.tvMode ? "true" : "";
}

export function useDisplaySettings(): {
  settings: DisplaySettings;
  update: (patch: Partial<DisplaySettings>) => void;
} {
  const [settings, setSettings] = useState<DisplaySettings>(loadDisplaySettings);

  useEffect(() => {
    const onChange = (): void => setSettings(loadDisplaySettings());
    window.addEventListener(DISPLAY_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(DISPLAY_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  const update = (patch: Partial<DisplaySettings>): void => {
    const next = { ...settings, ...patch };
    saveDisplaySettings(next);
    setSettings(next);
  };

  return { settings, update };
}
