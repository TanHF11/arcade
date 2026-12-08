import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

import type { ProgressService } from "./progress.js";

export type ActivityRule =
  | { type: "none" }
  | { type: "runs"; count: number; distinctGames?: number }
  | { type: "score"; minScore: number };

export interface ActivityView {
  id: string;
  name: string;
  description: string;
  startsAt: number;
  endsAt: number;
  reward: number;
  rule: ActivityRule;
  progress: number;
  target: number;
  active: boolean;
  claimed: boolean;
  claimable: boolean;
}

export interface ActivityInput {
  id?: string;
  name: string;
  description: string;
  startsAt: number;
  endsAt: number;
  rewardCoins: number;
  rule?: ActivityRule;
  now?: number;
}

export type ClaimActivityResult =
  | { ok: true; reward: number; balance: number }
  | {
      ok: false;
      reason: "NOT_FOUND" | "NOT_ACTIVE" | "ALREADY_CLAIMED" | "NOT_COMPLETE";
    };

interface ActivityRow {
  id: string;
  name: string;
  description: string;
  starts_at: number;
  ends_at: number;
  reward_coins: number;
  rule: string | null;
}

const WELCOME_ID = "welcome";
const WELCOME_END = Date.UTC(2100, 0, 1);

export class ActivitiesService {
  private readonly db: DatabaseSync;
  private readonly progress: ProgressService;

  constructor(db: DatabaseSync, progress: ProgressService) {
    this.db = db;
    this.progress = progress;
    this.ensureWelcome();
  }

  listPublic(now = Date.now()): ActivityView[] {
    return this.activeRows(now).map((row) => {
      const rule = parseRule(row.rule);
      return this.toView(row, rule, false, 0, ruleTarget(rule), now);
    });
  }

  listForUser(userId: string, now = Date.now()): ActivityView[] {
    const claimed = new Set(
      (
        this.db
          .prepare("SELECT activity_id FROM user_activities WHERE user_id = ?")
          .all(userId) as unknown as Array<{ activity_id: string }>
      ).map((row) => row.activity_id),
    );

    return this.activeRows(now).map((row) => {
      const rule = parseRule(row.rule);
      const progress = this.progressFor(userId, row, rule, now);
      return this.toView(
        row,
        rule,
        claimed.has(row.id),
        progress,
        ruleTarget(rule),
        now,
      );
    });
  }

  listAll(now = Date.now()): ActivityView[] {
    const rows = this.db
      .prepare(
        "SELECT id, name, description, starts_at, ends_at, reward_coins, rule FROM activities ORDER BY created_at DESC",
      )
      .all() as unknown as ActivityRow[];

    return rows.map((row) => {
      const rule = parseRule(row.rule);
      return this.toView(row, rule, false, 0, ruleTarget(rule), now);
    });
  }

  create(input: ActivityInput): ActivityView {
    const now = input.now ?? Date.now();
    const id = input.id ?? randomUUID();
    const rule = normalizeRule(input.rule ?? { type: "none" });

    this.db
      .prepare(
        "INSERT INTO activities (id, name, description, starts_at, ends_at, reward_coins, rule, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(
        id,
        input.name,
        input.description,
        input.startsAt,
        input.endsAt,
        input.rewardCoins,
        JSON.stringify(rule),
        now,
      );

    const row = this.db
      .prepare(
        "SELECT id, name, description, starts_at, ends_at, reward_coins, rule FROM activities WHERE id = ?",
      )
      .get(id) as unknown as ActivityRow;

    return this.toView(row, rule, false, 0, ruleTarget(rule), now);
  }

  claim(
    userId: string,
    activityId: string,
    now = Date.now(),
  ): ClaimActivityResult {
    const row = this.db
      .prepare(
        "SELECT id, name, description, starts_at, ends_at, reward_coins, rule FROM activities WHERE id = ?",
      )
      .get(activityId) as unknown as ActivityRow | undefined;

    if (row === undefined) {
      return { ok: false, reason: "NOT_FOUND" };
    }
    if (now < row.starts_at || now >= row.ends_at) {
      return { ok: false, reason: "NOT_ACTIVE" };
    }

    const claimed = this.db
      .prepare(
        "SELECT 1 AS present FROM user_activities WHERE user_id = ? AND activity_id = ?",
      )
      .get(userId, activityId) as unknown as { present: number } | undefined;
    if (claimed !== undefined) {
      return { ok: false, reason: "ALREADY_CLAIMED" };
    }

    const rule = parseRule(row.rule);
    const target = ruleTarget(rule);
    if (target > 0 && this.progressFor(userId, row, rule, now) < target) {
      return { ok: false, reason: "NOT_COMPLETE" };
    }

    this.db
      .prepare(
        "INSERT INTO user_activities (user_id, activity_id, claimed_at) VALUES (?, ?, ?)",
      )
      .run(userId, activityId, now);

    const balance = this.progress.grant(
      userId,
      row.reward_coins,
      "activity",
      activityId,
      now,
    );

    return { ok: true, reward: row.reward_coins, balance };
  }

  private progressFor(
    userId: string,
    row: ActivityRow,
    rule: ActivityRule,
    _now: number,
  ): number {
    if (rule.type === "none") {
      return 0;
    }

    if (rule.type === "runs") {
      const useDistinct = rule.distinctGames !== undefined;
      const column = useDistinct ? "COUNT(DISTINCT s.game_id)" : "COUNT(*)";
      const result = this.db
        .prepare(
          `SELECT ${column} AS value FROM scores s JOIN runs r ON r.id = s.run_id WHERE r.user_id = ? AND s.created_at >= ? AND s.created_at < ?`,
        )
        .get(userId, row.starts_at, row.ends_at) as unknown as
        | { value: number | null }
        | undefined;
      return result?.value ?? 0;
    }

    const result = this.db
      .prepare(
        "SELECT MAX(s.score) AS value FROM scores s JOIN runs r ON r.id = s.run_id WHERE r.user_id = ? AND s.created_at >= ? AND s.created_at < ?",
      )
      .get(userId, row.starts_at, row.ends_at) as unknown as
      | { value: number | null }
      | undefined;

    return result?.value ?? 0;
  }

  private activeRows(now: number): ActivityRow[] {
    return this.db
      .prepare(
        "SELECT id, name, description, starts_at, ends_at, reward_coins, rule FROM activities WHERE starts_at <= ? AND ends_at > ? ORDER BY ends_at ASC",
      )
      .all(now, now) as unknown as ActivityRow[];
  }

  private toView(
    row: ActivityRow,
    rule: ActivityRule,
    claimed: boolean,
    progress: number,
    target: number,
    now: number,
  ): ActivityView {
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      reward: row.reward_coins,
      rule,
      progress,
      target,
      active: now >= row.starts_at && now < row.ends_at,
      claimed,
      claimable: !claimed && (target === 0 || progress >= target),
    };
  }

  private ensureWelcome(): void {
    this.db
      .prepare(
        "INSERT OR IGNORE INTO activities (id, name, description, starts_at, ends_at, reward_coins, rule, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(
        WELCOME_ID,
        "新手欢迎礼",
        "领取 20 街机币，去商店看看头像框。",
        0,
        WELCOME_END,
        20,
        JSON.stringify({ type: "none" }),
        Date.now(),
      );
  }
}

function normalizeRule(value: unknown): ActivityRule {
  if (typeof value !== "object" || value === null) {
    return { type: "none" };
  }

  const record = value as Record<string, unknown>;

  if (record.type === "runs") {
    const count = record.count;
    if (typeof count !== "number" || !Number.isInteger(count) || count < 1 || count > 1000) {
      return { type: "none" };
    }
    const distinctGames = record.distinctGames;
    if (distinctGames === undefined) {
      return { type: "runs", count };
    }
    if (
      typeof distinctGames !== "number" ||
      !Number.isInteger(distinctGames) ||
      distinctGames < 1 ||
      distinctGames > 50
    ) {
      return { type: "none" };
    }
    return { type: "runs", count, distinctGames };
  }

  if (record.type === "score") {
    const minScore = record.minScore;
    if (
      typeof minScore !== "number" ||
      !Number.isInteger(minScore) ||
      minScore < 0 ||
      minScore > 1_000_000
    ) {
      return { type: "none" };
    }
    return { type: "score", minScore };
  }

  return { type: "none" };
}

function parseRule(raw: string | null): ActivityRule {
  if (raw === null) {
    return { type: "none" };
  }
  try {
    return normalizeRule(JSON.parse(raw) as unknown);
  } catch {
    return { type: "none" };
  }
}

function ruleTarget(rule: ActivityRule): number {
  switch (rule.type) {
    case "runs":
      return rule.distinctGames ?? rule.count;
    case "score":
      return rule.minScore;
    case "none":
      return 0;
  }
}
