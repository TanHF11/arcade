export interface StoredSave {
  slot: string;
  schemaVersion: number;
  data: unknown;
  updatedAt: number;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type SaveWriteError =
  | "INVALID_DATA"
  | "SAVE_TOO_LARGE"
  | "STORAGE_WRITE_FAILED";

export type SaveWriteResult =
  | { ok: true; save: StoredSave }
  | { ok: false; error: SaveWriteError };

export interface SaveStoreOptions {
  storage?: StorageLike;
  namespace?: string;
  maxBytes?: number;
}

const DEFAULT_NAMESPACE = "arcade.save";
const DEFAULT_MAX_BYTES = 64 * 1024;

export function createMemoryStorage(): StorageLike {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
    removeItem: (key) => {
      values.delete(key);
    },
  };
}

function getDefaultStorage(): StorageLike {
  try {
    const storage = window.localStorage;
    const probe = "__arcade_probe__";
    storage.setItem(probe, "1");
    storage.removeItem(probe);
    return storage;
  } catch {
    return createMemoryStorage();
  }
}

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

function parseSave(raw: string): StoredSave | null {
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) {
      return null;
    }

    const record = value as Record<string, unknown>;
    if (
      typeof record.slot !== "string" ||
      typeof record.schemaVersion !== "number" ||
      typeof record.updatedAt !== "number" ||
      !("data" in record)
    ) {
      return null;
    }

    return {
      slot: record.slot,
      schemaVersion: record.schemaVersion,
      data: record.data,
      updatedAt: record.updatedAt,
    };
  } catch {
    return null;
  }
}

/**
 * 主站侧本地存档。按 `gameId + slot` 存储，写入前保留上一版备份。
 * 存档是不可信输入，读取时校验结构；大小上限默认 64KB。
 */
export class SaveStore {
  private readonly storage: StorageLike;
  private readonly namespace: string;
  private readonly maxBytes: number;

  constructor(options: SaveStoreOptions = {}) {
    this.storage = options.storage ?? getDefaultStorage();
    this.namespace = options.namespace ?? DEFAULT_NAMESPACE;
    this.maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  }

  load(gameId: string, slot = "default"): StoredSave | null {
    const raw = this.safeGet(this.key(gameId, slot));
    return raw === null ? null : parseSave(raw);
  }

  loadBackup(gameId: string, slot = "default"): StoredSave | null {
    const raw = this.safeGet(this.backupKey(gameId, slot));
    return raw === null ? null : parseSave(raw);
  }

  save(
    gameId: string,
    slot: string,
    schemaVersion: number,
    data: unknown,
  ): SaveWriteResult {
    if (slot.length === 0) {
      return { ok: false, error: "INVALID_DATA" };
    }

    let serialized: string;
    try {
      serialized = JSON.stringify(data);
    } catch {
      return { ok: false, error: "INVALID_DATA" };
    }

    if (byteLength(serialized) > this.maxBytes) {
      return { ok: false, error: "SAVE_TOO_LARGE" };
    }

    const save: StoredSave = {
      slot,
      schemaVersion,
      data,
      updatedAt: Date.now(),
    };

    const key = this.key(gameId, slot);
    try {
      const previous = this.safeGet(key);
      if (previous !== null) {
        this.storage.setItem(this.backupKey(gameId, slot), previous);
      }
      this.storage.setItem(key, JSON.stringify(save));
    } catch {
      return { ok: false, error: "STORAGE_WRITE_FAILED" };
    }

    return { ok: true, save };
  }

  clear(gameId: string, slot = "default"): void {
    try {
      this.storage.removeItem(this.key(gameId, slot));
      this.storage.removeItem(this.backupKey(gameId, slot));
    } catch {
      // 清理失败不应影响游戏流程
    }
  }

  private safeGet(key: string): string | null {
    try {
      return this.storage.getItem(key);
    } catch {
      return null;
    }
  }

  private key(gameId: string, slot: string): string {
    return `${this.namespace}:${gameId}:${slot}`;
  }

  private backupKey(gameId: string, slot: string): string {
    return `${this.key(gameId, slot)}:backup`;
  }
}

export function createSaveStore(options: SaveStoreOptions = {}): SaveStore {
  return new SaveStore(options);
}
