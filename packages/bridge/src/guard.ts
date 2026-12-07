export interface TrustedMessageOptions {
  /** 允许的来源 origin 列表（精确匹配，不支持通配符）。 */
  allowedOrigins: readonly string[];
  /** 期望的 event.source；不传则不校验来源窗口。 */
  expectedSource?: unknown;
}

/** 判断一条 message 事件是否来自可信的主站/游戏窗口。 */
export function isTrustedMessage(
  event: { origin: string; source: unknown },
  options: TrustedMessageOptions,
): boolean {
  if (!options.allowedOrigins.includes(event.origin)) {
    return false;
  }

  if (options.expectedSource !== undefined && event.source !== options.expectedSource) {
    return false;
  }

  return true;
}
