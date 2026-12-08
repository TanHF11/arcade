import { useEffect, useState } from "react";

import { ReplayPlayer } from "../components/ReplayPlayer";
import { supportsReplay, type GameMeta } from "../games";
import { fetchTopReplay, type ReplayView } from "../lib/replay";

export interface ReplayPageProps {
  game: GameMeta;
  onBack: () => void;
}

export function ReplayPage({ game, onBack }: ReplayPageProps) {
  const [replay, setReplay] = useState<ReplayView | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "empty">("loading");

  useEffect(() => {
    let cancelled = false;
    void fetchTopReplay(game.slug, "normal").then((next) => {
      if (cancelled) {
        return;
      }
      setReplay(next);
      setState(next === null ? "empty" : "ready");
    });
    return () => {
      cancelled = true;
    };
  }, [game.slug]);

  return (
    <section className="replay-page">
      <button type="button" className="ghost" onClick={onBack}>
        ← 返回游戏详情
      </button>
      <header className="replay-page__head">
        <div>
          <p className="kicker">Ghost Replay</p>
          <h1>{game.title} · 榜一回放</h1>
          <p className="lede">
            使用确定性输入日志重演，不记录画面，也不影响排行榜。
          </p>
        </div>
      </header>

      {!supportsReplay(game.slug) ? (
        <p className="leaderboard__hint">
          这款游戏暂未接入回放容器，先玩其余支持回放的机台吧。
        </p>
      ) : state === "loading" ? (
        <p className="leaderboard__hint">加载回放…</p>
      ) : state === "empty" ? (
        <p className="leaderboard__hint">
          这个游戏还没有回放。先完成一局，榜一成绩会自动附带输入日志。
        </p>
      ) : (
        replay !== null && (
          <>
            <p className="replay-page__meta">
              榜一 {replay.player} · {replay.score} 分 ·{" "}
              {new Date(replay.createdAt).toLocaleString()}
            </p>
            <ReplayPlayer game={game} replay={replay.replay} />
          </>
        )
      )}
    </section>
  );
}
