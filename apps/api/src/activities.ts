import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

import type { ProgressService } from "./progress.js";

export interface ActivityView {
  id: string;
  name: string;
  description: string;
  startsAt: number;
  endsAt: number;
  reward: number;
  active: boolean;
  claimed: boolean;
}

export interface ActivityInput {
  id?: string;
  name: string;
  description: string;
  startsAt: number;
  endsAt: number;
  rewardCoins: number;
  now?: number;
}

export type ClaimActivityResult =
  | { ok: true; reward: number; balance: number }
  | { ok: false; reason: "NOT_FOUND" | "NOT_ACTIVE" | "ALREADY_CLAIMED" };

interface ActivityRow {
  id: string;
  name: string;
  description: string;
  starts_at: number;
  ends_at: number;
  reward_coins: number;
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
    return this.activeRows(now).map((row) => this.toView(row, now, false));
  }

  listForUser(userId: string, now = Date.now()): ActivityView[] {
    const claimed = new Set(
      (
        this.db
          .prepare("SELECT activity_id FROM user_activities WHERE user_id = ?")
          .all(userId) as unknown as Array<{ activity_id: string }>
      ).map((row) => row.activity_id),
    );

    return this.activeRows(now).map((row) =>
      this.toView(row, now, claimed.has(row.id)),
    );
  }

  listAll(now = Date.now()): ActivityView[] {
    const rows = this.db
      .prepare(
        "SELECT id, name, description, starts_at, ends_at, reward_coins FROM activities ORDER BY created_at DESC",
      )
      .all() as unknown as ActivityRow[];
    return rows.map((row) => this.toView(row, now, false));
  }

  create(input: ActivityInput): ActivityView {
    const now = input.now ?? Date.now();
    const id = input.id ?? randomUUID();

    this.db
      .prepare(
        "INSERT INTO activities (id, name, description, starts_at, ends_at, reward_coins, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      )
      .run(
        id,
        input.name,
        input.description,
        input.startsAt,
        input.endsAt,
        input.rewardCoins,
        now,
      );

    const row = this.db
      .prepare(
        "SELECT id, name, description, starts_at, ends_at, reward_coins FROM activities WHERE id = ?",
      )
      .get(id) as unknown as ActivityRow;

    return this.toView(row, now, false);
  }

  claim(
    userId: string,
    activityId: string,
    now = Date.now(),
  ): ClaimActivityResult {
    const row = this.db
      .prepare(
        "SELECT id, name, description, starts_at, ends_at, reward_coins FROM activities WHERE id = ?",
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

  private activeRows(now: number): ActivityRow[] {
    return this.db
      .prepare(
        "SELECT id, name, description, starts_at, ends_at, reward_coins FROM activities WHERE starts_at <= ? AND ends_at > ? ORDER BY ends_at ASC",
      )
      .all(now, now) as unknown as ActivityRow[];
  }

  private toView(row: ActivityRow, now: number, claimed: boolean): ActivityView {
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      reward: row.reward_coins,
      active: now >= row.starts_at && now < row.ends_at,
      claimed,
    };
  }

  private ensureWelcome(): void {
    this.db
      .prepare(
        "INSERT OR IGNORE INTO activities (id, name, description, starts_at, ends_at, reward_coins, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      )
      .run(
        WELCOME_ID,
        "新手欢迎礼",
        "领取 20 街机币，去商店看看头像框。",
        0,
        WELCOME_END,
        20,
        Date.now(),
      );
  }
}
