import type { DatabaseSync } from "node:sqlite";

export type GamepadPreset = "xbox" | "playstation" | "generic";

export interface InputSettings {
  preset: GamepadPreset;
  deadzone: number;
  rumble: number;
  keys: Record<string, string[]>;
}

const PRESETS: ReadonlySet<string> = new Set([
  "xbox",
  "playstation",
  "generic",
]);

function normalize(value: unknown): InputSettings | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }

  const record = value as Record<string, unknown>;
  if (typeof record.preset !== "string" || !PRESETS.has(record.preset)) {
    return null;
  }
  if (
    typeof record.deadzone !== "number" ||
    !Number.isFinite(record.deadzone) ||
    record.deadzone < 0 ||
    record.deadzone > 1
  ) {
    return null;
  }
  if (
    typeof record.rumble !== "number" ||
    !Number.isFinite(record.rumble) ||
    record.rumble < 0 ||
    record.rumble > 1
  ) {
    return null;
  }
  if (
    typeof record.keys !== "object" ||
    record.keys === null ||
    Array.isArray(record.keys)
  ) {
    return null;
  }

  const keys: Record<string, string[]> = {};
  let total = 0;

  for (const [action, codes] of Object.entries(record.keys)) {
    if (action.length > 32 || !Array.isArray(codes) || codes.length > 3) {
      return null;
    }
    const normalized: string[] = [];
    for (const code of codes) {
      if (typeof code !== "string" || code.length === 0 || code.length > 32) {
        return null;
      }
      normalized.push(code);
      total += 1;
    }
    keys[action] = normalized;
  }

  if (total > 64) {
    return null;
  }

  return {
    preset: record.preset as GamepadPreset,
    deadzone: record.deadzone,
    rumble: record.rumble,
    keys,
  };
}

interface SettingsRow {
  data: string;
}

/** 输入设置：键位、死区、震动、手柄预设，按账号同步。 */
export class SettingsService {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  getInput(userId: string): InputSettings | null {
    const row = this.db
      .prepare("SELECT data FROM user_settings WHERE user_id = ? AND key = 'input'")
      .get(userId) as unknown as SettingsRow | undefined;

    if (row === undefined) {
      return null;
    }

    try {
      return normalize(JSON.parse(row.data) as unknown);
    } catch {
      return null;
    }
  }

  saveInput(
    userId: string,
    value: unknown,
    now = Date.now(),
  ): InputSettings | null {
    const normalized = normalize(value);
    if (normalized === null) {
      return null;
    }

    const data = JSON.stringify(normalized);
    if (Buffer.byteLength(data, "utf8") > 16 * 1024) {
      return null;
    }

    this.db
      .prepare(
        "INSERT INTO user_settings (user_id, key, data, updated_at) VALUES (?, 'input', ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at",
      )
      .run(userId, data, now);

    return normalized;
  }
}
