import type { OverPayload } from "@arcade/bridge";
import { useState } from "react";

import { GameFrame } from "../components/GameFrame";
import { INPUT_MODE_LABEL, type GameMeta } from "../games";

export interface PlayProps {
  game: GameMeta;
  onBack: () => void;
}

export function Play({ game, onBack }: PlayProps) {
  const [result, setResult] = useState<OverPayload | null>(null);
  const [playKey, setPlayKey] = useState(0);

  const replay = (): void => {
    setResult(null);
    setPlayKey((key) => key + 1);
  };

  return (
    <section className="play">
      <div className="play__head">
        <button type="button" className="ghost" onClick={onBack}>
          ← 返回详情
        </button>
        <h1>{game.title}</h1>
      </div>

      <GameFrame
        key={playKey}
        src={game.url}
        title={game.title}
        onExit={onBack}
        onOver={setResult}
      />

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
            <button type="button" onClick={onBack}>
              返回详情
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
