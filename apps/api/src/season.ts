import type { DatabaseSync } from "node:sqlite";

import type { ProgressService } from "./progress.js";
import { SHOP_ITEMS } from "./shop.js";

export type SeasonReward =
  | { type: "coins"; amount: number }
  | { type: "item"; itemId: string };

export interface SeasonTier {
  id: string;
  level: number;
  xp: number;
  name: string;
  reward: SeasonReward;
}

export interface SeasonTierView extends SeasonTier {
  unlocked: boolean;
  claimed: boolean;
  claimable: boolean;
  rewardLabel: string;
}

export interface SeasonView {
  id: string;
  name: string;
  startsAt: number;
  endsAt: number;
  active: boolean;
  xp: number;
  level: number;
  nextXp: number | null;
  runs: number;
  dailyRuns: number;
  distinctGames: number;
  tiers: SeasonTierView[];
}

export type ClaimSeasonResult =
  | { ok: true; reward: SeasonReward; balance: number }
  | {
      ok: false;
      reason: "NOT_FOUND" | "NOT_ACTIVE" | "LOCKED" | "ALREADY_CLAIMED";
    };

export const SEASON = {
  id: "s1",
  name: "霓虹季",
  startsAt: Date.UTC(2026, 11, 1),
  endsAt: Date.UTC(2027, 2, 1),
  tiers: [
    { id: "t1", level: 1, xp: 0, name: "入场券", reward: { type: "coins", amount: 30 } },
    { id: "t2", level: 2, xp: 100, name: "霓虹头像", reward: { type: "item", itemId: "frame-neon" } },
    { id: "t3", level: 3, xp: 250, name: "街机零钱", reward: { type: "coins", amount: 60 } },
    { id: "t4", level: 4, xp: 450, name: "深空主题", reward: { type: "item", itemId: "theme-midnight" } },
    { id: "t5", level: 5, xp: 700, name: "霓虹机台", reward: { type: "item", itemId: "cabinet-neon" } },
    { id: "t6", level: 6, xp: 1000, name: "季末奖励", reward: { type: "coins", amount: 120 } },
  ] as readonly SeasonTier[],
} as const;

interface SeasonStatsRow {
  runs: number;
  daily_runs: number;
  distinct_games: number;
  max_score: number | null;
}

const ITEM_NAMES = new Map(SHOP_ITEMS.map((item) => [item.id, item.name]));

/** 赛季通行证：按赛季窗口内的对局计算经验，领取外观/街机币。 */
export class SeasonService {
  private readonly db: DatabaseSync;
  private readonly progress: ProgressService;

  constructor(db: DatabaseSync, progress: ProgressService) {
    this.db = db;
    this.progress = progress;
  }

  get(userId: string, now = Date.now()): SeasonView {
    const stats = this.stats(userId, now);
    const xp = xpFor(stats);
    const level = SEASON.tiers.filter((tier) => xp >= tier.xp).length;
    const claimed = new Set(
      (
        this.db
          .prepare(
            "SELECT tier_id FROM season_claims WHERE user_id = ? AND season_id = ?",
          )
          .all(userId, SEASON.id) as unknown as Array<{ tier_id: string }>
      ).map((row) => row.tier_id),
    );
    const active = now >= SEASON.startsAt && now < SEASON.endsAt;
    const nextXp =
      SEASON.tiers.find((tier) => tier.xp > xp)?.xp ?? null;

    return {
      id: SEASON.id,
      name: SEASON.name,
      startsAt: SEASON.startsAt,
      endsAt: SEASON.endsAt,
      active,
      xp,
      level,
      nextXp,
      runs: stats.runs,
      dailyRuns: stats.daily_runs,
      distinctGames: stats.distinct_games,
      tiers: SEASON.tiers.map((tier) => {
        const unlocked = xp >= tier.xp;
        const isClaimed = claimed.has(tier.id);
        return {
          ...tier,
          unlocked,
          claimed: isClaimed,
          claimable: active && unlocked && !isClaimed,
          rewardLabel: rewardLabel(tier.reward),
        };
      }),
    };
  }

  claim(userId: string, tierId: string, now = Date.now()): ClaimSeasonResult {
    if (now < SEASON.startsAt || now >= SEASON.endsAt) {
      return { ok: false, reason: "NOT_ACTIVE" };
    }

    const tier = SEASON.tiers.find((candidate) => candidate.id === tierId);
    if (tier === undefined) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    const xp = xpFor(this.stats(userId, now));
    if (xp < tier.xp) {
      return { ok: false, reason: "LOCKED" };
    }

    const claimed = this.db
      .prepare(
        "SELECT 1 AS present FROM season_claims WHERE user_id = ? AND season_id = ? AND tier_id = ?",
      )
      .get(userId, SEASON.id, tierId) as unknown as { present: number } | undefined;
    if (claimed !== undefined) {
      return { ok: false, reason: "ALREADY_CLAIMED" };
    }

    this.db
      .prepare(
        "INSERT INTO season_claims (user_id, season_id, tier_id, claimed_at) VALUES (?, ?, ?, ?)",
      )
      .run(userId, SEASON.id, tierId, now);

    if (tier.reward.type === "coins") {
      const balance = this.progress.grant(
        userId,
        tier.reward.amount,
        "season",
        `${SEASON.id}:${tierId}`,
        now,
      );
      return { ok: true, reward: tier.reward, balance };
    }

    this.db
      .prepare(
        "INSERT OR IGNORE INTO user_items (user_id, item_id, purchased_at) VALUES (?, ?, ?)",
      )
      .run(userId, tier.reward.itemId, now);

    return {
      ok: true,
      reward: tier.reward,
      balance: this.progress.getBalance(userId),
    };
  }

  private stats(userId: string, now: number): SeasonStatsRow {
    if (now < SEASON.startsAt) {
      return { runs: 0, daily_runs: 0, distinct_games: 0, max_score: null };
    }
    const end = Math.min(now, SEASON.endsAt);
    const row = this.db
      .prepare(
        "SELECT COUNT(*) AS runs, SUM(CASE WHEN r.mode = 'daily' THEN 1 ELSE 0 END) AS daily_runs, COUNT(DISTINCT s.game_id) AS distinct_games, MAX(s.score) AS max_score FROM scores s JOIN runs r ON r.id = s.run_id WHERE r.user_id = ? AND s.created_at >= ? AND s.created_at < ?",
      )
      .get(userId, SEASON.startsAt, end) as unknown as SeasonStatsRow | undefined;

    return {
      runs: row?.runs ?? 0,
      daily_runs: row?.daily_runs ?? 0,
      distinct_games: row?.distinct_games ?? 0,
      max_score: row?.max_score ?? null,
    };
  }
}

export function xpFor(stats: SeasonStatsRow): number {
  return (
    stats.runs * 20 +
    (stats.daily_runs ?? 0) * 30 +
    stats.distinct_games * 15 +
    Math.floor((stats.max_score ?? 0) / 50)
  );
}

function rewardLabel(reward: SeasonReward): string {
  if (reward.type === "coins") {
    return `${reward.amount} 街机币`;
  }
  return ITEM_NAMES.get(reward.itemId) ?? reward.itemId;
}
