import { Leaderboard } from "../components/Leaderboard";
import { INPUT_MODE_LABEL, supportsReplay, type GameMeta } from "../games";
import { utcDateString } from "../lib/daily";
import { useGamepadStatus } from "../lib/gamepad";
import { enterFullscreenWithOrientation, prefersCoarsePointer } from "../lib/orientation";

export interface GameDetailProps {
  game: GameMeta;
  onPlay: () => void;
  onDaily: () => void;
  onReplay: () => void;
  onBack: () => void;
}

export function GameDetail({ game, onPlay, onDaily, onReplay, onBack }: GameDetailProps) {
  const gamepad = useGamepadStatus();

  const start = (): void => {
    // 在用户手势内请求全屏并锁定方向；不支持时由容器给出横屏提示。
    if (prefersCoarsePointer()) {
      void enterFullscreenWithOrientation(game.orientation);
    }
    onPlay();
  };

  const startDaily = (): void => {
    if (prefersCoarsePointer()) {
      void enterFullscreenWithOrientation(game.orientation);
    }
    onDaily();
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

      {gamepad.connected > 0 && (
        <p className="gamepad-hint">
          已连接 {gamepad.connected} 个手柄 · 推荐有线 / 2.4G，蓝牙延迟可能影响手感
        </p>
      )}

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

      <section className="daily-card">
        <div>
          <h2>每日挑战</h2>
          <p>
            固定种子 · {utcDateString()}（UTC）· 同日成绩可比
          </p>
        </div>
        <button type="button" className="primary" onClick={startDaily}>
          开始挑战
        </button>
      </section>

      <Leaderboard gameId={game.slug} inputModes={game.inputModes} />

      {supportsReplay(game.slug) && (
        <section className="replay-card">
          <div>
            <h2>幽灵回放</h2>
            <p>观看当前榜一的确定性输入日志重演。</p>
          </div>
          <button type="button" onClick={onReplay}>
            观看榜一回放
          </button>
        </section>
      )}

      <button type="button" className="primary primary--lg" onClick={start}>
        开始游戏
      </button>
    </section>
  );
}
