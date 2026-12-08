import { randomInt, randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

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

export type CreateChallengeResult =
  | { ok: true; challenge: ChallengeView }
  | { ok: false; reason: "INVALID_DATA" };

export type LikeChallengeResult =
  | { ok: true; liked: boolean; likes: number }
  | { ok: false; reason: "NOT_FOUND" };

const MAX_SEED = 0xffff_ffff;

/** 创作者种子关卡：复用现有游戏，用固定 seed 生成社区挑战。 */
export class ChallengeService {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  create(
    creatorId: string,
    input: {
      gameId: string;
      title: string;
      description: string;
      seed?: number;
      targetScore?: number;
    },
    now = Date.now(),
  ): CreateChallengeResult {
    const title = normalize(input.title, 2, 40);
    const description = normalize(input.description, 0, 140) ?? "";
    if (title === null) {
      return { ok: false, reason: "INVALID_DATA" };
    }
    const seed =
      input.seed === undefined ? randomInt(0, MAX_SEED) : input.seed;
    if (
      !Number.isInteger(seed) ||
      seed < 0 ||
      seed > MAX_SEED ||
      !Number.isInteger(input.targetScore ?? 0) ||
      (input.targetScore ?? 0) < 0 ||
      (input.targetScore ?? 0) > 1_000_000
    ) {
      return { ok: false, reason: "INVALID_DATA" };
    }

    const id = randomUUID();
    this.db
      .prepare(
        "INSERT INTO challenges (id, game_id, creator_id, title, description, seed, target_score, plays, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)",
      )
      .run(
        id,
        input.gameId,
        creatorId,
        title,
        description,
        seed,
        input.targetScore ?? 0,
        now,
      );

    const challenge = this.get(id, creatorId);
    if (challenge === null) {
      return { ok: false, reason: "INVALID_DATA" };
    }
    return { ok: true, challenge };
  }

  list(userId: string | null = null): ChallengeView[] {
    const rows = this.db
      .prepare(
        "SELECT c.id, c.game_id, c.creator_id, c.title, c.description, c.seed, c.target_score, c.plays, c.created_at, u.username AS creator_name, (SELECT COUNT(*) FROM challenge_likes l WHERE l.challenge_id = c.id) AS likes, EXISTS(SELECT 1 FROM challenge_likes l2 WHERE l2.challenge_id = c.id AND l2.user_id = ?) AS liked FROM challenges c LEFT JOIN users u ON u.id = c.creator_id ORDER BY c.created_at DESC LIMIT 50",
      )
      .all(userId ?? "")
      .map((row) => this.toView(row as unknown as ChallengeRow));
    return rows;
  }

  get(id: string, userId: string | null = null): ChallengeView | null {
    const row = this.db
      .prepare(
        "SELECT c.id, c.game_id, c.creator_id, c.title, c.description, c.seed, c.target_score, c.plays, c.created_at, u.username AS creator_name, (SELECT COUNT(*) FROM challenge_likes l WHERE l.challenge_id = c.id) AS likes, EXISTS(SELECT 1 FROM challenge_likes l2 WHERE l2.challenge_id = c.id AND l2.user_id = ?) AS liked FROM challenges c LEFT JOIN users u ON u.id = c.creator_id WHERE c.id = ?",
      )
      .get(userId ?? "", id) as unknown as ChallengeRow | undefined;
    return row === undefined ? null : this.toView(row);
  }

  play(id: string): ChallengeView | null {
    this.db
      .prepare("UPDATE challenges SET plays = plays + 1 WHERE id = ?")
      .run(id);
    return this.get(id);
  }

  like(userId: string, id: string, now = Date.now()): LikeChallengeResult {
    if (this.get(id, userId) === null) {
      return { ok: false, reason: "NOT_FOUND" };
    }
    const existing = this.db
      .prepare("SELECT 1 AS present FROM challenge_likes WHERE challenge_id = ? AND user_id = ?")
      .get(id, userId) as unknown as { present: number } | undefined;

    if (existing === undefined) {
      this.db
        .prepare(
          "INSERT INTO challenge_likes (challenge_id, user_id, created_at) VALUES (?, ?, ?)",
        )
        .run(id, userId, now);
    } else {
      this.db
        .prepare("DELETE FROM challenge_likes WHERE challenge_id = ? AND user_id = ?")
        .run(id, userId);
    }

    const challenge = this.get(id, userId);
    if (challenge === null) {
      return { ok: false, reason: "NOT_FOUND" };
    }
    return { ok: true, liked: challenge.liked, likes: challenge.likes };
  }

  private toView(row: ChallengeRow): ChallengeView {
    return {
      id: row.id,
      gameId: row.game_id,
      creatorId: row.creator_id,
      creatorName: row.creator_name ?? "匿名创作者",
      title: row.title,
      description: row.description,
      seed: row.seed,
      targetScore: row.target_score,
      plays: row.plays,
      likes: row.likes,
      liked: row.liked === 1,
      createdAt: row.created_at,
    };
  }
}

interface ChallengeRow {
  id: string;
  game_id: string;
  creator_id: string;
  title: string;
  description: string;
  seed: number;
  target_score: number;
  plays: number;
  likes: number;
  liked: number;
  created_at: number;
  creator_name: string | null;
}

function normalize(value: string, min: number, max: number): string | null {
  const text = value.replace(/\p{Cc}/gu, " ").replace(/\s+/g, " ").trim();
  return text.length < min || text.length > max ? null : text;
}
