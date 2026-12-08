import { apiRequest } from "./api";
import { getToken } from "./auth";

export interface ChallengeView {
  id: string;
  gameId: string;
  creatorId: string;
  creatorName: string;
  title: string;
  description: string;
  seed: number;
  targetScore: number;
  plays: number;
  likes: number;
  liked: boolean;
  createdAt: number;
}

export async function fetchChallenges(): Promise<ChallengeView[] | null> {
  const result = await apiRequest<{
    ok?: boolean;
    challenges?: ChallengeView[];
  }>("/challenges", { token: getToken() });
  if (
    result === null ||
    result.status !== 200 ||
    result.body === null ||
    !Array.isArray(result.body.challenges)
  ) {
    return null;
  }
  return result.body.challenges;
}

export type CreateChallengeResult =
  | { ok: true; challenge: ChallengeView }
  | { ok: false; reason: string }
  | null;

export async function createChallenge(input: {
  gameId: string;
  title: string;
  description: string;
  seed?: number;
  targetScore?: number;
}): Promise<CreateChallengeResult> {
  const token = getToken();
  if (!token) {
    return null;
  }
  const result = await apiRequest<{
    ok?: boolean;
    challenge?: ChallengeView;
    reason?: string;
  }>("/challenges", { method: "POST", token, body: input });
  if (result === null || result.body === null) {
    return null;
  }
  if (result.status === 201 && result.body.challenge !== undefined) {
    return { ok: true, challenge: result.body.challenge };
  }
  return { ok: false, reason: result.body.reason ?? `http_${result.status}` };
}

export async function playChallenge(id: string): Promise<ChallengeView | null> {
  const result = await apiRequest<{ ok?: boolean; challenge?: ChallengeView }>(
    `/challenges/${encodeURIComponent(id)}/play`,
    { method: "POST" },
  );
  if (result === null || result.status !== 200 || result.body === null) {
    return null;
  }
  return result.body.challenge ?? null;
}

export async function likeChallenge(
  id: string,
): Promise<{ liked: boolean; likes: number } | null> {
  const token = getToken();
  if (!token) {
    return null;
  }
  const result = await apiRequest<{
    ok?: boolean;
    liked?: boolean;
    likes?: number;
  }>(`/challenges/${encodeURIComponent(id)}/like`, { method: "POST", token });
  if (
    result === null ||
    result.status !== 200 ||
    result.body === null ||
    typeof result.body.liked !== "boolean"
  ) {
    return null;
  }
  return { liked: result.body.liked, likes: result.body.likes ?? 0 };
}
