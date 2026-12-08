import { apiEnabled, apiRequest } from "./api";
import { getToken } from "./auth";

export interface Friend {
  id: string;
  username: string;
  friendsSince: number;
}

export interface FriendScore {
  userId: string;
  username: string;
  score: number;
  isSelf: boolean;
}

export type AddFriendResult =
  | { ok: true; friend: Friend }
  | { ok: false; reason: string }
  | null;

export async function fetchFriends(): Promise<Friend[] | null> {
  const token = getToken();
  if (!token) {
    return null;
  }

  const result = await apiRequest<{ ok?: boolean; friends?: Friend[] }>(
    "/friends",
    { token },
  );

  if (
    result === null ||
    result.status !== 200 ||
    result.body === null ||
    !Array.isArray(result.body.friends)
  ) {
    return null;
  }

  return result.body.friends;
}

export async function addFriend(username: string): Promise<AddFriendResult> {
  const token = getToken();
  if (!token) {
    return null;
  }

  const result = await apiRequest<{
    ok?: boolean;
    friend?: Friend;
    reason?: string;
  }>("/friends", { method: "POST", token, body: { username } });

  if (result === null || result.body === null) {
    return null;
  }
  if (result.status === 200 && result.body.friend !== undefined) {
    return { ok: true, friend: result.body.friend };
  }
  return { ok: false, reason: result.body.reason ?? `http_${result.status}` };
}

export async function removeFriend(friendId: string): Promise<boolean | null> {
  const token = getToken();
  if (!token) {
    return null;
  }

  const result = await apiRequest(`/friends/${encodeURIComponent(friendId)}`, {
    method: "DELETE",
    token,
  });

  return result === null ? null : result.status === 200;
}

export async function fetchFriendLeaderboard(
  gameId: string,
  inputMode?: string,
): Promise<FriendScore[] | null> {
  const token = getToken();
  if (!token) {
    return null;
  }

  const params = new URLSearchParams({ gameId });
  if (inputMode !== undefined) {
    params.set("inputMode", inputMode);
  }

  const result = await apiRequest<{ ok?: boolean; entries?: FriendScore[] }>(
    `/friends/leaderboard?${params.toString()}`,
    { token },
  );

  if (
    result === null ||
    result.status !== 200 ||
    result.body === null ||
    !Array.isArray(result.body.entries)
  ) {
    return null;
  }

  return result.body.entries;
}

export function friendsEnabled(): boolean {
  return apiEnabled && getToken() !== null;
}
