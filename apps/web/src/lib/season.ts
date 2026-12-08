import { apiRequest } from "./api";
import { getToken } from "./auth";

export type SeasonReward =
  | { type: "coins"; amount: number }
  | { type: "item"; itemId: string };

export interface SeasonTier {
  id: string;
  level: number;
  xp: number;
  name: string;
  reward: SeasonReward;
  unlocked: boolean;
  claimed: boolean;
  claimable: boolean;
  rewardLabel: string;
}

export interface SeasonData {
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
  tiers: SeasonTier[];
}

export type SeasonClaimResult =
  | { ok: true; reward: SeasonReward; balance: number }
  | { ok: false; reason: string }
  | null;

export async function fetchSeason(): Promise<SeasonData | null> {
  const token = getToken();
  if (!token) {
    return null;
  }

  const result = await apiRequest<{ ok?: boolean; season?: SeasonData }>(
    "/season",
    { token },
  );

  if (
    result === null ||
    result.status !== 200 ||
    result.body === null ||
    result.body.season === undefined ||
    !Array.isArray(result.body.season.tiers)
  ) {
    return null;
  }

  return result.body.season;
}

export async function claimSeasonTier(
  tierId: string,
): Promise<SeasonClaimResult> {
  const token = getToken();
  if (!token) {
    return null;
  }

  const result = await apiRequest<{
    ok?: boolean;
    reward?: SeasonReward;
    balance?: number;
    reason?: string;
  }>(`/season/claim/${encodeURIComponent(tierId)}`, {
    method: "POST",
    token,
  });

  if (result === null || result.body === null) {
    return null;
  }
  if (
    result.status === 200 &&
    result.body.ok === true &&
    result.body.reward !== undefined
  ) {
    return {
      ok: true,
      reward: result.body.reward,
      balance: result.body.balance ?? 0,
    };
  }
  return { ok: false, reason: result.body.reason ?? `http_${result.status}` };
}
