import { DEFAULT_INPUT_MAP } from "@arcade/input";
import { ACTIONS, PROTOCOL_VERSION } from "@arcade/shared";

const mappedActionCount = Object.keys(DEFAULT_INPUT_MAP.actions).length;

export function App() {
  return (
    <main className="shell">
      <header className="hero">
        <p className="kicker">Web Arcade</p>
        <h1>游戏厅 · 骨架已就绪</h1>
        <p className="lede">
          M0-1：monorepo、协议类型、输入抽象与构建链路已跑通。下一步接入 Bridge 协议库。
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

      <footer className="footer">
        <code>npm run dev:game</code> 启动样板游戏 · <code>npm run check</code> 验证全链路
      </footer>
    </main>
  );
}
