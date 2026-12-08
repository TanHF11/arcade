import { apiRequest } from "./api";
import { getToken } from "./auth";

export interface GuildMember {
  id: string;
  username: string;
  role: "owner" | "member";
  joinedAt: number;
}

export interface GuildData {
  id: string;
  name: string;
  owner: string;
  createdAt: number;
  weeklyScore: number;
  members: GuildMember[];
}

export interface GuildLeaderboardEntry {
  id: string;
  name: string;
  owner: string;
  members: number;
  weeklyScore: number;
}

export type GuildActionResult =
  | { ok: true; guild: GuildData }
  | { ok: false; reason: string }
  | null;

export async function fetchGuild(): Promise<GuildData | null> {
  const token = getToken();
  if (!token) {
    return null;
  }
  const result = await apiRequest<{ ok?: boolean; guild?: GuildData | null }>(
    "/guild",
    { token },
  );
  if (result === null || result.status !== 200 || result.body === null) {
    return null;
  }
  return result.body.guild ?? null;
}

export async function fetchGuildLeaderboard(): Promise<
  GuildLeaderboardEntry[] | null
> {
  const result = await apiRequest<{
    ok?: boolean;
    entries?: GuildLeaderboardEntry[];
  }>("/guilds/leaderboard");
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

async function postGuild(path: string, name: string): Promise<GuildActionResult> {
  const token = getToken();
  if (!token) {
    return null;
  }
  const result = await apiRequest<{
    ok?: boolean;
    guild?: GuildData;
    reason?: string;
  }>(path, { method: "POST", token, body: { name } });

  if (result === null || result.body === null) {
    return null;
  }
  if (result.status === 200 && result.body.guild !== undefined) {
    return { ok: true, guild: result.body.guild };
  }
  return { ok: false, reason: result.body.reason ?? `http_${result.status}` };
}

export async function createGuild(name: string): Promise<GuildActionResult> {
  return postGuild("/guild", name);
}

export async function joinGuild(name: string): Promise<GuildActionResult> {
  return postGuild("/guild/join", name);
}

export async function leaveGuild(): Promise<boolean | null> {
  const token = getToken();
  if (!token) {
    return null;
  }
  const result = await apiRequest("/guild/leave", { method: "POST", token });
  return result === null ? null : result.status === 200;
}
