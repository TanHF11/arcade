/** 从 URL query 解析主站 origin；独立打开或参数非法时返回 null。 */
export function resolveHostOrigin(search: string, embedded: boolean): string | null {
  if (!embedded) {
    return null;
  }

  const host = new URLSearchParams(search).get("host");
  if (host === null) {
    return null;
  }

  try {
    return new URL(host).origin;
  } catch {
    return null;
  }
}
