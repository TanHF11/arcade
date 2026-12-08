import type { OverPayload } from "@arcade/bridge";
import { useState } from "react";

import { GameFrame } from "../components/GameFrame";
import { GAMES, findGame } from "../games";

export interface PartyPageProps {
  onBack: () => void;
}

type Stage = "setup" | "playing" | "done";

export function PartyPage({ onBack }: PartyPageProps) {
  const [stage, setStage] = useState<Stage>("setup");
  const [gameSlug, setGameSlug] = useState(GAMES[0]?.slug ?? "");
  const [playerCount, setPlayerCount] = useState(2);
  const [scores, setScores] = useState<Array<number | null>>([]);
  const [current, setCurrent] = useState(0);
  const [roundScore, setRoundScore] = useState<OverPayload | null>(null);
  const [playKey, setPlayKey] = useState(0);

  const game = findGame(gameSlug);

  const start = (): void => {
    setScores(Array.from({ length: playerCount }, () => null));
    setCurrent(0);
    setRoundScore(null);
    setPlayKey((key) => key + 1);
    setStage("playing");
  };

  const finishTurn = (): void => {
    if (roundScore === null) {
      return;
    }
    const nextScores = [...scores];
    nextScores[current] = roundScore.score;
    setScores(nextScores);
    setRoundScore(null);
    if (current + 1 >= playerCount) {
      setStage("done");
    } else {
      setCurrent((index) => index + 1);
      setPlayKey((key) => key + 1);
    }
  };

  const ranking = scores
    .map((score, index) => ({ player: index + 1, score: score ?? 0 }))
    .sort((a, b) => b.score - a.score);

  return (
    <section className="party-page">
      <button type="button" className="ghost" onClick={onBack}>
        ← 返回游戏库
      </button>

      <header className="party-head">
        <p className="kicker">Party Mode</p>
        <h1>派对模式</h1>
        <p className="lede">
          2–4 人同屏轮流挑战同一台机台，分数最高者获胜。
        </p>
      </header>

      {stage === "setup" && (
        <section className="party-setup">
          <label>
            选择游戏
            <select
              value={gameSlug}
              onChange={(event) => setGameSlug(event.target.value)}
            >
              {GAMES.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          <div className="party-players">
            <span>玩家人数</span>
            {[2, 3, 4].map((count) => (
              <button
                key={count}
                type="button"
                aria-pressed={playerCount === count}
                className={playerCount === count ? "primary" : ""}
                onClick={() => setPlayerCount(count)}
              >
                {count} 人
              </button>
            ))}
          </div>
          <button
            type="button"
            className="primary primary--lg"
            disabled={game === undefined}
            onClick={start}
          >
            开始派对
          </button>
        </section>
      )}

      {stage === "playing" && game !== undefined && (
        <>
          <div className="party-turn">
            <strong>轮到玩家 {current + 1}</strong>
            <span>
              {scores.map((score, index) => (
                <span key={index}>
                  玩家 {index + 1}: {score ?? "—"}
                </span>
              ))}
            </span>
          </div>

          <GameFrame
            key={playKey}
            gameId={game.slug}
            src={game.url}
            title={game.title}
            orientation={game.orientation}
            mode="normal"
            onExit={onBack}
            onOver={setRoundScore}
          />

          {roundScore !== null && (
            <div className="party-result">
              <p>
                玩家 {current + 1} 本局得分{" "}
                <strong>{roundScore.score}</strong>
              </p>
              <button type="button" className="primary" onClick={finishTurn}>
                {current + 1 >= playerCount ? "查看结果" : "下一位"}
              </button>
            </div>
          )}
        </>
      )}

      {stage === "done" && (
        <section className="party-done">
          <h2>派对结果</h2>
          <ol>
            {ranking.map((entry, index) => (
              <li key={entry.player}>
                <span>#{index + 1}</span>
                <strong>玩家 {entry.player}</strong>
                <span>{entry.score} 分</span>
              </li>
            ))}
          </ol>
          <div className="party-actions">
            <button type="button" className="primary" onClick={start}>
              再来一局
            </button>
            <button type="button" onClick={() => setStage("setup")}>
              换游戏
            </button>
          </div>
        </section>
      )}
    </section>
  );
}
