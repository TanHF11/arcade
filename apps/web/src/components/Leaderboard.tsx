import type { InputMode } from "@arcade/shared";
import { useEffect, useState } from "react";

import { INPUT_MODE_LABEL } from "../games";
import {
  fetchLeaderboard,
  leaderboardEnabled,
  type LeaderboardEntry,
} from "../lib/leaderboard";

export interface LeaderboardProps {
  gameId: string;
  inputModes: InputMode[];
  /** 普通榜或每日挑战榜。 */
  mode?: "normal" | "daily";
  /** 每日挑战的 UTC 日期。 */
  date?: string;
  /** 变化时重新拉取（例如完成一局后）。 */
  refreshKey?: number;
}

export function Leaderboard({
  gameId,
  inputModes,
  mode = "normal",
  date,
  refreshKey = 0,
}: LeaderboardProps) {
  const [inputMode, setInputMode] = useState<InputMode>(
    inputModes[0] ?? "keyboard",
  );
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!leaderboardEnabled) {
      return;
    }

    let cancelled = false;
    setLoading(true);

    void fetchLeaderboard(gameId, inputMode, 10, {
      mode,
      date,
    }).then((result) => {
      if (!cancelled) {
        setEntries(result);
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [gameId, inputMode, mode, date, refreshKey]);

  if (!leaderboardEnabled) {
    return <p className="leaderboard__hint">排行榜未配置（本地模式）。</p>;
  }

  return (
    <section className="leaderboard">
      <div className="leaderboard__head">
        <h2>{mode === "daily" ? "每日挑战榜" : "排行榜"}</h2>
        <div className="tag-filter" role="group" aria-label="输入方式">
          {inputModes.map((item) => (
            <button
              key={item}
              type="button"
              className={`tag-chip ${inputMode === item ? "tag-chip--active" : ""}`}
              aria-pressed={inputMode === item}
              onClick={() => setInputMode(item)}
            >
              {INPUT_MODE_LABEL[item]}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="leaderboard__hint">加载中…</p>
      ) : entries === null ? (
        <p className="leaderboard__hint">排行榜暂不可用（确认 `npm run dev:api` 已启动）。</p>
      ) : entries.length === 0 ? (
        <p className="leaderboard__hint">
          {mode === "daily" ? "今天还没有挑战成绩。" : "还没有成绩，来打一局。"}
        </p>
      ) : (
        <ol className="leaderboard__list">
          {entries.map((entry) => (
            <li key={`${entry.rank}-${entry.createdAt}`}>
              <span className="leaderboard__rank">#{entry.rank}</span>
              <span className="leaderboard__score">{entry.score}</span>
              <span className="leaderboard__date">
                {new Date(entry.createdAt).toLocaleString()}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
