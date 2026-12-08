import { DEFAULT_INPUT_MAP, type InputMap } from "@arcade/input";

import { apiEnabled, apiRequest } from "./api";
import { getToken } from "./auth";

export type GamepadPreset = "xbox" | "playstation" | "generic";

export interface InputSettings {
  preset: GamepadPreset;
  deadzone: number;
  rumble: number;
  keys: Record<string, string[]>;
}

export const PRESET_LABEL: Record<GamepadPreset, string> = {
  xbox: "Xbox",
  playstation: "PlayStation",
  generic: "通用手柄",
};

const STORAGE_KEY = "arcade.input.settings";
const PRESETS: ReadonlySet<string> = new Set([
  "xbox",
  "playstation",
  "generic",
]);

export const DEFAULT_INPUT_SETTINGS: InputSettings = {
  preset: "xbox",
  deadzone: DEFAULT_INPUT_MAP.deadzone,
  rumble: 0.7,
  keys: Object.fromEntries(
    Object.entries(DEFAULT_INPUT_MAP.actions).map(([action, binding]) => [
      action,
      [...(binding.keys ?? [])],
    ]),
  ),
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function validateInputSettings(value: unknown): InputSettings {
  if (typeof value !== "object" || value === null) {
    return { ...DEFAULT_INPUT_SETTINGS, keys: { ...DEFAULT_INPUT_SETTINGS.keys } };
  }

  const record = value as Record<string, unknown>;
  const preset =
    typeof record.preset === "string" && PRESETS.has(record.preset)
      ? (record.preset as GamepadPreset)
      : DEFAULT_INPUT_SETTINGS.preset;
  const deadzone =
    typeof record.deadzone === "number" && Number.isFinite(record.deadzone)
      ? clamp(record.deadzone, 0, 1)
      : DEFAULT_INPUT_SETTINGS.deadzone;
  const rumble =
    typeof record.rumble === "number" && Number.isFinite(record.rumble)
      ? clamp(record.rumble, 0, 1)
      : DEFAULT_INPUT_SETTINGS.rumble;

  const rawKeys =
    typeof record.keys === "object" && record.keys !== null
      ? (record.keys as Record<string, unknown>)
      : {};

  const keys: Record<string, string[]> = {};
  for (const [action, binding] of Object.entries(DEFAULT_INPUT_MAP.actions)) {
    const candidate = rawKeys[action];
    if (Array.isArray(candidate)) {
      const codes = candidate
        .filter(
          (code): code is string =>
            typeof code === "string" && code.length > 0 && code.length <= 32,
        )
        .slice(0, 3);
      keys[action] = codes.length > 0 ? codes : [...(binding.keys ?? [])];
    } else {
      keys[action] = [...(binding.keys ?? [])];
    }
  }

  return { preset, deadzone, rumble, keys };
}

export function buildInputMap(settings: InputSettings): InputMap {
  return {
    deadzone: settings.deadzone,
    actions: Object.fromEntries(
      Object.entries(DEFAULT_INPUT_MAP.actions).map(([action, binding]) => [
        action,
        { ...binding, keys: settings.keys[action] ?? binding.keys },
      ]),
    ),
  };
}

export function loadLocalInputSettings(): InputSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw !== null) {
      return validateInputSettings(JSON.parse(raw) as unknown);
    }
  } catch {
    // ignore
  }
  return validateInputSettings(DEFAULT_INPUT_SETTINGS);
}

export function saveLocalInputSettings(settings: InputSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export async function fetchInputSettings(): Promise<InputSettings> {
  const token = getToken();
  if (apiEnabled && token !== null) {
    const result = await apiRequest<{ settings?: unknown }>("/settings/input", {
      token,
    });
    if (
      result !== null &&
      result.status === 200 &&
      result.body !== null &&
      result.body.settings !== null &&
      result.body.settings !== undefined
    ) {
      const settings = validateInputSettings(result.body.settings);
      saveLocalInputSettings(settings);
      return settings;
    }
  }
  return loadLocalInputSettings();
}

export async function saveInputSettings(
  settings: InputSettings,
): Promise<{ saved: boolean; synced: boolean }> {
  const normalized = validateInputSettings(settings);
  saveLocalInputSettings(normalized);

  const token = getToken();
  if (!apiEnabled || token === null) {
    return { saved: true, synced: false };
  }

  const result = await apiRequest("/settings/input", {
    method: "PUT",
    token,
    body: normalized,
  });

  return { saved: true, synced: result?.status === 200 };
}
