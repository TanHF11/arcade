import { useEffect, useMemo, useState } from "react";

import { GAMES, INPUT_MODE_LABEL } from "../games";
import { analytics } from "../lib/analytics";
import { collectTags, filterGames } from "../lib/filterGames";

export interface LobbyProps {
  onOpen: (slug: string) => void;
}

type ViewMode = "grid" | "list";

export function Lobby({ onOpen }: LobbyProps) {
  const [query, setQuery] = useState("");
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>("grid");

  useEffect(() => {
    analytics.track("library_view");
  }, []);

  const tags = useMemo(() => collectTags(GAMES), []);
  const visible = useMemo(
    () => filterGames(GAMES, query, activeTag),
    [query, activeTag],
  );

  const open = (slug: string): void => {
    analytics.track("game_click", { gameId: slug });
    onOpen(slug);
  };

  const selectTag = (tag: string | null): void => {
    setActiveTag(tag);
    analytics.track("game_filter", { tag: tag ?? "all" });
  };

  return (
    <section className="lobby">
      <header className="hero">
        <p className="kicker">Web Arcade · M1</p>
        <h1>挑一台机台，马上开玩</h1>
        <p className="lede">
          无需下载，点开即玩。按名称、标签筛选，找到你今天想玩的那一台。
        </p>
      </header>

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
