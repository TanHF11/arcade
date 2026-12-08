import type { ActionName } from "@arcade/shared";

import { apiRequest } from "./api";

export interface ControllerSession {
  code: string;
  hostToken: string;
  expiresAt: number;
}

export interface ControllerAction {
  id: number;
  a: ActionName;
  p: "down" | "up";
}

export async function createControllerSession(): Promise<ControllerSession | null> {
  const result = await apiRequest<{
    ok?: boolean;
    code?: string;
    hostToken?: string;
    expiresAt?: number;
  }>("/controller/sessions", { method: "POST" });
  if (
    result === null ||
    result.status !== 201 ||
    result.body === null ||
    typeof result.body.code !== "string" ||
    typeof result.body.hostToken !== "string"
  ) {
    return null;
  }
  return {
    code: result.body.code,
    hostToken: result.body.hostToken,
    expiresAt: result.body.expiresAt ?? 0,
  };
}

export async function joinControllerSession(
  code: string,
): Promise<{ controllerToken: string; expiresAt: number } | null> {
  const result = await apiRequest<{
    ok?: boolean;
    controllerToken?: string;
    expiresAt?: number;
  }>(`/controller/sessions/${encodeURIComponent(code)}/join`, { method: "POST" });
  if (
    result === null ||
    result.status !== 200 ||
    result.body === null ||
    typeof result.body.controllerToken !== "string"
  ) {
    return null;
  }
  return {
    controllerToken: result.body.controllerToken,
    expiresAt: result.body.expiresAt ?? 0,
  };
}

export async function sendControllerActions(
  code: string,
  token: string,
  actions: Array<{ a: ActionName; p: "down" | "up" }>,
): Promise<boolean> {
  const result = await apiRequest<{ ok?: boolean }>(
    `/controller/sessions/${encodeURIComponent(code)}/actions`,
    { method: "POST", body: { token, actions }, timeoutMs: 2000 },
  );
  return result !== null && result.status === 200;
}

export async function pollControllerActions(
  code: string,
  token: string,
  after: number,
): Promise<{ actions: ControllerAction[]; expiresAt: number } | null> {
  const params = new URLSearchParams({ token, after: String(after) });
  const result = await apiRequest<{
    ok?: boolean;
    actions?: ControllerAction[];
    expiresAt?: number;
  }>(
    `/controller/sessions/${encodeURIComponent(code)}/actions?${params.toString()}`,
    { timeoutMs: 2000 },
  );
  if (
    result === null ||
    result.status !== 200 ||
    result.body === null ||
    !Array.isArray(result.body.actions)
  ) {
    return null;
  }
  return {
    actions: result.body.actions,
    expiresAt: result.body.expiresAt ?? 0,
  };
}

export async function closeControllerSession(
  code: string,
  token: string,
): Promise<void> {
  await apiRequest(`/controller/sessions/${encodeURIComponent(code)}/close`, {
    method: "POST",
    body: { token },
  });
}
