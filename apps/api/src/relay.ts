import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

export type RelayStatus = "pending" | "completed";

export interface RelayView {
  id: string;
  gameId: string;
  challenger: { id: string; name: string };
  opponent: { id: string; name: string };
  targetScore: number;
  status: RelayStatus;
  createdAt: number;
  completedAt: number | null;
}

export type CreateRelayResult =
  | { ok: true; relay: RelayView }
  | {
      ok: false;
      reason: "SELF" | "NOT_FOUND" | "NO_SCORE" | "INVALID_GAME";
    };

/** 异步接力：用自己在某款游戏的最佳分给好友设一个目标分。 */
export class RelayService {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  create(
    challengerId: string,
    opponentId: string,
    gameId: string,
    now = Date.now(),
  ): CreateRelayResult {
    if (challengerId === opponentId) {
      return { ok: false, reason: "SELF" };
    }
    const opponent = this.db
      .prepare("SELECT id FROM users WHERE id = ?")
      .get(opponentId) as unknown as { id: string } | undefined;
    if (opponent === undefined) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    const best = this.db
      .prepare(
        "SELECT MAX(s.score) AS best FROM scores s JOIN runs r ON r.id = s.run_id WHERE r.user_id = ? AND s.game_id = ? AND s.mode = 'normal'",
      )
      .get(challengerId, gameId) as unknown as
      | { best: number | null }
      | undefined;
    if (best?.best === null || best?.best === undefined) {
      return { ok: false, reason: "NO_SCORE" };
    }

    const id = randomUUID();
    this.db
      .prepare(
        "INSERT INTO relays (id, challenger_id, opponent_id, game_id, target_score, status, created_at, completed_at) VALUES (?, ?, ?, ?, ?, 'pending', ?, NULL)",
      )
      .run(id, challengerId, opponentId, gameId, best.best, now);

    return {
      ok: true,
      relay: {
        id,
        gameId,
        challenger: { id: challengerId, name: "我" },
        opponent: { id: opponentId, name: "好友" },
        targetScore: best.best,
        status: "pending",
        createdAt: now,
        completedAt: null,
      },
    };
  }

  list(userId: string): { incoming: RelayView[]; outgoing: RelayView[] } {
    const rows = this.db
      .prepare(
        "SELECT r.id, r.game_id, r.challenger_id, r.opponent_id, r.target_score, r.status, r.created_at, r.completed_at, cu.username AS challenger_name, ou.username AS opponent_name FROM relays r LEFT JOIN users cu ON cu.id = r.challenger_id LEFT JOIN users ou ON ou.id = r.opponent_id WHERE r.challenger_id = ? OR r.opponent_id = ? ORDER BY r.created_at DESC LIMIT 50",
      )
      .all(userId, userId) as unknown as Array<{
      id: string;
      game_id: string;
      challenger_id: string;
      opponent_id: string;
      target_score: number;
      status: string;
      created_at: number;
      completed_at: number | null;
      challenger_name: string | null;
      opponent_name: string | null;
    }>;

    const views = rows.map((row) => this.toView(row, userId));
    return {
      incoming: views.filter((relay) => relay.opponent.id === userId),
      outgoing: views.filter((relay) => relay.challenger.id === userId),
    };
  }

  /** 分数提交后调用：达到目标的待处理接力自动完成。 */
  recordScore(
    userId: string,
    runId: string,
    score: number,
    now = Date.now(),
  ): number {
    const run = this.db
      .prepare("SELECT game_id FROM runs WHERE id = ?")
      .get(runId) as unknown as { game_id: string } | undefined;
    if (run === undefined) {
      return 0;
    }
    const result = this.db
      .prepare(
        "UPDATE relays SET status = 'completed', completed_at = ? WHERE opponent_id = ? AND game_id = ? AND status = 'pending' AND target_score <= ?",
      )
      .run(now, userId, run.game_id, score);
    return Number(result.changes);
  }

  private toView(
    row: {
      id: string;
      game_id: string;
      challenger_id: string;
      opponent_id: string;
      target_score: number;
      status: string;
      created_at: number;
      completed_at: number | null;
      challenger_name: string | null;
      opponent_name: string | null;
    },
    userId: string,
  ): RelayView {
    return {
      id: row.id,
      gameId: row.game_id,
      challenger: {
        id: row.challenger_id,
        name:
          row.challenger_id === userId
            ? "我"
            : (row.challenger_name ?? "好友"),
      },
      opponent: {
        id: row.opponent_id,
        name: row.opponent_id === userId ? "我" : (row.opponent_name ?? "好友"),
      },
      targetScore: row.target_score,
      status: row.status === "completed" ? "completed" : "pending",
      createdAt: row.created_at,
      completedAt: row.completed_at,
    };
  }
}
