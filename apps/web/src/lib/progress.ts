import { apiEnabled, apiRequest } from "./api";
import { getToken } from "./auth";

export interface AchievementView {
  code: string;
  name: string;
  description: string;
  reward: number;
  unlockedAt: number | null;
}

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

export interface ProfileData {
  balance: number;
  level: number;
  unlockedCount: number;
  achievements: AchievementView[];
  dailyClaimed: boolean;
  dailyCoins: number;
  doubleCoins: boolean;
  ownedItems: string[];
  equipped: Record<string, string>;
  activities: ActivityView[];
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
  | { ok: false; reason: string }
  | null;

export const REASON_LABEL: Record<string, string> = {
  daily: "每日登录",
  achievement: "成就奖励",
  shop: "商店购买",
  activity: "活动奖励",
  test: "测试",
};

export async function fetchProfile(): Promise<ProfileData | null> {
  const token = getToken();
  if (!token) {
    return null;
  }

  const result = await apiRequest<Partial<ProfileData> & { ok?: boolean }>(
    "/profile",
    { token },
  );

  if (
    result === null ||
    result.status !== 200 ||
    result.body === null ||
    typeof result.body.balance !== "number" ||
    !Array.isArray(result.body.achievements)
  ) {
    return null;
  }

  return {
    balance: result.body.balance,
    level: result.body.level ?? 1,
    unlockedCount: result.body.unlockedCount ?? 0,
    achievements: result.body.achievements,
    dailyClaimed: result.body.dailyClaimed ?? false,
    dailyCoins: result.body.dailyCoins ?? 10,
    doubleCoins: result.body.doubleCoins ?? false,
    ownedItems: Array.isArray(result.body.ownedItems)
      ? result.body.ownedItems
      : [],
    equipped:
      result.body.equipped !== null && typeof result.body.equipped === "object"
        ? result.body.equipped
        : {},
    activities: Array.isArray(result.body.activities)
      ? result.body.activities
      : [],
    gamepadRuns: result.body.gamepadRuns ?? 0,
  };
}

export async function claimDaily(): Promise<DailyClaimResult> {
  const token = getToken();
  if (!token) {
    return null;
  }

  const result = await apiRequest<{
    ok?: boolean;
    amount?: number;
    balance?: number;
    reason?: string;
  }>("/wallet/daily", { method: "POST", token });

  if (result === null || result.body === null) {
    return null;
  }
  if (result.status === 200 && result.body.ok === true) {
    return {
      ok: true,
      amount: result.body.amount ?? 10,
      balance: result.body.balance ?? 0,
    };
  }
  return { ok: false, reason: result.body.reason ?? `http_${result.status}` };
}

export async function fetchTransactions(
  limit = 20,
): Promise<WalletTransaction[] | null> {
  const token = getToken();
  if (!token) {
    return null;
  }

  const result = await apiRequest<{
    ok?: boolean;
    transactions?: WalletTransaction[];
  }>(`/wallet/transactions?limit=${limit}`, { token });

  if (
    result === null ||
    result.status !== 200 ||
    result.body === null ||
    !Array.isArray(result.body.transactions)
  ) {
    return null;
  }

  return result.body.transactions;
}

export function progressEnabled(): boolean {
  return apiEnabled && getToken() !== null;
}
