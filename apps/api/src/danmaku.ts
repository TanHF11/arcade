import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

export interface DanmakuMessage {
  id: string;
  gameId: string;
  userId: string;
  player: string;
  text: string;
  createdAt: number;
}

export type PostDanmakuResult =
  | { ok: true; message: DanmakuMessage }
  | { ok: false; reason: "INVALID_TEXT" };

/** 轻量弹幕：每款游戏最近若干条，不参与成绩与公平性。 */
export class DanmakuService {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  list(gameId: string, limit = 40): DanmakuMessage[] {
    const capped = Math.min(Math.max(Math.trunc(limit), 1), 100);
    const rows = this.db
      .prepare(
        "SELECT d.id, d.game_id, d.user_id, d.text, d.created_at, u.username FROM danmaku d LEFT JOIN users u ON u.id = d.user_id WHERE d.game_id = ? ORDER BY d.created_at DESC LIMIT ?",
      )
      .all(gameId, capped) as unknown as Array<{
      id: string;
      game_id: string;
      user_id: string;
      text: string;
      created_at: number;
      username: string | null;
    }>;

    return rows.reverse().map((row) => ({
      id: row.id,
      gameId: row.game_id,
      userId: row.user_id,
      player: row.username ?? "游客",
      text: row.text,
      createdAt: row.created_at,
    }));
  }

  post(
    userId: string,
    gameId: string,
    rawText: string,
    now = Date.now(),
  ): PostDanmakuResult {
    const text = normalizeText(rawText);
    if (text === null) {
      return { ok: false, reason: "INVALID_TEXT" };
    }

    const message: DanmakuMessage = {
      id: randomUUID(),
      gameId,
      userId,
      player: "玩家",
      text,
      createdAt: now,
    };
    this.db
      .prepare(
        "INSERT INTO danmaku (id, game_id, user_id, text, created_at) VALUES (?, ?, ?, ?, ?)",
      )
      .run(message.id, gameId, userId, text, now);

    return { ok: true, message };
  }
}

function normalizeText(raw: string): string | null {
  const text = raw.replace(/\p{Cc}/gu, " ").replace(/\s+/g, " ").trim();
  if (text.length === 0 || text.length > 40) {
    return null;
  }
  return text;
}
