import { randomInt, randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

export const INPUT_MODES = ["keyboard", "mouse", "touch", "gamepad"] as const;
export type InputMode = (typeof INPUT_MODES)[number];

const INPUT_MODE_SET: ReadonlySet<string> = new Set(INPUT_MODES);

export function isInputMode(value: unknown): value is InputMode {
  return typeof value === "string" && INPUT_MODE_SET.has(value);
}

export interface RunTicket {
  runId: string;
  runToken: string;
  seed: number;
}

export interface CreateRunInput {
  gameId: string;
  mode?: "normal" | "daily" | "custom";
  /** custom 模式下由客户端/创作者指定。 */
  seed?: number;
  userId?: string | null;
  now?: number;
}

export interface SubmitScoreInput {
  runId: string;
  runToken: string;
  score: number;
  durationMs: number;
  inputMode: InputMode;
  now?: number;
}

export type SubmitRejectReason =
  | "RUN_NOT_FOUND"
  | "INVALID_TOKEN"
  | "RUN_ALREADY_USED"
  | "RUN_EXPIRED"
  | "INVALID_SCORE"
  | "INVALID_INPUT_MODE"
  | "IMPLAUSIBLE_SCORE";

export type SubmitScoreResult =
  | { ok: true; rank: number; userId?: string }
  | { ok: false; reason: SubmitRejectReason };

export interface LeaderboardEntry {
  rank: number;
  score: number;
  inputMode: InputMode;
  createdAt: number;
}

export interface LeaderboardQuery {
  gameId: string;
  inputMode?: InputMode;
  /** 普通榜、每日挑战榜或创作者种子榜。 */
  mode?: "normal" | "daily" | "custom";
  /** custom 模式的种子。 */
  seed?: number;
  /** 每日挑战的 UTC 日期（YYYY-MM-DD），默认今天。 */
  date?: string;
  limit?: number;
}

/** 每日挑战种子：由 UTC 日期 + gameId 决定，客户端不可自选。 */
export function dailySeed(gameId: string, date: string): number {
  let hash = 2166136261;
  const text = `${date}:${gameId}`;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function utcDateString(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

export interface LeaderboardServiceOptions {
  tokenTtlMs?: number;
  maxScore?: number;
  scorePerSecondLimit?: number;
}

const DEFAULT_TTL_MS = 10 * 60 * 1000;
const DEFAULT_MAX_SCORE = 1_000_000;
const DEFAULT_SCORE_PER_SECOND = 200;
const MAX_DURATION_MS = 24 * 60 * 60 * 1000;
const GAME_ID_PATTERN = /^[a-z0-9-]{1,64}$/;

interface RunRow {
  id: string;
  game_id: string;
  token: string;
  seed: number;
  mode: string;
  created_at: number;
  used_at: number | null;
  user_id: string | null;
}

interface ScoreRow {
  score: number;
  input_mode: InputMode;
  created_at: number;
}

/**
 * 排行榜服务：发放一次性运行券、校验并记录分数、查询分输入方式榜单。
 * 防作弊为「尽力而为」：令牌一次性、有效期、分数合理性区间。
 */
export class LeaderboardService {
  private readonly db: DatabaseSync;
  private readonly tokenTtlMs: number;
  private readonly maxScore: number;
  private readonly scorePerSecondLimit: number;

  constructor(db: DatabaseSync, options: LeaderboardServiceOptions = {}) {
    this.db = db;
    this.tokenTtlMs = options.tokenTtlMs ?? DEFAULT_TTL_MS;
    this.maxScore = options.maxScore ?? DEFAULT_MAX_SCORE;
    this.scorePerSecondLimit = options.scorePerSecondLimit ?? DEFAULT_SCORE_PER_SECOND;
  }

  createRun(input: CreateRunInput): RunTicket {
    if (!GAME_ID_PATTERN.test(input.gameId)) {
      throw new Error("invalid gameId");
    }

    const now = input.now ?? Date.now();
    const runId = randomUUID();
    const runToken = randomUUID();
    const seed =
      input.mode === "daily"
        ? dailySeed(input.gameId, utcDateString(now))
        : input.mode === "custom"
          ? (input.seed ?? randomInt(0, 0x1_0000_0000))
          : randomInt(0, 0x1_0000_0000);

    this.db
      .prepare(
        "INSERT INTO runs (id, game_id, token, seed, mode, created_at, used_at, user_id) VALUES (?, ?, ?, ?, ?, ?, NULL, ?)",
      )
      .run(
        runId,
        input.gameId,
        runToken,
        seed,
        input.mode ?? "normal",
        now,
        input.userId ?? null,
      );

    return { runId, runToken, seed };
  }

  submitScore(input: SubmitScoreInput): SubmitScoreResult {
    const now = input.now ?? Date.now();

    if (!isInputMode(input.inputMode)) {
      return { ok: false, reason: "INVALID_INPUT_MODE" };
    }
    if (
      !Number.isInteger(input.score) ||
      input.score < 0 ||
      input.score > this.maxScore ||
      !Number.isInteger(input.durationMs) ||
      input.durationMs < 0 ||
      input.durationMs > MAX_DURATION_MS
    ) {
      return { ok: false, reason: "INVALID_SCORE" };
    }

    const run = this.db
      .prepare(
        "SELECT id, game_id, token, seed, mode, created_at, used_at, user_id FROM runs WHERE id = ?",
      )
      .get(input.runId) as RunRow | undefined;

    if (run === undefined) {
      return { ok: false, reason: "RUN_NOT_FOUND" };
    }
    if (run.token !== input.runToken) {
      return { ok: false, reason: "INVALID_TOKEN" };
    }
    if (run.used_at !== null) {
      return { ok: false, reason: "RUN_ALREADY_USED" };
    }
    if (now - run.created_at > this.tokenTtlMs) {
      return { ok: false, reason: "RUN_EXPIRED" };
    }

    const allowedScore =
      1000 + (input.durationMs / 1000) * this.scorePerSecondLimit;
    if (input.score > allowedScore) {
      return { ok: false, reason: "IMPLAUSIBLE_SCORE" };
    }

    const updated = this.db
      .prepare("UPDATE runs SET used_at = ? WHERE id = ? AND used_at IS NULL")
      .run(now, input.runId);

    if (updated.changes !== 1) {
      return { ok: false, reason: "RUN_ALREADY_USED" };
    }

    this.db
      .prepare(
        "INSERT INTO scores (run_id, game_id, input_mode, score, duration_ms, created_at, mode, seed) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(
        input.runId,
        run.game_id,
        input.inputMode,
        input.score,
        input.durationMs,
        now,
        run.mode,
        run.seed,
      );

    const better = this.db
      .prepare(
        "SELECT COUNT(*) AS count FROM scores WHERE game_id = ? AND input_mode = ? AND (score > ? OR (score = ? AND created_at < ?))",
      )
      .get(run.game_id, input.inputMode, input.score, input.score, now) as {
      count: number;
    };

    return run.user_id === null
      ? { ok: true, rank: better.count + 1 }
      : { ok: true, rank: better.count + 1, userId: run.user_id };
  }

  leaderboard(query: LeaderboardQuery): LeaderboardEntry[] {
    const limit = Math.min(Math.max(Math.trunc(query.limit ?? 10), 1), 50);
    const mode = query.mode ?? "normal";

    let rows: unknown[];

    if (mode === "daily") {
      const seed = dailySeed(
        query.gameId,
        query.date ?? utcDateString(Date.now()),
      );
      rows =
        query.inputMode === undefined
          ? this.db
              .prepare(
                "SELECT score, input_mode, created_at FROM scores WHERE game_id = ? AND mode = 'daily' AND seed = ? ORDER BY score DESC, created_at ASC LIMIT ?",
              )
              .all(query.gameId, seed, limit)
          : this.db
              .prepare(
                "SELECT score, input_mode, created_at FROM scores WHERE game_id = ? AND mode = 'daily' AND seed = ? AND input_mode = ? ORDER BY score DESC, created_at ASC LIMIT ?",
              )
              .all(query.gameId, seed, query.inputMode, limit);
    } else if (mode === "custom") {
      const seed = query.seed ?? 0;
      rows =
        query.inputMode === undefined
          ? this.db
              .prepare(
                "SELECT score, input_mode, created_at FROM scores WHERE game_id = ? AND mode = 'custom' AND seed = ? ORDER BY score DESC, created_at ASC LIMIT ?",
              )
              .all(query.gameId, seed, limit)
          : this.db
              .prepare(
                "SELECT score, input_mode, created_at FROM scores WHERE game_id = ? AND mode = 'custom' AND seed = ? AND input_mode = ? ORDER BY score DESC, created_at ASC LIMIT ?",
              )
              .all(query.gameId, seed, query.inputMode, limit);
    } else {
      rows =
        query.inputMode === undefined
          ? this.db
              .prepare(
                "SELECT score, input_mode, created_at FROM scores WHERE game_id = ? AND mode = 'normal' ORDER BY score DESC, created_at ASC LIMIT ?",
              )
              .all(query.gameId, limit)
          : this.db
              .prepare(
                "SELECT score, input_mode, created_at FROM scores WHERE game_id = ? AND mode = 'normal' AND input_mode = ? ORDER BY score DESC, created_at ASC LIMIT ?",
              )
              .all(query.gameId, query.inputMode, limit);
    }

    return rows.map((row, index) => {
      const record = row as unknown as ScoreRow;
      return {
        rank: index + 1,
        score: record.score,
        inputMode: record.input_mode,
        createdAt: record.created_at,
      };
    });
  }
}
