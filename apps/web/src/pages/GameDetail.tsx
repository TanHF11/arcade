import { Leaderboard } from "../components/Leaderboard";
import { INPUT_MODE_LABEL, type GameMeta } from "../games";
import { enterFullscreenWithOrientation, prefersCoarsePointer } from "../lib/orientation";

export interface GameDetailProps {
  game: GameMeta;
  onPlay: () => void;
  onBack: () => void;
}

export function GameDetail({ game, onPlay, onBack }: GameDetailProps) {
  const start = (): void => {
    // 在用户手势内请求全屏并锁定方向；不支持时由容器给出横屏提示。
    if (prefersCoarsePointer()) {
      void enterFullscreenWithOrientation(game.orientation);
    }
    onPlay();
  };

  return (
    <section className="detail">
      <button type="button" className="ghost" onClick={onBack}>
        ← 返回游戏库
      </button>

      <div
        className="detail__hero"
        style={{
          background: `radial-gradient(circle at 30% 20%, ${game.accent}33, #0f141c 70%)`,
        }}
      >
        <span>{game.title}</span>
      </div>

      <h1>{game.title}</h1>
      <p className="lede">{game.description}</p>

      <div className="badges">
        {game.tags.map((tag) => (
          <span className="badge" key={tag}>
            {tag}
          </span>
        ))}
      </div>

      <dl className="meta-grid">
        <div>
          <dt>人数</dt>
          <dd>{game.players} 人</dd>
        </div>
        <div>
          <dt>时长</dt>
          <dd>{game.duration}</dd>
        </div>
        <div>
          <dt>输入</dt>
          <dd>{game.inputModes.map((mode) => INPUT_MODE_LABEL[mode]).join(" / ")}</dd>
        </div>
        <div>
          <dt>画面</dt>
          <dd>{game.orientation === "landscape" ? "横屏" : "竖屏"}</dd>
        </div>
      </dl>

      <h2>操作</h2>
      <ul className="controls">
        {game.controls.map((control) => (
          <li key={control.action}>
            <span>{control.action}</span>
            <code>{control.keys}</code>
          </li>
        ))}
      </ul>

      <Leaderboard gameId={game.slug} inputModes={game.inputModes} />

      <button type="button" className="primary primary--lg" onClick={start}>
        开始游戏
      </button>
    </section>
  );
}
