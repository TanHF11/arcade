import { useEffect, useMemo, useState, type CSSProperties } from "react";

import { DailyCalendar } from "../components/DailyCalendar";
import { GAMES, INPUT_MODE_LABEL } from "../games";
import { analytics } from "../lib/analytics";
import { useCosmetics } from "../lib/cosmetics";
import { collectTags, filterGames } from "../lib/filterGames";
import {
  loadPlayedGames,
  recommendGames,
  recordPlayedGame,
} from "../lib/recommendations";

export interface LobbyProps {
  onOpen: (slug: string) => void;
  onPlayDaily: (slug: string) => void;
}

type ViewMode = "grid" | "list" | "arcade";

export function Lobby({ onOpen, onPlayDaily }: LobbyProps) {
  const [query, setQuery] = useState("");
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>("grid");
  const cosmetics = useCosmetics();
  const [played, setPlayed] = useState<string[]>(loadPlayedGames);

  useEffect(() => {
    analytics.track("library_view");
  }, []);

  const tags = useMemo(() => collectTags(GAMES), []);
  const visible = useMemo(
    () => filterGames(GAMES, query, activeTag),
    [query, activeTag],
  );

  const recommended = useMemo(
    () => recommendGames(GAMES, played, 3),
    [played],
  );

  const open = (slug: string): void => {
    analytics.track("game_click", { gameId: slug });
    recordPlayedGame(slug);
    setPlayed(loadPlayedGames());
    onOpen(slug);
  };

  const selectTag = (tag: string | null): void => {
    setActiveTag(tag);
    analytics.track("game_filter", { tag: tag ?? "all" });
  };

  return (
    <section className="lobby" data-cabinet={cosmetics.cabinet ?? ""}>
      <header className="hero">
        <p className="kicker">Web Arcade · M1</p>
        <h1>挑一台机台，马上开玩</h1>
        <p className="lede">
          无需下载，点开即玩。按名称、标签筛选，找到你今天想玩的那一台。
        </p>
      </header>

      <DailyCalendar onPlayDaily={onPlayDaily} />

      {recommended.length > 0 && (
        <section className="recommendations">
          <div className="recommendations__head">
            <p className="kicker">For You</p>
            <h2>猜你喜欢</h2>
          </div>
          <div className="recommendations__list">
            {recommended.map((game) => (
              <button
                type="button"
                className="recommendation"
                key={game.slug}
                onClick={() => open(game.slug)}
                style={{ borderColor: `${game.accent}55` }}
              >
                <span>{game.title}</span>
                <small>{game.tags.join(" · ")}</small>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="library-toolbar">
        <input
          type="search"
          className="search"
          placeholder="搜索游戏、标签…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="搜索游戏"
        />

        <div className="tag-filter" role="group" aria-label="标签筛选">
          <button
            type="button"
            className={`tag-chip ${activeTag === null ? "tag-chip--active" : ""}`}
            aria-pressed={activeTag === null}
            onClick={() => selectTag(null)}
          >
            全部
          </button>
          {tags.map((tag) => (
            <button
              key={tag}
              type="button"
              className={`tag-chip ${activeTag === tag ? "tag-chip--active" : ""}`}
              aria-pressed={activeTag === tag}
              onClick={() => selectTag(tag)}
            >
              {tag}
            </button>
          ))}
        </div>

        <div className="view-toggle" role="group" aria-label="视图切换">
          <button
            type="button"
            aria-pressed={view === "grid"}
            onClick={() => setView("grid")}
          >
            网格
          </button>
          <button
            type="button"
            aria-pressed={view === "arcade"}
            onClick={() => setView("arcade")}
          >
            街机厅
          </button>
          <button
            type="button"
            aria-pressed={view === "list"}
            onClick={() => setView("list")}
          >
            列表
          </button>
        </div>
      </div>

      <p className="library-count">共 {visible.length} 款</p>

      {visible.length === 0 ? (
        <p className="empty">没有匹配的游戏，换个关键词或标签试试。</p>
      ) : view === "arcade" ? (
        <div className="arcade-hall">
          {visible.map((game) => (
            <button
              type="button"
              className="arcade-cabinet"
              key={game.slug}
              onClick={() => open(game.slug)}
              style={{ "--cabinet-accent": game.accent } as CSSProperties}
            >
              <span className="arcade-cabinet__marquee">{game.title}</span>
              <span
                className="arcade-cabinet__screen"
                style={{
                  background: `radial-gradient(circle at 40% 20%, ${game.accent}44, #05070b 72%)`,
                }}
              >
                <span className="arcade-cabinet__screen-title">
                  {game.title}
                </span>
                <span className="arcade-cabinet__screen-meta">
                  {game.tags.join(" · ")}
                </span>
              </span>
              <span className="arcade-cabinet__panel">
                <span className="arcade-cabinet__stick" />
                <span className="arcade-cabinet__buttons">
                  <i />
                  <i />
                  <i />
                </span>
              </span>
              <span className="arcade-cabinet__cta">投币开始 →</span>
            </button>
          ))}
        </div>
      ) : (
        <div className={`game-grid ${view === "list" ? "game-grid--list" : ""}`}>
          {visible.map((game) => (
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
      )}
    </section>
  );
}
