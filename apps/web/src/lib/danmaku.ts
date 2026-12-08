import { apiRequest } from "./api";
import { getToken } from "./auth";

export interface DanmakuMessage {
  id: string;
  gameId: string;
  userId: string;
  player: string;
  text: string;
  createdAt: number;
}

export async function fetchDanmaku(
  gameId: string,
): Promise<DanmakuMessage[] | null> {
  const result = await apiRequest<{
    ok?: boolean;
    messages?: DanmakuMessage[];
  }>(`/danmaku/${encodeURIComponent(gameId)}`);
  if (
    result === null ||
    result.status !== 200 ||
    result.body === null ||
    !Array.isArray(result.body.messages)
  ) {
    return null;
  }
  return result.body.messages;
}

export async function postDanmaku(
  gameId: string,
  text: string,
): Promise<DanmakuMessage | null> {
  const token = getToken();
  if (!token) {
    return null;
  }
  const result = await apiRequest<{
    ok?: boolean;
    message?: DanmakuMessage;
  }>("/danmaku", {
    method: "POST",
    token,
    body: { gameId, text },
  });
  if (
    result === null ||
    result.status !== 200 ||
    result.body === null ||
    result.body.message === undefined
  ) {
    return null;
  }
  return result.body.message;
}
