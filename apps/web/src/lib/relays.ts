import { apiRequest } from "./api";
import { getToken } from "./auth";

export interface RelayView {
  id: string;
  gameId: string;
  challenger: { id: string; name: string };
  opponent: { id: string; name: string };
  targetScore: number;
  status: "pending" | "completed";
  createdAt: number;
  completedAt: number | null;
}

export interface RelayList {
  incoming: RelayView[];
  outgoing: RelayView[];
}

export async function fetchRelays(): Promise<RelayList | null> {
  const token = getToken();
  if (!token) {
    return null;
  }
  const result = await apiRequest<{
    ok?: boolean;
    incoming?: RelayView[];
    outgoing?: RelayView[];
  }>("/relays", { token });
  if (
    result === null ||
    result.status !== 200 ||
    result.body === null ||
    !Array.isArray(result.body.incoming) ||
    !Array.isArray(result.body.outgoing)
  ) {
    return null;
  }
  return {
    incoming: result.body.incoming,
    outgoing: result.body.outgoing,
  };
}

export type CreateRelayResult =
  | { ok: true; relay: RelayView }
  | { ok: false; reason: string }
  | null;

export async function createRelay(
  opponentId: string,
  gameId: string,
): Promise<CreateRelayResult> {
  const token = getToken();
  if (!token) {
    return null;
  }
  const result = await apiRequest<{
    ok?: boolean;
    relay?: RelayView;
    reason?: string;
  }>("/relays", {
    method: "POST",
    token,
    body: { opponentId, gameId },
  });
  if (result === null || result.body === null) {
    return null;
  }
  if (result.status === 200 && result.body.relay !== undefined) {
    return { ok: true, relay: result.body.relay };
  }
  return { ok: false, reason: result.body.reason ?? `http_${result.status}` };
}
