import { apiEnabled, apiRequest } from "./api";
import { getToken } from "./auth";

export interface CloudSave {
  slot: string;
  schemaVersion: number;
  data: unknown;
  updatedAt: number;
  deviceId: string | null;
}

export type CloudSaveWriteResult =
  | { ok: true; save: CloudSave }
  | { ok: false; reason: string; current: CloudSave | null }
  | null;

export interface CloudSaveWriteInput {
  slot: string;
  schemaVersion: number;
  data: unknown;
  expectedUpdatedAt: number | null;
  deviceId: string;
}

export function cloudSaveReady(): boolean {
  return apiEnabled && getToken() !== null;
}

export async function fetchCloudSave(
  gameId: string,
  slot = "default",
): Promise<CloudSave | null> {
  const token = getToken();
  if (token === null) {
    return null;
  }

  const result = await apiRequest<{ ok?: boolean; save?: CloudSave | null }>(
    `/saves/${encodeURIComponent(gameId)}?slot=${encodeURIComponent(slot)}`,
    { token },
  );

  if (result === null || result.status !== 200 || result.body === null) {
    return null;
  }

  return result.body.save ?? null;
}

export async function putCloudSave(
  gameId: string,
  input: CloudSaveWriteInput,
): Promise<CloudSaveWriteResult> {
  const token = getToken();
  if (token === null) {
    return null;
  }

  const result = await apiRequest<{
    ok?: boolean;
    save?: CloudSave;
    reason?: string;
    current?: CloudSave | null;
  }>(`/saves/${encodeURIComponent(gameId)}`, {
    method: "PUT",
    token,
    body: input,
  });

  if (result === null) {
    return null;
  }

  if (result.status === 200 && result.body?.save !== undefined) {
    return { ok: true, save: result.body.save };
  }

  return {
    ok: false,
    reason: result.body?.reason ?? `http_${result.status}`,
    current: result.body?.current ?? null,
  };
}
