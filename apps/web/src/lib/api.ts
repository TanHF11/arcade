const configured = import.meta.env.VITE_API_BASE ?? import.meta.env.VITE_LEADERBOARD_API;
const devOrigin =
  typeof window === "undefined" ? "localhost" : window.location.hostname;
const base = (
  configured ?? (import.meta.env.DEV ? `http://${devOrigin}:8787` : "")
).replace(/\/$/, "");

export const apiBase = base;
export const apiEnabled = base.length > 0;

export interface ApiResult<T> {
  status: number;
  body: T | null;
}

export interface ApiRequestOptions {
  method?: string;
  body?: unknown;
  token?: string | null;
  timeoutMs?: number;
}

/** 统一的 API 请求封装；未配置后端或网络失败时返回 null。 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<ApiResult<T> | null> {
  if (!apiEnabled) {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 2500);

  try {
    const headers: Record<string, string> = {};
    if (options.body !== undefined) {
      headers["content-type"] = "application/json";
    }
    if (options.token !== undefined && options.token !== null) {
      headers.authorization = `Bearer ${options.token}`;
    }

    const response = await fetch(`${base}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    });

    const body = (await response.json().catch(() => null)) as T | null;
    return { status: response.status, body };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
