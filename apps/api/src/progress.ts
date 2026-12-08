import type { DatabaseSync } from "node:sqlite";

import { dailyCoinsForDate, isDoubleCoinDay } from "@arcade/shared";

import { utcDateString } from "./service.js";

export interface AchievementDefinition {
  code: string;
  name: string;
  description: string;
  reward: number;
}

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  {
    code: "first_run",
    name: "初次登场",
    description: "完成第一局游戏",
    reward: 20,
  },
  {
    code: "score_100",
    name: "小试牛刀",
    description: "单局得分达到 100",
    reward: 20,
  },
  {
    code: "score_500",
    name: "街机高手",
    description: "单局得分达到 500",
    reward: 50,
  },
  {
    code: "daily_run",
    name: "每日挑战者",
    description: "完成一次每日挑战",
    reward: 30,
  },
  {
    code: "three_runs",
    name: "渐入佳境",
    description: "累计完成 3 局",
    reward: 30,
  },
  {
    code: "gamepad_run",
    name: "手柄玩家",
    description: "使用手柄完成一局",
    reward: 30,
  },
];

export interface AchievementView extends AchievementDefinition {
  unlockedAt: number | null;
}

export interface ProfileView {
  balance: number;
  level: number;
  unlockedCount: number;
  achievements: AchievementView[];
  dailyClaimed: boolean;
  dailyCoins: number;
  doubleCoins: boolean;
  gamepadRuns: number;
}

export interface WalletTransaction {
  id: number;
  delta: number;
  reason: string;
  ref: string | null;
  balanceAfter: number;
  createdAt: number;
}

export type DailyClaimResult =
  | { ok: true; amount: number; balance: number }
  | { ok: false; reason: "ALREADY_CLAIMED" };

interface StatsRow {
  runs: number;
  max_score: number | null;
  daily_runs: number;
  gamepad_runs: number;
}

interface UnlockRow {
  code: string;
  unlocked_at: number;
}

/**
 * 成就与街机币：分数入库后结算成就、发放币；每日登录可领一次。
 * 所有币变动写入 wallet_txns，可审计。
 */
export class ProgressService {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
    this.ensureAchievements();
  }

  getBalance(userId: string): number {
    const row = this.db
      .prepare("SELECT balance FROM wallets WHERE user_id = ?")
      .get(userId) as unknown as { balance: number } | undefined;
    return row?.balance ?? 0;
  }

  grant(
    userId: string,
    amount: number,
    reason: string,
    ref: string | null,
    now = Date.now(),
  ): number {
    if (!Number.isInteger(amount) || amount <= 0) {
      return this.getBalance(userId);
    }

    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.ensureWallet(userId, now);
      this.db
        .prepare(
          "UPDATE wallets SET balance = balance + ?, updated_at = ? WHERE user_id = ?",
        )
        .run(amount, now, userId);

      const balance = this.getBalance(userId);
      this.db
        .prepare(
          "INSERT INTO wallet_txns (user_id, delta, reason, ref, balance_after, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .run(userId, amount, reason, ref, balance, now);

      this.db.exec("COMMIT");
      return balance;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  spend(
    userId: string,
    amount: number,
    reason: string,
    ref: string | null,
    now = Date.now(),
  ): { ok: true; balance: number } | { ok: false; reason: "INSUFFICIENT_FUNDS" } {
    if (!Number.isInteger(amount) || amount <= 0) {
      return { ok: false, reason: "INSUFFICIENT_FUNDS" };
    }

    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.ensureWallet(userId, now);
      const balance = this.getBalance(userId);
      if (balance < amount) {
        this.db.exec("ROLLBACK");
        return { ok: false, reason: "INSUFFICIENT_FUNDS" };
      }

      this.db
        .prepare(
          "UPDATE wallets SET balance = balance - ?, updated_at = ? WHERE user_id = ?",
        )
        .run(amount, now, userId);

      const next = this.getBalance(userId);
      this.db
        .prepare(
          "INSERT INTO wallet_txns (user_id, delta, reason, ref, balance_after, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .run(userId, -amount, reason, ref, next, now);

      this.db.exec("COMMIT");
      return { ok: true, balance: next };
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  claimDaily(userId: string, now = Date.now()): DailyClaimResult {
    const date = utcDateString(now);
    const ref = `daily:${date}`;
    if (this.hasTransaction(userId, "daily", ref)) {
      return { ok: false, reason: "ALREADY_CLAIMED" };
    }

    const amount = dailyCoinsForDate(date);
    const balance = this.grant(userId, amount, "daily", ref, now);
    return { ok: true, amount, balance };
  }

  recordResult(input: {
    userId: string;
    now?: number;
  }): { unlocked: AchievementDefinition[]; balance: number } {
    const now = input.now ?? Date.now();
    const stats = this.stats(input.userId);

    const conditions: Record<string, boolean> = {
      first_run: stats.runs >= 1,
      score_100: (stats.max_score ?? 0) >= 100,
      score_500: (stats.max_score ?? 0) >= 500,
      daily_run: stats.daily_runs >= 1,
      three_runs: stats.runs >= 3,
      gamepad_run: stats.gamepad_runs >= 1,
    };

    const unlocked: AchievementDefinition[] = [];

    for (const achievement of ACHIEVEMENTS) {
      if (conditions[achievement.code] !== true) {
        continue;
      }

      const exists = this.db
        .prepare(
          "SELECT 1 AS present FROM user_achievements WHERE user_id = ? AND code = ?",
        )
        .get(input.userId, achievement.code) as unknown as
        | { present: number }
        | undefined;

      if (exists !== undefined) {
        continue;
      }

      this.db
        .prepare(
          "INSERT INTO user_achievements (user_id, code, unlocked_at) VALUES (?, ?, ?)",
        )
        .run(input.userId, achievement.code, now);
      this.grant(
        input.userId,
        achievement.reward,
        "achievement",
        achievement.code,
        now,
      );
      unlocked.push(achievement);
    }

    return { unlocked, balance: this.getBalance(input.userId) };
  }

  getProfile(userId: string, now = Date.now()): ProfileView {
    const rows = this.db
      .prepare(
        "SELECT code, unlocked_at FROM user_achievements WHERE user_id = ?",
      )
      .all(userId) as unknown as UnlockRow[];
    const unlocked = new Map(rows.map((row) => [row.code, row.unlocked_at]));

    const achievements = ACHIEVEMENTS.map((achievement) => ({
      ...achievement,
      unlockedAt: unlocked.get(achievement.code) ?? null,
    }));

    return {
      balance: this.getBalance(userId),
      level: 1 + Math.floor(unlocked.size / 2),
      unlockedCount: unlocked.size,
      achievements,
      dailyClaimed: this.hasTransaction(
        userId,
        "daily",
        `daily:${utcDateString(now)}`,
      ),
      dailyCoins: dailyCoinsForDate(utcDateString(now)),
      doubleCoins: isDoubleCoinDay(utcDateString(now)),
      gamepadRuns: this.stats(userId).gamepad_runs,
    };
  }

  listTransactions(userId: string, limit = 20): WalletTransaction[] {
    const capped = Math.min(Math.max(Math.trunc(limit), 1), 100);
    const rows = this.db
      .prepare(
        "SELECT id, delta, reason, ref, balance_after, created_at FROM wallet_txns WHERE user_id = ? ORDER BY id DESC LIMIT ?",
      )
      .all(userId, capped) as unknown as Array<{
      id: number;
      delta: number;
      reason: string;
      ref: string | null;
      balance_after: number;
      created_at: number;
    }>;

    return rows.map((row) => ({
      id: row.id,
      delta: row.delta,
      reason: row.reason,
      ref: row.ref,
      balanceAfter: row.balance_after,
      createdAt: row.created_at,
    }));
  }

  private stats(userId: string): StatsRow {
    const row = this.db
      .prepare(
        "SELECT COUNT(*) AS runs, MAX(s.score) AS max_score, SUM(CASE WHEN r.mode = 'daily' THEN 1 ELSE 0 END) AS daily_runs, SUM(CASE WHEN s.input_mode = 'gamepad' THEN 1 ELSE 0 END) AS gamepad_runs FROM scores s JOIN runs r ON r.id = s.run_id WHERE r.user_id = ?",
      )
      .get(userId) as unknown as StatsRow | undefined;

    return {
      runs: row?.runs ?? 0,
      max_score: row?.max_score ?? null,
      daily_runs: row?.daily_runs ?? 0,
      gamepad_runs: row?.gamepad_runs ?? 0,
    };
  }

  private ensureWallet(userId: string, now: number): void {
    this.db
      .prepare(
        "INSERT OR IGNORE INTO wallets (user_id, balance, updated_at) VALUES (?, 0, ?)",
      )
      .run(userId, now);
  }

  private hasTransaction(userId: string, reason: string, ref: string): boolean {
    const row = this.db
      .prepare(
        "SELECT 1 AS present FROM wallet_txns WHERE user_id = ? AND reason = ? AND ref = ? LIMIT 1",
      )
      .get(userId, reason, ref) as unknown as { present: number } | undefined;
    return row !== undefined;
  }

  private ensureAchievements(): void {
    const insert = this.db.prepare(
      "INSERT OR IGNORE INTO achievements (code, name, description, reward_coins) VALUES (?, ?, ?, ?)",
    );
    for (const achievement of ACHIEVEMENTS) {
      insert.run(
        achievement.code,
        achievement.name,
        achievement.description,
        achievement.reward,
      );
    }
  }
}
