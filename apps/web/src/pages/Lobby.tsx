import { useEffect } from "react";

import { GAMES, INPUT_MODE_LABEL } from "../games";
import { analytics } from "../lib/analytics";

export interface LobbyProps {
  onOpen: (slug: string) => void;
}

export function Lobby({ onOpen }: LobbyProps) {
  useEffect(() => {
    analytics.track("library_view");
  }, []);

  const open = (slug: string): void => {
    analytics.track("game_click", { gameId: slug });
    onOpen(slug);
  };

  return (
    <section className="lobby">
      <header className="hero">
        <p className="kicker">Web Arcade · M0-6</p>
        <h1>挑一台机台，马上开玩</h1>
        <p className="lede">
          无需下载，点开即玩。当前是 M0 骨架，游戏库会逐步扩充。
        </p>
      </header>

      <div className="game-grid">
        {GAMES.map((game) => (
          <article className="game-card" key={game.slug}>
            <div
              className="game-card__cover"
              style={{
                background: `radial-gradient(circle at 30% 20%, ${game.accent}33, #0f141c 70%)`,
              }}
            >
              <span>{game.title}</span>
            </div>
            <div className="game-card__body">
              <h2>{game.title}</h2>
              <p>{game.description}</p>
              <div className="badges">
                {game.tags.map((tag) => (
                  <span className="badge" key={tag}>
                    {tag}
                  </span>
                ))}
                {game.inputModes.map((mode) => (
                  <span className="badge badge--muted" key={mode}>
                    {INPUT_MODE_LABEL[mode]}
                  </span>
                ))}
              </div>
              <div className="game-card__footer">
                <span className="meta-line">
                  {game.players} 人 · {game.duration}
                </span>
                <button
                  type="button"
                  className="primary"
                  onClick={() => open(game.slug)}
                >
                  查看
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
