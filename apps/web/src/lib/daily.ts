/** 每日挑战使用的 UTC 日期（YYYY-MM-DD），与服务端保持一致。 */
export function utcDateString(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}
