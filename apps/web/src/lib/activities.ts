import { apiEnabled, apiRequest } from "./api";
import { getToken } from "./auth";
import type { ActivityView } from "./progress";

export async function fetchActivities(): Promise<ActivityView[] | null> {
  const token = getToken();
  const result = await apiRequest<{ ok?: boolean; activities?: ActivityView[] }>(
    "/activities",
    { token },
  );

  if (
    result === null ||
    result.status !== 200 ||
    result.body === null ||
    !Array.isArray(result.body.activities)
  ) {
    return null;
  }

  return result.body.activities;
}

export type ClaimActivityResult =
  | { ok: true; reward: number; balance: number }
  | { ok: false; reason: string }
  | null;

export async function claimActivity(
  activityId: string,
): Promise<ClaimActivityResult> {
  const token = getToken();
  if (!token) {
    return null;
  }

  const result = await apiRequest<{
    ok?: boolean;
    reward?: number;
    balance?: number;
    reason?: string;
  }>(`/activities/${encodeURIComponent(activityId)}/claim`, {
    method: "POST",
    token,
  });

  if (result === null || result.body === null) {
    return null;
  }
  if (result.status === 200 && result.body.ok === true) {
    return {
      ok: true,
      reward: result.body.reward ?? 0,
      balance: result.body.balance ?? 0,
    };
  }
  return { ok: false, reason: result.body.reason ?? `http_${result.status}` };
}

export function activitiesEnabled(): boolean {
  return apiEnabled && getToken() !== null;
}
