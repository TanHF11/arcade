import { DEFAULT_INPUT_MAP } from "@arcade/input";
import { ACTIONS, PROTOCOL_VERSION } from "@arcade/shared";
import { useState } from "react";

import { GameFrame } from "./components/GameFrame";

const mappedActionCount = Object.keys(DEFAULT_INPUT_MAP.actions).length;
const demoGameUrl = import.meta.env.VITE_DEMO_GAME_URL ?? "http://localhost:5174";

export function App() {
  const [playing, setPlaying] = useState(false);

  return (
    <main className="shell">
      <header className="hero">
        <p className="kicker">Web Arcade</p>
        <h1>游戏厅 · 骨架已就绪</h1>
        <p className="lede">
          M0-1 ~ M0-3：monorepo、协议库与游戏容器已跑通。下一步实现确定性样板游戏。
        </p>
      </header>

      <section className="grid" aria-label="项目状态">
        <article className="card">
          <span className="card-label">协议版本</span>
          <strong className="card-value">v{PROTOCOL_VERSION}</strong>
          <span className="card-hint">game-integration-spec.md</span>
        </article>
        <article className="card">
          <span className="card-label">标准动作</span>
          <strong className="card-value">{ACTIONS.length}</strong>
          <span className="card-hint">键鼠 / 触屏 / 手柄共用</span>
        </article>
        <article className="card">
          <span className="card-label">默认键位映射</span>
          <strong className="card-value">{mappedActionCount}</strong>
          <span className="card-hint">可在玩家侧覆盖</span>
        </article>
      </section>

      <section className="playground">
        <div className="playground__head">
          <div>
            <h2>样板游戏</h2>
            <p>容器：沙箱 iframe、握手、自动聚焦、看门狗、全屏、重试。</p>
          </div>
          {!playing && (
            <button type="button" className="primary" onClick={() => setPlaying(true)}>
              启动样板游戏
            </button>
          )}
        </div>

        {playing ? (
          <GameFrame
            src={demoGameUrl}
            title="Demo Game"
            onExit={() => setPlaying(false)}
          />
        ) : (
          <p className="hint">
            先运行 <code>npm run dev:game</code>，再点击启动。
          </p>
        )}
      </section>

      <footer className="footer">
        <code>npm run dev:game</code> 启动样板游戏 · <code>npm run check</code> 验证全链路
      </footer>
    </main>
  );
}
