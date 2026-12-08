import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

export interface GuildMember {
  id: string;
  username: string;
  role: "owner" | "member";
  joinedAt: number;
}

export interface GuildView {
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

export type GuildResult =
  | { ok: true; guild: GuildView }
  | {
      ok: false;
      reason: "INVALID_NAME" | "NAME_TAKEN" | "ALREADY_IN_GUILD" | "NOT_FOUND";
    };

/** 公会：开放加入，周榜按成员每款游戏最佳分求和。 */
export class GuildService {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  getForUser(userId: string, now = Date.now()): GuildView | null {
    const row = this.db
      .prepare(
        "SELECT g.id, g.name, g.created_at, u.username AS owner FROM guild_members gm JOIN guilds g ON g.id = gm.guild_id LEFT JOIN users u ON u.id = g.owner_id WHERE gm.user_id = ?",
      )
      .get(userId) as unknown as
      | { id: string; name: string; created_at: number; owner: string | null }
      | undefined;
    if (row === undefined) {
      return null;
    }
    return this.toView(row.id, row.name, row.owner ?? "玩家", row.created_at, now);
  }

  create(userId: string, rawName: string, now = Date.now()): GuildResult {
    const name = normalizeName(rawName);
    if (name === null) {
      return { ok: false, reason: "INVALID_NAME" };
    }
    if (this.inGuild(userId)) {
      return { ok: false, reason: "ALREADY_IN_GUILD" };
    }
    const existing = this.db
      .prepare("SELECT 1 AS present FROM guilds WHERE name = ?")
      .get(name) as unknown as { present: number } | undefined;
    if (existing !== undefined) {
      return { ok: false, reason: "NAME_TAKEN" };
    }

    const id = randomUUID();
    this.db
      .prepare(
        "INSERT INTO guilds (id, name, owner_id, created_at) VALUES (?, ?, ?, ?)",
      )
      .run(id, name, userId, now);
    this.db
      .prepare(
        "INSERT INTO guild_members (guild_id, user_id, role, joined_at) VALUES (?, ?, 'owner', ?)",
      )
      .run(id, userId, now);

    return { ok: true, guild: this.toView(id, name, "玩家", now, now) };
  }

  join(userId: string, rawName: string, now = Date.now()): GuildResult {
    const name = normalizeName(rawName);
    if (name === null) {
      return { ok: false, reason: "INVALID_NAME" };
    }
    if (this.inGuild(userId)) {
      return { ok: false, reason: "ALREADY_IN_GUILD" };
    }
    const row = this.db
      .prepare("SELECT id, name, created_at FROM guilds WHERE name = ?")
      .get(name) as unknown as
      | { id: string; name: string; created_at: number }
      | undefined;
    if (row === undefined) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    this.db
      .prepare(
        "INSERT INTO guild_members (guild_id, user_id, role, joined_at) VALUES (?, ?, 'member', ?)",
      )
      .run(row.id, userId, now);

    return { ok: true, guild: this.toView(row.id, row.name, "玩家", row.created_at, now) };
  }

  leave(userId: string, now = Date.now()): boolean {
    const member = this.db
      .prepare(
        "SELECT gm.guild_id, gm.role, g.owner_id FROM guild_members gm JOIN guilds g ON g.id = gm.guild_id WHERE gm.user_id = ?",
      )
      .get(userId) as unknown as
      | { guild_id: string; role: string; owner_id: string }
      | undefined;
    if (member === undefined) {
      return false;
    }

    this.db
      .prepare("DELETE FROM guild_members WHERE user_id = ?")
      .run(userId);

    if (member.role === "owner") {
      const next = this.db
        .prepare(
          "SELECT user_id FROM guild_members WHERE guild_id = ? ORDER BY joined_at ASC LIMIT 1",
        )
        .get(member.guild_id) as unknown as { user_id: string } | undefined;
      if (next === undefined) {
        this.db.prepare("DELETE FROM guilds WHERE id = ?").run(member.guild_id);
      } else {
        this.db
          .prepare(
            "UPDATE guild_members SET role = 'owner' WHERE guild_id = ? AND user_id = ?",
          )
          .run(member.guild_id, next.user_id);
        this.db
          .prepare("UPDATE guilds SET owner_id = ? WHERE id = ?")
          .run(next.user_id, member.guild_id);
      }
    }

    void now;
    return true;
  }

  leaderboard(now = Date.now()): GuildLeaderboardEntry[] {
    const weekStart = startOfUtcWeek(now);
    const rows = this.db
      .prepare(
        "SELECT g.id, g.name, g.created_at, u.username AS owner, (SELECT COUNT(*) FROM guild_members gm WHERE gm.guild_id = g.id) AS members, COALESCE((SELECT SUM(best) FROM (SELECT MAX(s.score) AS best FROM scores s JOIN runs r ON r.id = s.run_id JOIN guild_members gm2 ON gm2.user_id = r.user_id WHERE gm2.guild_id = g.id AND s.created_at >= ? GROUP BY r.user_id, s.game_id)), 0) AS weekly_score FROM guilds g LEFT JOIN users u ON u.id = g.owner_id ORDER BY weekly_score DESC, g.created_at ASC LIMIT 20",
      )
      .all(weekStart) as unknown as Array<{
      id: string;
      name: string;
      owner: string | null;
      members: number;
      weekly_score: number;
    }>;

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      owner: row.owner ?? "玩家",
      members: row.members,
      weeklyScore: row.weekly_score,
    }));
  }

  private inGuild(userId: string): boolean {
    const row = this.db
      .prepare("SELECT 1 AS present FROM guild_members WHERE user_id = ?")
      .get(userId) as unknown as { present: number } | undefined;
    return row !== undefined;
  }

  private toView(
    id: string,
    name: string,
    owner: string,
    createdAt: number,
    now: number,
  ): GuildView {
    const members = (
      this.db
        .prepare(
          "SELECT gm.user_id, gm.role, gm.joined_at, u.username FROM guild_members gm LEFT JOIN users u ON u.id = gm.user_id WHERE gm.guild_id = ? ORDER BY gm.role DESC, gm.joined_at ASC",
        )
        .all(id) as unknown as Array<{
        user_id: string;
        role: string;
        joined_at: number;
        username: string | null;
      }>
    ).map((member) => ({
      id: member.user_id,
      username: member.username ?? "玩家",
      role: (member.role === "owner" ? "owner" : "member") as "owner" | "member",
      joinedAt: member.joined_at,
    }));

    const ownerRow = this.db
      .prepare(
        "SELECT u.username FROM guilds g LEFT JOIN users u ON u.id = g.owner_id WHERE g.id = ?",
      )
      .get(id) as unknown as { username: string | null } | undefined;

    return {
      id,
      name,
      owner: ownerRow?.username ?? owner,
      createdAt,
      weeklyScore: this.weeklyScore(id, now),
      members,
    };
  }

  private weeklyScore(guildId: string, now: number): number {
    const row = this.db
      .prepare(
        "SELECT COALESCE(SUM(best), 0) AS score FROM (SELECT MAX(s.score) AS best FROM scores s JOIN runs r ON r.id = s.run_id JOIN guild_members gm ON gm.user_id = r.user_id WHERE gm.guild_id = ? AND s.created_at >= ? GROUP BY r.user_id, s.game_id)",
      )
      .get(guildId, startOfUtcWeek(now)) as unknown as
      | { score: number }
      | undefined;
    return row?.score ?? 0;
  }
}

function normalizeName(raw: string): string | null {
  const name = raw.replace(/\s+/g, " ").trim();
  if (name.length < 2 || name.length > 16) {
    return null;
  }
  if (/\p{Cc}/u.test(name)) {
    return null;
  }
  return name;
}

export function startOfUtcWeek(now: number): number {
  const date = new Date(now);
  const day = date.getUTCDay();
  const offset = (day + 6) % 7;
  return Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate() - offset,
  );
}
