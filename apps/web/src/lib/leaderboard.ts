import type { InputMode } from "@arcade/shared";

import { apiBase, apiEnabled } from "./api";
import { getToken } from "./auth";

export interface RunTicket {
  runId: string;
  runToken: string;
  seed: number;
}

export interface LeaderboardEntry {
  rank: number;
  score: number;
  inputMode: InputMode;
  createdAt: number;
}

export interface ScoreInput {
  runId: string;
  runToken: string;
  score: number;
  durationMs: number;
  inputMode: InputMode;
}

export type SubmitResult =
  | { ok: true; rank: number }
  | { ok: false; reason: string };

const base = apiBase;

/** 未配置后端时，排行榜与远端校验自动降级为本地模式。 */
export const leaderboardEnabled = apiEnabled;

async function withTimeout<T>(
  run: (signal: AbortSignal) => Promise<T>,
): Promise<T | null> {
  if (!leaderboardEnabled) {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);

  try {
    return await run(controller.signal);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export type RunMode = "normal" | "daily" | "custom";

export async function createRun(
  gameId: string,
  mode: RunMode = "normal",
  customSeed?: number,
): Promise<RunTicket | null> {
  return withTimeout(async (signal) => {
    const token = getToken();
    const response = await fetch(`${base}/runs`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(token === null ? {} : { authorization: `Bearer ${token}` }),
      },
      body: JSON.stringify({
        gameId,
        mode,
        ...(mode === "custom" && customSeed !== undefined
          ? { seed: customSeed }
          : {}),
      }),
      signal,
    });

    if (!response.ok) {
      return null;
    }

    const body = (await response.json()) as Record<string, unknown>;
    if (
      body.ok !== true ||
      typeof body.runId !== "string" ||
      typeof body.runToken !== "string" ||
      typeof body.seed !== "number"
    ) {
      return null;
    }

    return { runId: body.runId, runToken: body.runToken, seed: body.seed };
  });
}

export async function submitScore(
  input: ScoreInput,
): Promise<SubmitResult | null> {
  return withTimeout(async (signal) => {
    const response = await fetch(`${base}/scores`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
      signal,
    });

    const body = (await response.json().catch(() => null)) as {
      ok?: boolean;
      rank?: number;
      reason?: string;
    } | null;

    if (response.ok && body?.ok === true && typeof body.rank === "number") {
      return { ok: true, rank: body.rank };
    }

    return {
      ok: false,
      reason: typeof body?.reason === "string" ? body.reason : `http_${response.status}`,
    };
  });
}

export async function fetchLeaderboard(
  gameId: string,
  inputMode: InputMode,
  limit = 10,
  options: { mode?: RunMode; date?: string; seed?: number } = {},
): Promise<LeaderboardEntry[] | null> {
  return withTimeout(async (signal) => {
    const params = new URLSearchParams({ inputMode, limit: String(limit) });
    if (options.mode !== undefined) {
      params.set("mode", options.mode);
    }
    if (options.date !== undefined) {
      params.set("date", options.date);
    }
    if (options.seed !== undefined) {
      params.set("seed", String(options.seed));
    }
    const response = await fetch(
      `${base}/leaderboards/${encodeURIComponent(gameId)}?${params.toString()}`,
      { signal },
    );

    if (!response.ok) {
      return null;
    }

    const body = (await response.json().catch(() => null)) as {
      entries?: unknown;
    } | null;
    if (body === null || !Array.isArray(body.entries)) {
      return null;
    }

    return body.entries.filter((entry): entry is LeaderboardEntry => {
      if (typeof entry !== "object" || entry === null) {
        return false;
      }
      const record = entry as Record<string, unknown>;
      return (
        typeof record.rank === "number" &&
        typeof record.score === "number" &&
        typeof record.inputMode === "string" &&
        typeof record.createdAt === "number"
      );
    });
  });
}
