import { apiEnabled, apiRequest } from "./api";

export type UserType = "guest" | "registered";

export interface AuthUser {
  id: string;
  username: string | null;
  type: UserType;
  createdAt: number;
}

export interface AuthSession {
  token: string;
  user: AuthUser;
}

export interface AuthActionResult {
  ok: boolean;
  reason?: string;
}

const TOKEN_KEY = "arcade.auth.token";

export const authEnabled = apiEnabled;

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token === null) {
      localStorage.removeItem(TOKEN_KEY);
    } else {
      localStorage.setItem(TOKEN_KEY, token);
    }
  } catch {
    // localStorage 不可用时退化为仅当前会话
  }
}

function saveSession(session: AuthSession): AuthSession {
  setToken(session.token);
  return session;
}

export async function createGuest(): Promise<AuthSession | null> {
  const result = await apiRequest<AuthSession & { ok?: boolean }>("/auth/guest", {
    method: "POST",
  });

  if (
    result === null ||
    result.status !== 201 ||
    result.body === null ||
    typeof result.body.token !== "string" ||
    typeof result.body.user !== "object"
  ) {
    return null;
  }

  return saveSession({ token: result.body.token, user: result.body.user });
}

export async function fetchMe(): Promise<AuthUser | null> {
  const token = getToken();
  if (token === null) {
    return null;
  }

  const result = await apiRequest<{ ok?: boolean; user?: AuthUser }>("/auth/me", {
    token,
  });

  if (result !== null && result.status === 200 && result.body?.user !== undefined) {
    return result.body.user;
  }
  if (result !== null && result.status === 401) {
    setToken(null);
  }
  return null;
}

export async function register(
  username: string,
  password: string,
): Promise<AuthActionResult> {
  const token = getToken();
  const result = await apiRequest<
    AuthSession & { ok?: boolean; reason?: string }
  >("/auth/register", {
    method: "POST",
    body: { username, password },
    token,
  });

  if (result === null) {
    return { ok: false, reason: "NETWORK" };
  }
  if (
    (result.status === 200 || result.status === 201) &&
    result.body !== null &&
    typeof result.body.token === "string"
  ) {
    saveSession({ token: result.body.token, user: result.body.user });
    return { ok: true };
  }

  return { ok: false, reason: result.body?.reason ?? `http_${result.status}` };
}

export async function login(
  username: string,
  password: string,
): Promise<AuthActionResult> {
  const result = await apiRequest<
    AuthSession & { ok?: boolean; reason?: string }
  >("/auth/login", {
    method: "POST",
    body: { username, password },
  });

  if (result === null) {
    return { ok: false, reason: "NETWORK" };
  }
  if (
    result.status === 200 &&
    result.body !== null &&
    typeof result.body.token === "string"
  ) {
    saveSession({ token: result.body.token, user: result.body.user });
    return { ok: true };
  }

  return { ok: false, reason: result.body?.reason ?? `http_${result.status}` };
}

export async function logout(): Promise<void> {
  const token = getToken();
  if (token !== null) {
    await apiRequest("/auth/logout", { method: "POST", token });
  }
  setToken(null);
}
