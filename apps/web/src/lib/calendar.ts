import {
  arcadeCalendarDay,
  dailyCoinsForDate,
  nextDoubleCoinDay,
} from "@arcade/shared";

import { apiRequest } from "./api";

export interface ArcadeCalendar {
  date: string;
  doubleCoins: boolean;
  dailyCoins: number;
  nextDoubleDate: string;
  nextDoubleCoins: number;
  source: "server" | "local";
}

function calendarFor(date: string, source: ArcadeCalendar["source"]): ArcadeCalendar {
  const day = arcadeCalendarDay(date);
  const nextDoubleDate = nextDoubleCoinDay(date);
  return {
    ...day,
    nextDoubleDate,
    nextDoubleCoins: dailyCoinsForDate(nextDoubleDate),
    source,
  };
}

export function localCalendar(now = Date.now()): ArcadeCalendar {
  return calendarFor(new Date(now).toISOString().slice(0, 10), "local");
}

interface CalendarResponse {
  ok?: boolean;
  date?: string;
  doubleCoins?: boolean;
  dailyCoins?: number;
  nextDoubleDate?: string;
  nextDoubleCoins?: number;
}

export async function fetchCalendar(now = Date.now()): Promise<ArcadeCalendar> {
  const fallback = localCalendar(now);
  const result = await apiRequest<CalendarResponse>("/calendar");

  if (result === null || result.status !== 200 || result.body === null) {
    return fallback;
  }

  const { date, doubleCoins, dailyCoins, nextDoubleDate, nextDoubleCoins } =
    result.body;
  if (
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    typeof doubleCoins !== "boolean" ||
    typeof dailyCoins !== "number" ||
    typeof nextDoubleDate !== "string" ||
    typeof nextDoubleCoins !== "number"
  ) {
    return fallback;
  }

  return {
    date,
    doubleCoins,
    dailyCoins,
    nextDoubleDate,
    nextDoubleCoins,
    source: "server",
  };
}
