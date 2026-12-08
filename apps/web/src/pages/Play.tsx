import type { OverPayload } from "@arcade/bridge";
import { DEFAULT_INPUT_MAP } from "@arcade/input";
import type { ActionName } from "@arcade/shared";
import { lazy, Suspense, useEffect, useState } from "react";

import { GameFrame } from "../components/GameFrame";
import { Danmaku } from "../components/Danmaku";
import { Leaderboard } from "../components/Leaderboard";
import { ShareCard } from "../components/ShareCard";
import { utcDateString } from "../lib/daily";
import { INPUT_MODE_LABEL, type GameMeta } from "../games";
import { exitFullscreenAndUnlock } from "../lib/orientation";
import { analytics } from "../lib/analytics";
import { apiEnabled } from "../lib/api";

const PhoneController = lazy(() =>
  import("../components/PhoneController").then((module) => ({
    default: module.PhoneController,
  })),
);

export interface PlayProps {
  game: GameMeta;
  mode: "normal" | "daily" | "custom";
  customSeed?: number;
  onBack: () => void;
}

export function Play({ game, mode, customSeed, onBack }: PlayProps) {
  const [result, setResult] = useState<OverPayload | null>(null);
  const [rank, setRank] = useState<number | null>(null);
  const [playKey, setPlayKey] = useState(0);
  const [showController, setShowController] = useState(false);

  useEffect(() => {
    analytics.track("game_open", { gameId: game.slug, mode });
  }, [game.slug, mode]);

  const replay = (): void => {
    analytics.track("game_replay", { gameId: game.slug, mode });
    setResult(null);
    setRank(null);
    setPlayKey((key) => key + 1);
  };

  const exit = (): void => {
    void exitFullscreenAndUnlock();
    onBack();
  };

  const controllerAction = (action: ActionName, phase: "down" | "up"): void => {
    const code = DEFAULT_INPUT_MAP.actions[action]?.keys?.[0];
    const iframe = document.querySelector<HTMLIFrameElement>(".game-frame__iframe");
    if (code === undefined || iframe === null || iframe.contentWindow === null) {
      return;
    }
    iframe.contentWindow.dispatchEvent(
      new KeyboardEvent(phase === "down" ? "keydown" : "keyup", {
        code,
        bubbles: true,
        cancelable: true,
      }),
    );
  };

  return (
    <section className="play">
      <div className="play__head">
        <button type="button" className="ghost" onClick={exit}>
          ← 返回详情
        </button>
        <h1>
          {game.title}
          {mode === "daily" ? " · 每日挑战" : mode === "custom" ? " · 社区种子关卡" : ""}
        </h1>
        {apiEnabled && (
          <button
            type="button"
            onClick={() => setShowController((visible) => !visible)}
          >
            手机手柄
          </button>
        )}
      </div>

      {showController && (
        <Suspense fallback={<p className="leaderboard__hint">加载手机手柄…</p>}>
          <PhoneController
            onAction={controllerAction}
            onClose={() => setShowController(false)}
          />
        </Suspense>
      )}

      <GameFrame
        key={playKey}
        gameId={game.slug}
        src={game.url}
        title={game.title}
        orientation={game.orientation}
        mode={mode}
        customSeed={customSeed}
        onExit={exit}
        onOver={setResult}
        onScore={setRank}
      />

      <Danmaku gameId={game.slug} />

      {result !== null && (
        <div className="result">
          <div>
            <p className="result__label">本局得分</p>
            <p className="result__score">{result.score}</p>
          </div>
          <div className="result__meta">
            <span>用时 {(result.durationMs / 1000).toFixed(1)}s</span>
            <span>输入 {INPUT_MODE_LABEL[result.inputMode]}</span>
            <span>{result.completed ? "已结算" : "提前退出"}</span>
          </div>
          <div className="result__actions">
            <button type="button" className="primary" onClick={replay}>
              再来一局
            </button>
            <button type="button" onClick={exit}>
              返回详情
            </button>
          </div>
        </div>
      )}

      {result !== null && (
        <ShareCard
          gameTitle={game.title}
          score={result.score}
          rank={rank}
          inputMode={result.inputMode}
        />
      )}

      {result !== null && mode !== "custom" && (
        <Leaderboard
          gameId={game.slug}
          inputModes={game.inputModes}
          mode={mode}
          date={mode === "daily" ? utcDateString() : undefined}
          refreshKey={result.score}
        />
      )}
    </section>
  );
}
