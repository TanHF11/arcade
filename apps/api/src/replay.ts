import type { DatabaseSync } from "node:sqlite";

import { dailySeed, utcDateString } from "./service.js";

const ACTION_NAMES: ReadonlySet<string> = new Set([
  "confirm",
  "cancel",
  "pause",
  "up",
  "down",
  "left",
  "right",
  "jump",
  "attack",
  "special",
  "dash",
  "menu",
  "restart",
]);

const MAX_REPLAY_BYTES = 512 * 1024;
const MAX_TICKS = 60 * 60 * 30;
const MAX_LOG_FRAMES = 120_000;

export interface ReplayAction {
  a: string;
  p: "down" | "up";
}

export interface ReplayFrame {
  tick: number;
  actions: ReplayAction[];
}

export interface ReplayRecord {
  version: number;
  seed: number;
  tickRate: number;
  totalTicks: number;
  inputLog: ReplayFrame[];
  result: { score: number; checksum: string };
}

export interface ReplayView {
  replay: ReplayRecord;
  score: number;
  inputMode: string;
  createdAt: number;
  player: string;
}

export type SaveReplayResult =
  | { ok: true }
  | { ok: false; reason: "RUN_NOT_FOUND" | "TOKEN_MISMATCH" | "INVALID_REPLAY" };

/** 回放存储：按 run 保存输入日志，按游戏/模式取榜一。 */
export class ReplayService {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  save(
    runId: string,
    runToken: string,
    replay: unknown,
    now = Date.now(),
  ): SaveReplayResult {
    const run = this.db
      .prepare("SELECT game_id, token, user_id FROM runs WHERE id = ?")
      .get(runId) as unknown as
      | { game_id: string; token: string; user_id: string | null }
      | undefined;
    if (run === undefined) {
      return { ok: false, reason: "RUN_NOT_FOUND" };
    }
    if (run.token !== runToken) {
      return { ok: false, reason: "TOKEN_MISMATCH" };
    }

    const normalized = normalizeReplay(replay);
    if (normalized === null) {
      return { ok: false, reason: "INVALID_REPLAY" };
    }

    this.db
      .prepare(
        "INSERT INTO replays (run_id, game_id, user_id, replay, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(run_id) DO UPDATE SET replay = excluded.replay",
      )
      .run(
        runId,
        run.game_id,
        run.user_id,
        JSON.stringify(normalized),
        now,
      );

    return { ok: true };
  }

  top(
    gameId: string,
    mode: "normal" | "daily",
    date = utcDateString(Date.now()),
  ): ReplayView | null {
    const params: Array<string | number> = [gameId];
    let sql =
      "SELECT s.score, s.input_mode, s.created_at, r.user_id, u.username, rp.replay FROM scores s JOIN runs r ON r.id = s.run_id JOIN replays rp ON rp.run_id = s.run_id LEFT JOIN users u ON u.id = r.user_id WHERE s.game_id = ?";
    if (mode === "daily") {
      sql += " AND s.mode = 'daily' AND s.seed = ?";
      params.push(dailySeed(gameId, date));
    } else {
      sql += " AND s.mode = 'normal'";
    }
    sql += " ORDER BY s.score DESC, s.created_at ASC LIMIT 1";

    const row = this.db.prepare(sql).get(...params) as unknown as
      | {
          score: number;
          input_mode: string;
          created_at: number;
          username: string | null;
          replay: string;
        }
      | undefined;
    if (row === undefined) {
      return null;
    }

    let replay: ReplayRecord;
    try {
      const parsed = normalizeReplay(JSON.parse(row.replay) as unknown);
      if (parsed === null) {
        return null;
      }
      replay = parsed;
    } catch {
      return null;
    }

    return {
      replay,
      score: row.score,
      inputMode: row.input_mode,
      createdAt: row.created_at,
      player: row.username ?? "匿名玩家",
    };
  }
}

function normalizeReplay(value: unknown): ReplayRecord | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const record = value as Record<string, unknown>;
  if (
    typeof record.version !== "number" ||
    typeof record.seed !== "number" ||
    !Number.isFinite(record.seed) ||
    typeof record.tickRate !== "number" ||
    record.tickRate < 1 ||
    record.tickRate > 240 ||
    typeof record.totalTicks !== "number" ||
    !Number.isFinite(record.totalTicks) ||
    record.totalTicks < 0 ||
    record.totalTicks > MAX_TICKS ||
    !Array.isArray(record.inputLog) ||
    record.inputLog.length > MAX_LOG_FRAMES ||
    typeof record.result !== "object" ||
    record.result === null
  ) {
    return null;
  }

  const result = record.result as Record<string, unknown>;
  if (
    typeof result.score !== "number" ||
    !Number.isFinite(result.score) ||
    typeof result.checksum !== "string"
  ) {
    return null;
  }

  const inputLog: ReplayFrame[] = [];
  for (const frame of record.inputLog) {
    if (typeof frame !== "object" || frame === null) {
      return null;
    }
    const entry = frame as Record<string, unknown>;
    if (
      typeof entry.tick !== "number" ||
      !Number.isFinite(entry.tick) ||
      !Array.isArray(entry.actions) ||
      entry.actions.length > 20
    ) {
      return null;
    }
    const actions: ReplayAction[] = [];
    for (const action of entry.actions) {
      if (typeof action !== "object" || action === null) {
        return null;
      }
      const item = action as Record<string, unknown>;
      if (
        typeof item.a !== "string" ||
        !ACTION_NAMES.has(item.a) ||
        (item.p !== "down" && item.p !== "up")
      ) {
        return null;
      }
      actions.push({ a: item.a, p: item.p });
    }
    inputLog.push({ tick: entry.tick, actions });
  }

  const normalized: ReplayRecord = {
    version: record.version,
    seed: record.seed,
    tickRate: record.tickRate,
    totalTicks: record.totalTicks,
    inputLog,
    result: { score: result.score, checksum: result.checksum },
  };

  if (JSON.stringify(normalized).length > MAX_REPLAY_BYTES) {
    return null;
  }
  return normalized;
}
