import type { ReplayRecord } from "@arcade/bridge";

import { apiRequest } from "./api";

export interface ReplayView {
  replay: ReplayRecord;
  score: number;
  inputMode: string;
  createdAt: number;
  player: string;
}

export async function uploadReplay(
  runId: string,
  runToken: string,
  replay: ReplayRecord,
): Promise<boolean> {
  const result = await apiRequest<{ ok?: boolean }>("/replays", {
    method: "POST",
    body: { runId, runToken, replay },
    timeoutMs: 5000,
  });
  return result !== null && result.status === 200;
}

export async function fetchTopReplay(
  gameId: string,
  mode: "normal" | "daily" = "normal",
  date?: string,
): Promise<ReplayView | null> {
  const params = new URLSearchParams({ mode });
  if (date !== undefined) {
    params.set("date", date);
  }
  const result = await apiRequest<{
    ok?: boolean;
    replay?: ReplayRecord;
    score?: number;
    inputMode?: string;
    createdAt?: number;
    player?: string;
  }>(`/replays/${encodeURIComponent(gameId)}/top?${params.toString()}`);

  if (
    result === null ||
    result.status !== 200 ||
    result.body === null ||
    result.body.replay === undefined ||
    typeof result.body.score !== "number"
  ) {
    return null;
  }

  return {
    replay: result.body.replay,
    score: result.body.score,
    inputMode: result.body.inputMode ?? "keyboard",
    createdAt: result.body.createdAt ?? 0,
    player: result.body.player ?? "匿名玩家",
  };
}
