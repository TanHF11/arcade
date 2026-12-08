/** 街机日历的纯函数：同一 UTC 日期在所有端得到一致结果。 */

export interface ArcadeCalendarDay {
  date: string;
  doubleCoins: boolean;
  dailyCoins: number;
}

const BASE_DAILY_COINS = 10;

function hash(text: string): number {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function addDays(date: string, days: number): string {
  const start = Date.parse(`${date}T00:00:00.000Z`);
  return new Date(start + days * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

/** 约每 7 天出现一次双倍币日，具体日期由 UTC 日期确定。 */
export function isDoubleCoinDay(date: string): boolean {
  return hash(`${date}:double-coins`) % 7 === 0;
}

export function dailyCoinsForDate(date: string): number {
  return BASE_DAILY_COINS * (isDoubleCoinDay(date) ? 2 : 1);
}

export function arcadeCalendarDay(date: string): ArcadeCalendarDay {
  return {
    date,
    doubleCoins: isDoubleCoinDay(date),
    dailyCoins: dailyCoinsForDate(date),
  };
}

/** 从指定日期向后找最近的双倍币日（最多找 60 天）。 */
export function nextDoubleCoinDay(date: string, maxDays = 60): string {
  for (let offset = 1; offset <= maxDays; offset += 1) {
    const candidate = addDays(date, offset);
    if (isDoubleCoinDay(candidate)) {
      return candidate;
    }
  }
  return date;
}

/** 今日推荐机台：让所有游戏都有机会出现在日历上。 */
export function featuredGameIndex(date: string, count: number): number {
  if (count <= 0) {
    return 0;
  }
  return hash(`${date}:featured-game`) % count;
}
