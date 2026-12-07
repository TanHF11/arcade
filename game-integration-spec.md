# 游戏接入规范（Game Integration Spec）v0.1

> 版本：v0.1 ｜ 更新：2026-12-07 ｜ 状态：草案（M0 落地时冻结为 v1.0）
> 关联文档：`游戏厅实现清单.md`（本规范是其第六章的展开）
> 读者：游戏开发者、主站前端、后端、测试
> 目标：**新游戏按本规范接入，主站零改动。**

---

## 0. 术语与约定

| 术语 | 含义 |
|---|---|
| 主站 / Host | 外层游戏厅网站，提供容器、账号、存档、排行榜 |
| 游戏 / Game | 运行在 iframe 内的独立页面 |
| 桥 / Bridge | 主站与游戏之间的 `postMessage` 通信层 |
| 动作 / Action | 抽象输入语义（左/右/跳/攻击…），与具体键位解耦 |
| 局 / Run | 一次从开始到结束的游玩记录，有唯一 `runId` |
| 种子 / Seed | 确定性随机数种子，用于每日挑战与回放 |
| 确定性 | 相同种子 + 相同输入日志 + 相同版本 ⇒ 相同结果 |

- 本文中 `MUST` = 必须，`SHOULD` = 建议，`MAY` = 可选。
- 消息类型统一前缀：`game:*` 为游戏→主站，`host:*` 为主站→游戏。
- 版本号采用 `major.minor`；破坏性变更升 `major`。

---

## 1. 架构概览

```
┌──────────────────────── 主站 (Host) ────────────────────────┐
│  账号 / 存档服务 / 排行榜 / 埋点 / 后台                      │
│        ▲                ▲                ▲                  │
│        └────────────┐   │   ┌────────────┘                  │
│                 ┌───┴───▼───┴───┐                           │
│                 │  Bridge(JS)   │  容器 / 输入 / 焦点管理    │
│                 └───────┬───────┘                           │
│                         │ postMessage (origin + schema 校验)│
│                 ┌───────▼───────────────────────────┐       │
│                 │  <iframe> 游戏 (独立子域/沙箱)     │       │
│                 │  引擎 + 逻辑 + 渲染 + 输入读取      │       │
│                 └───────────────────────────────────┘       │
└─────────────────────────────────────────────────────────────┘
```

**职责边界**

- 游戏**负责**：渲染、逻辑、手感、读取原始输入、按动作消费、记录回放输入、在结束时上报。
- 主站**负责**：身份、存档持久化、分数校验与分榜、种子下发、成就/币发放、错误收集、容器生命周期。
- 游戏**不得**：直接访问主站后端 API、直接读写 localStorage 作为正式存档、自行决定榜单规则、自行生成挑战种子。

---

## 2. 目录结构与部署

```
games/
  {slug}/
    index.html            # 入口，必须可独立打开（降级为单机可玩）
    manifest.json         # 能力声明（也可由主站后台配置）
    assets/               # 静态资源，带 hash
    ...
```

- 每款游戏 **MUST** 部署在独立路径，**SHOULD** 部署在独立子域（如 `games.example.com`）以便与主站隔离。
- 资源路径 **MUST** 使用相对路径或 CDN 绝对路径，禁止写死主站路由。
- 游戏 **MAY** 在非 iframe 环境（直接打开）下以单机模式运行，但排行榜/存档相关按钮需隐藏或降级。

---

## 3. 加载与握手时序

```
Host                         Game
 │  create iframe(src, 沙箱属性) │
 │────────────────────────────▶│
 │                             │ 资源加载
 │          game:ready         │
 │◀────────────────────────────│  {gameId, version, capabilities}
 │  (校验 origin / 版本 / 能力)  │
 │          host:init          │
 │────────────────────────────▶│  {runId, player, inputMap, save, seed, config}
 │                             │ 初始化完成
 │          game:start         │
 │◀────────────────────────────│  {mode}
 │        (玩家真正开始)         │
 │                             │ ……游玩……
 │          game:over          │
 │◀────────────────────────────│  {score, durationMs, inputMode}
 │          game:score         │
 │◀────────────────────────────│  {runToken, score, ...}
 │          host:score:ok      │
 │────────────────────────────▶│
```

**步骤说明**

1. 主站创建 iframe，URL 仅携带 `slug` 与 `locale`，**不携带 token**（避免经 referrer 泄露）。
2. 游戏资源就绪后发送 `game:ready`；主站校验 `origin`、`gameId`、协议版本与能力。
3. 主站回 `host:init`，下发身份、输入映射、存档、种子、配置。
4. 玩家点击开始后游戏发 `game:start`；主站据此计时、触发任务。
5. 结束时游戏发 `game:over`，随后提交 `game:score`（带 `runToken`）。
6. 主站校验后回执 `host:score:ok` / `host:score:rejected`。

**超时**：`game:ready` 应在 iframe 加载后 10s 内到达，否则主站显示「加载失败，重试」。

---

## 4. 消息协议

### 4.1 信封

所有消息 **MUST** 使用统一信封：

```ts
interface Envelope<T = unknown> {
  v: 1;              // 协议版本
  id: string;        // UUID，用于请求/响应配对
  type: string;      // "game:ready" / "host:init" ...
  ts: number;        // Date.now()
  replyTo?: string;  // 响应消息填写被响应请求的 id
  payload: T;
}
```

### 4.2 校验规则

- 双方 **MUST** 校验 `event.origin` 是否在白名单内，不匹配直接丢弃。
- **MUST** 校验 `event.source` 是否为预期窗口（主站侧校验 `iframe.contentWindow`）。
- **MUST** 校验 `v` 与 `type`，未知类型丢弃并记录。
- **MUST** 校验 `payload` 结构（可用 zod/io-ts/手写 guard）。
- **SHOULD** 限流：单方向 ≤ 30 条/秒；超限丢弃并告警。
- **MUST** 对请求类消息在超时（默认 5s）后返回失败或重试。

### 4.3 错误消息

```json
{
  "v": 1, "id": "…", "type": "game:error", "ts": 0,
  "payload": { "code": "ASSET_LOAD_FAILED", "message": "sprite.png 404", "fatal": true }
}
```

- 错误码使用大写下划线，游戏侧维护枚举。
- `fatal: true` 表示无法继续，主站展示降级页并提供「重试 / 退出」。

---

## 5. 能力声明（capabilities）

`game:ready` 的 payload：

```ts
interface Capabilities {
  gameId: string;
  version: string;              // 游戏版本，语义化
  engine: string;               // "phaser@3" / "custom" ...
  inputModes: Array<"keyboard" | "mouse" | "touch" | "gamepad">;
  players: number;              // 支持人数（v1 仅 1）
  supportsPause: boolean;
  supportsSave: boolean;
  supportsReplay: boolean;
  deterministic: boolean;       // 是否满足确定性要求
  canvas: { width: number; height: number; aspect: string };
}
```

- `deterministic === false` 的游戏 **MUST NOT** 参与每日挑战与回放榜。
- 主站按 `inputModes` 决定是否展示手柄/触屏入口。

---

## 6. 生命周期事件

| type | 方向 | payload | 说明 |
|---|---|---|---|
| `game:ready` | G→H | `Capabilities` | 资源就绪 |
| `host:init` | H→G | `InitPayload` | 下发上下文 |
| `host:init:ack` | G→H | `{ ok: boolean }` | 初始化确认 |
| `game:start` | G→H | `{ mode: "normal" \| "daily" }` | 开始一局 |
| `host:pause` | H→G | `{}` | 主站请求暂停（切后台等） |
| `game:paused` | G→H | `{ reason }` | 已暂停 |
| `host:resume` | H→G | `{}` | 恢复 |
| `game:resume` | G→H | `{}` | 已恢复 |
| `game:over` | G→H | `OverPayload` | 一局结束 |
| `game:score` | G→H | `ScorePayload` | 提交分数 |
| `host:score:ok` | H→G | `{ rank?, best? }` | 分数接受 |
| `host:score:rejected` | H→G | `{ reason }` | 分数拒绝 |
| `game:heartbeat` | G→H | `{ fps? }` | 心跳，默认 2s |
| `game:exit` | G→H | `{ reason }` | 主动退出回大厅 |
| `game:error` | G→H | `ErrorPayload` | 错误上报 |
| `game:toast` | G→H | `{ text, kind }` | 轻提示（成就/币） |

**`InitPayload`**

```ts
interface InitPayload {
  runId: string;                // 本局唯一 id（服务端生成）
  runToken: string;             // 提交分数用的一次性令牌
  mode: "normal" | "daily";
  seed: number;                 // daily 模式为服务端下发；normal 可为随机
  player: { id: string; nickname: string; isGuest: boolean };
  inputMap: InputMap;           // 动作→物理输入映射
  save: SaveData | null;        // 该槽位最新存档
  config: { locale: string; reducedMotion: boolean; volume: number };
}
```

**`OverPayload`**

```ts
interface OverPayload {
  runId: string;
  score: number;
  durationMs: number;
  inputMode: "keyboard" | "mouse" | "touch" | "gamepad";
  completed: boolean;           // 是否正常结束（非中途退出）
  stats?: Record<string, number>;
}
```

---

## 7. 输入协议

### 7.1 动作集

v1 标准动作（**SHOULD** 覆盖，**MAY** 扩展自定义动作）：

```
confirm / cancel / pause
up / down / left / right
jump / attack / special / dash
menu / restart
```

### 7.2 映射下发

```ts
interface InputMap {
  actions: Record<string, {
    keys: string[];        // KeyboardEvent.code，如 ["KeyW", "ArrowUp"]
    gamepad?: { button?: number[]; axis?: { index: number; dir: 1 | -1 }[] };
    touch?: { zone: "left" | "right" | "bottom" }[];
  }>;
  deadzone: number;        // 0–1
}
```

- 主站把「玩家自定义键位」合并进 `inputMap` 后下发。
- 游戏 **MUST NOT** 写死键位，只能读动作。
- 游戏 **SHOULD** 在设置页展示动作名而非物理键名。

### 7.3 输入读取

- 推荐由**游戏的输入 SDK**直接读取原始输入（键盘 / `navigator.getGamepads()` / 触屏），再按 `inputMap` 归一到动作。
  - 优点：零 postMessage 延迟，手势自然。
  - 键盘事件要求 iframe 已获得焦点（见 §12）。
- 主站渲染的**触屏虚拟按键**通过 `game:action` 发送离散动作：

```json
{ "v":1, "id":"…", "type":"game:action", "ts":0,
  "payload": { "action":"jump", "phase":"down" } }
```

- 手柄：游戏侧轮询，做死区与按钮边沿检测；非标准 mapping 使用预设表。

### 7.4 输入方式上报

一局结束上报 `inputMode`。若一局内切换过输入方式，**SHOULD** 采用「最后 60 秒内主要输入方式」。

---

## 8. 存档协议

### 8.1 数据结构

```ts
interface SaveData {
  slot: string;            // 默认 "default"
  schemaVersion: number;   // 整数，游戏自管
  data: unknown;           // 任意 JSON，MUST ≤ 64KB
  updatedAt: number;
}
```

### 8.2 流程

1. `host:init` 携带 `save`（无则 `null`）。
2. 游戏解析；若 `schemaVersion` 低于当前，游戏自行迁移后回写。
3. 需要保存时游戏发 `game:save`：

```json
{ "v":1, "id":"…", "type":"game:save", "ts":0,
  "payload": { "slot":"default", "schemaVersion":2, "data": { } } }
```

4. 主站回 `host:save:ok` / `host:save:error`（含 `code`）。

### 8.3 约束

- 单槽 ≤ 64KB；超限拒绝并回 `SAVE_TOO_LARGE`。
- 存档 **MUST NOT** 存放可信度要求高的数据（如金币余额），此类数据归主站。
- 主站保存时保留上一版本备份，用于回滚。
- 冲突策略由主站实现（`updatedAt` + `deviceId`，v1 可 last-write-wins + 备份）。

---

## 9. 排行榜与分数提交

### 9.1 提交

```json
{
  "v":1, "id":"…", "type":"game:score", "ts":0,
  "payload": {
    "runId": "…", "runToken": "…",
    "score": 12345, "durationMs": 92000,
    "inputMode": "gamepad", "seed": 987654
  }
}
```

### 9.2 主站校验（服务端）

- `runToken` 有效、未使用、未过期（建议 10 分钟）。
- `runId` 与 token 绑定，分数只接受一次。
- `durationMs` 与分数在合理区间（防秒刷）。
- 提交频率限制（如每用户每游戏 10 次/分钟）。
- 超阈值分数标记 `flagged`，进入待审，不直接进榜。
- 榜单按 `inputMode` 分榜，`daily` 模式按 `seed + date(UTC)` 分组。

### 9.3 现实预期

浏览器端算分无法完全防作弊。规范只保证**尽力而为**：token + 区间 + 限流 + 异常标记；只对 Top N 要求上传回放供人工/服务端抽检。

---

## 10. 回放协议

### 10.1 录制

- 游戏 **MUST** 使用固定时间步，按 tick 记录**输入动作**（不记录画面）。
- 记录格式：

```ts
interface Replay {
  version: number;         // 游戏版本
  seed: number;
  tickRate: number;        // 如 60
  totalTicks: number;
  inputLog: Array<{ tick: number; actions: Array<{ a: string; p: "down" | "up" }> }>;
  result: { score: number; checksum: string };
}
```

### 10.2 上传

- 触发条件：Top N、每日挑战、用户主动分享。
- 传输：`game:replay` 携带压缩后的 base64（`CompressionStream('gzip')` 或 JSON 直接传）。
- 大小上限 512KB（输入日志通常远小于此）。

### 10.3 回放

- 主站通过 `host:replayPlay` 下发 Replay，游戏以「无输入、按日志注入」模式重演。
- 结果 `checksum` 与原始结果不一致 ⇒ 标记异常。

---

## 11. 每日挑战

- 种子由**服务端**按 `hash(dateUTC + gameId)` 生成，随 `host:init` 下发。
- 日期以 **UTC 00:00** 为界；展示层可换算本地时区。
- 游戏 **MUST** 在 `daily` 模式下完全由种子决定关卡与随机，禁止使用 `Math.random()` 或时间相关的非确定逻辑。
- 版本不一致的两次挑战不可比：主站记录 `gameVersion`，同日不同版本的结果分榜或标注。

---

## 12. 容器与权限

### 12.1 iframe 属性（推荐配置）

```html
<iframe
  src="https://games.example.com/{slug}/index.html?locale=zh-CN"
  sandbox="allow-scripts allow-pointer-lock allow-modals"
  allow="fullscreen; gamepad"
  allowfullscreen
  referrerpolicy="no-referrer"
  loading="lazy"
  title="游戏名称">
</iframe>
```

要点：

- **不要**同时开 `allow-scripts` 与 `allow-same-origin`（除非游戏与主站同源且接受风险）；跨域子域时可只给 `allow-scripts`，得到不透明源（opaque origin），隔离更强。
- 若游戏需要 `localStorage` 做临时缓存，可开 `allow-same-origin`，但正式存档仍走 Bridge。
- 指针锁：sandbox 加 `allow-pointer-lock`。
- 全屏：`allowfullscreen` + `allow="fullscreen"`。
- 手柄：跨域 iframe 内 Gamepad API 受 Permissions Policy `gamepad` 控制，**MUST** 加 `allow="gamepad"`。
- `allow-modals` 仅在游戏需要 `alert/confirm` 时添加，**SHOULD** 避免。

### 12.2 游戏页 CSP（建议）

```
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'wasm-unsafe-eval';
  img-src 'self' data: blob: https://cdn.example.com;
  media-src 'self' https://cdn.example.com;
  connect-src 'self' https://cdn.example.com;
  frame-ancestors https://www.example.com;
```

- 禁止游戏自行 `fetch` 主站后端；需要的数据一律经 Bridge 获取。
- `frame-ancestors` 限制仅允许主站嵌入。

### 12.3 焦点与键盘

- 主站进入游戏后 **MUST** 聚焦 iframe（`iframe.focus()`），否则键盘事件收不到。
- 游戏内点击画布后 **SHOULD** 再次确保焦点。
- `Esc` 用于退出全屏/释放指针锁；游戏 **MUST NOT** 拦截 `Esc` 导致无法退出。
- 主站提供「退出游戏」按钮，始终可点（全屏时可用悬浮层）。

### 12.4 看门狗

- 主站监听 `game:heartbeat`，超过 10s 无心跳 ⇒ 显示「游戏无响应，重试/退出」。
- iframe `onerror` / `unhandledrejection` 通过注入脚本或 Bridge 上报。

---

## 13. 资源与性能预算

| 项 | 预算 | 说明 |
|---|---|---|
| 首屏可操作 | ≤ 3s（4G 中位） | 从点击到可操作 |
| 单游戏首包 | ≤ 5MB（推荐 ≤ 2MB） | 首屏必需资源 |
| 总资源 | ≤ 20MB | 含后续关卡，超出需按需分包 |
| 单次 postMessage | ≤ 64KB | 回放分片传输 |
| 帧率 | ≥ 30fps（目标 60） | 低端移动设备 |

- 资源 **MUST** 走 CDN，文件名带内容 hash 便于长缓存。
- **SHOULD** 提供加载进度（`game:ready` 前可发 `game:progress`）。
- 图片 **SHOULD** 使用 WebP/AVIF；音频按需加载。

---

## 14. 版本与灰度

- 游戏版本语义化：`major.minor.patch`。
- 主站记录 `gameVersion`，用于：回放比对、问题定位、回滚。
- 支持按版本灰度（如 10% 流量）、单游戏下架、一键回滚到上一版本。
- 破坏性协议变更 **MUST** 升 `major` 并保持旧版本兼容至少一个迭代。

---

## 15. 错误与降级

| 场景 | 行为 |
|---|---|
| 资源加载失败 | 游戏发 `game:error(fatal)`，主站展示重试 |
| 初始化失败 | 同上；主站可尝试降级为非挑战模式 |
| 心跳丢失 | 主站看门狗提示重试/退出 |
| 分数被拒 | 主站提示「本局成绩未记录」，不影响退出 |
| 存档写失败 | 提示本地暂存，下次重试；不阻塞游戏 |
| 不支持的能力 | 主站隐藏对应入口（如无手柄则隐藏手柄提示） |

降级原则：**任何非核心失败都不应导致主站崩溃或玩家卡死。**

---

## 16. 安全要求

- 游戏 **MUST NOT** 直接访问主站 Cookie / 后端 API。
- Bridge **MUST** 校验 `origin` 与 `source`，并对 payload 做结构校验。
- 存档、分数、回放均视为**不可信输入**，服务端必须校验。
- 游戏 **SHOULD** 避免 `eval` / 动态执行远端代码；如需 WASM，源与哈希需登记。
- 第三方依赖 **MUST** 锁定版本并记录许可证。

---

## 17. 接入检查清单（提交审核前逐条勾选）

### 基础（L1 可玩）
- [ ] 可在 iframe 内独立运行，无主站路由依赖
- [ ] `game:ready` 携带正确的 `gameId` / `version` / `capabilities`
- [ ] 校验并处理 `host:init`
- [ ] 发 `game:start` / `game:over`
- [ ] 键盘事件在聚焦后正常
- [ ] 首包 ≤ 5MB，首屏可操作 ≤ 3s
- [ ] 提供加载态与错误态

### 数据（L2 存档 + 分数）
- [ ] 存档 schema 带 `schemaVersion` 且 ≤ 64KB
- [ ] 正确处理 `save` 为 `null` / 旧版本迁移
- [ ] 提交分数带 `runToken`
- [ ] 上报准确的 `inputMode`
- [ ] 无存档/无网络时仍可单机游玩

### 高级（L3 回放 + 每日挑战）
- [ ] 固定时间步 + 种子化随机，`deterministic: true`
- [ ] 按 tick 记录输入日志
- [ ] 支持 `host:replayPlay` 重演
- [ ] `daily` 模式完全由种子决定
- [ ] 心跳 `game:heartbeat` 正常

### 安全与体验
- [ ] 不直接请求主站后端
- [ ] `Esc` 可退出全屏/指针锁
- [ ] 手柄热插拔不崩溃，无手柄自动回退
- [ ] 移动端触屏可玩或明确声明不支持

---

## 18. 最小接入示例

### 18.1 游戏侧 Bridge 骨架（TypeScript）

```ts
type Handler = (payload: any) => void;

export class GameBridge {
  private hostOrigin: string;
  private handlers = new Map<string, Handler>();
  private seq = 0;
  private pending = new Map<string, { resolve: (v: any) => void; reject: (e: any) => void }>();
  private runToken = "";
  private runId = "";

  constructor(hostOrigin: string) {
    this.hostOrigin = hostOrigin;
    window.addEventListener("message", this.onMessage);
    // 兼容直接打开（非 iframe）时的单机模式
    if (window.parent === window) this.hostOrigin = "";
  }

  private onMessage = (e: MessageEvent) => {
    if (this.hostOrigin && e.origin !== this.hostOrigin) return;
    const msg = e.data;
    if (!msg || msg.v !== 1 || typeof msg.type !== "string") return;

    if (msg.replyTo) {
      const p = this.pending.get(msg.replyTo);
      if (p) { this.pending.delete(msg.replyTo); p.resolve(msg); }
      return;
    }
    this.handlers.get(msg.type)?.(msg.payload);
  };

  on(type: string, fn: Handler) { this.handlers.set(type, fn); }

  send(type: string, payload: unknown): Promise<any> {
    const id = crypto.randomUUID();
    const env = { v: 1, id, type, ts: Date.now(), payload };
    window.parent.postMessage(env, this.hostOrigin || "*");
    if (type.startsWith("host:")) return Promise.resolve(env);
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      setTimeout(() => { if (this.pending.delete(id)) reject(new Error("timeout")); }, 5000);
    });
  }
}
```

### 18.2 接入流程

```ts
const bridge = new GameBridge("https://www.example.com");
let seed = Date.now() >>> 0;

bridge.on("host:init", (init) => {
  seed = init.seed;
  bridge.runToken = init.runToken;
  bridge.runId = init.runId;
  initGame({ seed, save: init.save, inputMap: init.inputMap });
  bridge.send("host:init:ack", { ok: true });
});

bridge.on("host:pause", () => { pause(); bridge.send("game:paused", { reason: "host" }); });
bridge.on("host:resume", () => { resume(); bridge.send("game:resume", {}); });

async function boot() {
  await bridge.send("game:ready", {
    gameId: "neon-runner", version: "1.0.0", engine: "phaser@3",
    inputModes: ["keyboard", "gamepad", "touch"], players: 1,
    supportsPause: true, supportsSave: true, supportsReplay: true,
    deterministic: true, canvas: { width: 960, height: 540, aspect: "16:9" },
  });
}

async function onGameOver(score: number) {
  await bridge.send("game:over", {
    runId: bridge.runId, score, durationMs: elapsed(),
    inputMode: currentInputMode(), completed: true,
  });
  const res = await bridge.send("game:score", {
    runId: bridge.runId, runToken: bridge.runToken,
    score, durationMs: elapsed(), inputMode: currentInputMode(), seed,
  });
  // res.type === "host:score:ok" | "host:score:rejected"
}

function onSave(data: unknown, schemaVersion: number) {
  bridge.send("game:save", { slot: "default", schemaVersion, data });
}

function heartbeat() {
  bridge.send("game:heartbeat", { fps: currentFps() });
}
setInterval(heartbeat, 2000);
```

---

## 附录 A：消息类型定义（TypeScript）

```ts
// 主站管理、游戏侧参考
export type InputMode = "keyboard" | "mouse" | "touch" | "gamepad";

export interface Envelope<T = unknown> {
  v: 1; id: string; type: string; ts: number; replyTo?: string; payload: T;
}

export interface Capabilities {
  gameId: string; version: string; engine: string;
  inputModes: InputMode[]; players: number;
  supportsPause: boolean; supportsSave: boolean; supportsReplay: boolean;
  deterministic: boolean;
  canvas: { width: number; height: number; aspect: string };
}

export interface InitPayload {
  runId: string; runToken: string; mode: "normal" | "daily"; seed: number;
  player: { id: string; nickname: string; isGuest: boolean };
  inputMap: InputMap; save: SaveData | null;
  config: { locale: string; reducedMotion: boolean; volume: number };
}

export interface SaveData { slot: string; schemaVersion: number; data: unknown; updatedAt: number; }

export interface OverPayload {
  runId: string; score: number; durationMs: number;
  inputMode: InputMode; completed: boolean; stats?: Record<string, number>;
}

export interface ScorePayload {
  runId: string; runToken: string; score: number;
  durationMs: number; inputMode: InputMode; seed: number;
}
```

## 附录 B：一致性等级

| 等级 | 要求 | 适用 |
|---|---|---|
| L1 可玩 | 基础事件 + 输入 + 性能 | 所有游戏 |
| L2 存档+分数 | L1 + 存档 + 分数提交 | 绝大多数游戏 |
| L3 回放+挑战 | L2 + 确定性 + 回放 + 每日挑战 | 竞赛类、挑战类游戏 |

上架要求：至少 L1；进入排行榜需 L2；进入每日挑战/回放需 L3。
