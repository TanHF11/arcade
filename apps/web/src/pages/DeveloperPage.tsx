export interface DeveloperPageProps {
  onBack: () => void;
}

export function DeveloperPage({ onBack }: DeveloperPageProps) {
  return (
    <section className="developer-page">
      <button type="button" className="ghost" onClick={onBack}>
        ← 返回游戏库
      </button>

      <header className="developer-head">
        <p className="kicker">Developers</p>
        <h1>游戏接入</h1>
        <p className="lede">
          通过 Bridge 协议接入主站；游戏只消费动作、读写存档和上报分数，不直接访问后端。
        </p>
      </header>

      <section className="developer-card">
        <h2>最小接入</h2>
        <pre>
          <code>{`import { startArcadeGame } from "@arcade/game-runtime";

startArcadeGame({
  gameId: "my-game",
  canvas: { width: 960, height: 540 },
  create: (seed) => new MyGame(seed),
  render: (ctx, snapshot, meta) => draw(ctx, snapshot, meta.best),
});`}</code>
        </pre>
        <p>
          共享运行时会处理握手、固定步长、输入映射、暂停心跳、存档、回放、结算上报与重开。
        </p>
      </section>

      <section className="developer-card">
        <h2>接入要求</h2>
        <ul>
          <li>固定时间步与种子随机，逻辑中禁止使用 Math.random / Date.now 影响结果。</li>
          <li>只监听动作（jump / attack / left / right…），不写死键位。</li>
          <li>游戏运行在隔离 iframe，不直接请求主站后端。</li>
          <li>存档带 schemaVersion，单槽 ≤ 64KB，不存放币余额等可信数据。</li>
          <li>支持回放的游戏通过 host:replayPlay 重演输入日志。</li>
        </ul>
      </section>

      <section className="developer-card">
        <h2>外设墙</h2>
        <p>标准 Gamepad API 映射下可使用以下设备；发布前仍需做真机回归。</p>
        <div className="peripheral-grid">
          {[
            ["Xbox 手柄", "XInput / 蓝牙", "推荐"],
            ["PlayStation", "DualShock / DualSense", "推荐"],
            ["8BitDo", "蓝牙 / 2.4G", "兼容"],
            ["通用手柄", "标准 mapping", "兼容"],
            ["键盘", "WASD / 方向键", "默认"],
            ["触屏", "屏幕方向键 / 按钮", "移动端"],
            ["手机手柄", "二维码配对", "M6"],
          ].map(([name, detail, badge]) => (
            <article key={name}>
              <strong>{name}</strong>
              <span>{detail}</span>
              <em>{badge}</em>
            </article>
          ))}
        </div>
      </section>

      <section className="developer-card">
        <h2>创作者</h2>
        <p>
          当前开放「社区种子关卡」：选择游戏、指定 seed 与目标分即可发布，玩家会在同一套规则下挑战。
          后续会开放更多游戏参数、模组审核与创作者曝光统计。
        </p>
      </section>
    </section>
  );
}
