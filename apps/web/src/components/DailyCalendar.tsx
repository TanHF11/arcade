import { useEffect, useMemo, useState } from "react";
import { featuredGameIndex } from "@arcade/shared";

import { GAMES } from "../games";
import {
  fetchCalendar,
  localCalendar,
  type ArcadeCalendar,
} from "../lib/calendar";

export interface DailyCalendarProps {
  onPlayDaily: (slug: string) => void;
}

function formatDate(date: string): string {
  return new Date(`${date}T00:00:00.000Z`).toLocaleDateString("zh-CN", {
    timeZone: "UTC",
    month: "long",
    day: "numeric",
    weekday: "long",
  });
}

export function DailyCalendar({ onPlayDaily }: DailyCalendarProps) {
  const [calendar, setCalendar] = useState<ArcadeCalendar>(() =>
    localCalendar(),
  );

  useEffect(() => {
    let cancelled = false;
    void fetchCalendar().then((next) => {
      if (!cancelled) {
        setCalendar(next);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const featured = useMemo(() => {
    if (GAMES.length === 0) {
      return null;
    }
    return GAMES[featuredGameIndex(calendar.date, GAMES.length)] ?? GAMES[0] ?? null;
  }, [calendar.date]);

  if (featured === null) {
    return null;
  }

  return (
    <section
      className={`daily-calendar ${calendar.doubleCoins ? "daily-calendar--double" : ""}`}
    >
      <div className="daily-calendar__head">
        <div>
          <p className="kicker">Daily Arcade</p>
          <h2>今日街机日历</h2>
        </div>
        <span className="daily-calendar__date">{formatDate(calendar.date)}</span>
      </div>

      <div className="daily-calendar__body">
        <div className="daily-calendar__featured">
          <span className="daily-calendar__label">今日机台</span>
          <strong>{featured.title}</strong>
          <p>{featured.description}</p>
        </div>

        <div className="daily-calendar__rewards">
          <span className="daily-calendar__label">每日登录</span>
          <strong>+{calendar.dailyCoins} 币</strong>
          {calendar.doubleCoins ? (
            <span className="daily-calendar__badge">双倍币日</span>
          ) : (
            <span className="daily-calendar__next">
              下次双倍 {calendar.nextDoubleDate}（+{calendar.nextDoubleCoins}）
            </span>
          )}
        </div>
      </div>

      <div className="daily-calendar__actions">
        <button
          type="button"
          className="primary"
          onClick={() => onPlayDaily(featured.slug)}
        >
          开始今日挑战
        </button>
        <span className="daily-calendar__source">
          {calendar.source === "server"
            ? "服务端 UTC 日历"
            : "本地 UTC 日历（API 未连接）"}
        </span>
      </div>
    </section>
  );
}
