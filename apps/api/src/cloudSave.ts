import type { DatabaseSync } from "node:sqlite";

export interface CloudSave {
  slot: string;
  schemaVersion: number;
  data: unknown;
  updatedAt: number;
  deviceId: string | null;
}

export type SaveWriteReason =
  | "INVALID_DATA"
  | "SAVE_TOO_LARGE"
  | "CONFLICT";

export type SaveWriteResult =
  | { ok: true; save: CloudSave }
  | { ok: false; reason: SaveWriteReason; current?: CloudSave | null };

export interface SaveWriteInput {
  slot: string;
  schemaVersion: number;
  data: unknown;
  /** 期望的当前版本；null 表示客户端认为云端还没有存档。 */
  expectedUpdatedAt?: number | null;
  deviceId?: string | null;
  now?: number;
}

interface SaveRow {
  slot: string;
  schema_version: number;
  data: string;
  updated_at: number;
  device_id: string | null;
}

const MAX_SAVE_BYTES = 64 * 1024;
const SLOT_PATTERN = /^[a-z0-9-]{1,32}$/;
const GAME_ID_PATTERN = /^[a-z0-9-]{1,64}$/;
const MAX_BACKUPS = 10;

function toCloudSave(row: SaveRow): CloudSave | null {
  try {
    return {
      slot: row.slot,
      schemaVersion: row.schema_version,
      data: JSON.parse(row.data) as unknown,
      updatedAt: row.updated_at,
      deviceId: row.device_id,
    };
  } catch {
    return null;
  }
}

/**
 * 云存档：按 user + game + slot 存储，写入前保留上一版备份。
 * 冲突检测基于 updatedAt 乐观锁；单槽上限 64KB。
 */
export class CloudSaveService {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  get(userId: string, gameId: string, slot = "default"): CloudSave | null {
    if (!GAME_ID_PATTERN.test(gameId) || !SLOT_PATTERN.test(slot)) {
      return null;
    }

    const row = this.db
      .prepare(
        "SELECT slot, schema_version, data, updated_at, device_id FROM saves WHERE user_id = ? AND game_id = ? AND slot = ?",
      )
      .get(userId, gameId, slot) as unknown as SaveRow | undefined;

    return row === undefined ? null : toCloudSave(row);
  }

  put(userId: string, gameId: string, input: SaveWriteInput): SaveWriteResult {
    if (
      !GAME_ID_PATTERN.test(gameId) ||
      !SLOT_PATTERN.test(input.slot) ||
      !Number.isInteger(input.schemaVersion) ||
      input.schemaVersion < 0
    ) {
      return { ok: false, reason: "INVALID_DATA" };
    }

    let serialized: string;
    try {
      serialized = JSON.stringify(input.data);
    } catch {
      return { ok: false, reason: "INVALID_DATA" };
    }

    if (Buffer.byteLength(serialized, "utf8") > MAX_SAVE_BYTES) {
      return { ok: false, reason: "SAVE_TOO_LARGE" };
    }

    const current = this.get(userId, gameId, input.slot);
    if (input.expectedUpdatedAt !== undefined) {
      const actual = current?.updatedAt ?? null;
      if (input.expectedUpdatedAt !== actual) {
        return { ok: false, reason: "CONFLICT", current };
      }
    }

    const now = input.now ?? Date.now();
    const deviceId = input.deviceId ?? null;

    try {
      if (current !== null) {
        this.db
          .prepare(
            "INSERT INTO save_backups (user_id, game_id, slot, schema_version, data, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
          )
          .run(
            userId,
            gameId,
            input.slot,
            current.schemaVersion,
            JSON.stringify(current.data),
            current.updatedAt,
          );

        this.db
          .prepare(
            "DELETE FROM save_backups WHERE user_id = ? AND game_id = ? AND slot = ? AND id NOT IN (SELECT id FROM save_backups WHERE user_id = ? AND game_id = ? AND slot = ? ORDER BY id DESC LIMIT ?)",
          )
          .run(
            userId,
            gameId,
            input.slot,
            userId,
            gameId,
            input.slot,
            MAX_BACKUPS,
          );
      }

      this.db
        .prepare(
          "INSERT INTO saves (user_id, game_id, slot, schema_version, data, updated_at, device_id) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(user_id, game_id, slot) DO UPDATE SET schema_version = excluded.schema_version, data = excluded.data, updated_at = excluded.updated_at, device_id = excluded.device_id",
        )
        .run(
          userId,
          gameId,
          input.slot,
          input.schemaVersion,
          serialized,
          now,
          deviceId,
        );
    } catch {
      return { ok: false, reason: "INVALID_DATA" };
    }

    return {
      ok: true,
      save: {
        slot: input.slot,
        schemaVersion: input.schemaVersion,
        data: input.data,
        updatedAt: now,
        deviceId,
      },
    };
  }

  delete(userId: string, gameId: string, slot = "default"): void {
    if (!GAME_ID_PATTERN.test(gameId) || !SLOT_PATTERN.test(slot)) {
      return;
    }
    this.db
      .prepare("DELETE FROM saves WHERE user_id = ? AND game_id = ? AND slot = ?")
      .run(userId, gameId, slot);
  }
}
