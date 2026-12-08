import type { DatabaseSync } from "node:sqlite";

export interface Friend {
  id: string;
  username: string;
  friendsSince: number;
}

export type AddFriendResult =
  | { ok: true; friend: Friend }
  | { ok: false; reason: "NOT_FOUND" | "SELF" | "ALREADY_FRIENDS" };

export interface FriendScore {
  userId: string;
  username: string;
  score: number;
  isSelf: boolean;
}

interface FriendRow {
  id: string;
  username: string;
  created_at: number;
}

/** 好友：按用户名添加，双向关系；提供好友分数对比。 */
export class FriendsService {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  add(userId: string, username: string, now = Date.now()): AddFriendResult {
    const normalized = username.trim().toLowerCase();
    const target = this.db
      .prepare(
        "SELECT id, username FROM users WHERE username = ? AND type = 'registered'",
      )
      .get(normalized) as unknown as { id: string; username: string } | undefined;

    if (target === undefined) {
      return { ok: false, reason: "NOT_FOUND" };
    }
    if (target.id === userId) {
      return { ok: false, reason: "SELF" };
    }

    const existing = this.db
      .prepare(
        "SELECT 1 AS present FROM friendships WHERE user_id = ? AND friend_id = ?",
      )
      .get(userId, target.id) as unknown as { present: number } | undefined;
    if (existing !== undefined) {
      return { ok: false, reason: "ALREADY_FRIENDS" };
    }

    const insert = this.db.prepare(
      "INSERT OR IGNORE INTO friendships (user_id, friend_id, created_at) VALUES (?, ?, ?)",
    );
    insert.run(userId, target.id, now);
    insert.run(target.id, userId, now);

    return {
      ok: true,
      friend: { id: target.id, username: target.username, friendsSince: now },
    };
  }

  list(userId: string): Friend[] {
    const rows = this.db
      .prepare(
        "SELECT u.id, u.username, f.created_at FROM friendships f JOIN users u ON u.id = f.friend_id WHERE f.user_id = ? ORDER BY u.username ASC",
      )
      .all(userId) as unknown as FriendRow[];

    return rows.map((row) => ({
      id: row.id,
      username: row.username,
      friendsSince: row.created_at,
    }));
  }

  remove(userId: string, friendId: string): boolean {
    const result = this.db
      .prepare(
        "DELETE FROM friendships WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)",
      )
      .run(userId, friendId, friendId, userId);
    return result.changes > 0;
  }

  leaderboard(
    userId: string,
    gameId: string,
    inputMode?: string,
  ): FriendScore[] {
    const friends = this.list(userId);
    const ids = [userId, ...friends.map((friend) => friend.id)];
    const names = new Map(friends.map((friend) => [friend.id, friend.username]));
    names.set(userId, "我");

    const placeholders = ids.map(() => "?").join(", ");
    const params: Array<string | number> = [...ids, gameId];
    let sql = `SELECT r.user_id AS user_id, u.username AS username, MAX(s.score) AS score FROM scores s JOIN runs r ON r.id = s.run_id JOIN users u ON u.id = r.user_id WHERE r.user_id IN (${placeholders}) AND s.game_id = ?`;

    if (inputMode !== undefined) {
      sql += " AND s.input_mode = ?";
      params.push(inputMode);
    }
    sql += " GROUP BY r.user_id ORDER BY score DESC";

    const rows = this.db.prepare(sql).all(...params) as unknown as Array<{
      user_id: string;
      username: string | null;
      score: number;
    }>;

    return rows.map((row) => ({
      userId: row.user_id,
      username:
        row.user_id === userId
          ? "我"
          : (row.username ?? names.get(row.user_id) ?? "好友"),
      score: row.score,
      isSelf: row.user_id === userId,
    }));
  }
}
