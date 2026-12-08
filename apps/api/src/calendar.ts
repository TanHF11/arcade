/** API 侧街机日历纯函数；与 @arcade/shared 的实现保持一致。 */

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

export function nextDoubleCoinDay(date: string, maxDays = 60): string {
  for (let offset = 1; offset <= maxDays; offset += 1) {
    const candidate = addDays(date, offset);
    if (isDoubleCoinDay(candidate)) {
      return candidate;
    }
  }
  return date;
}
