# AGENTS.md

本文件是 AI 编码代理的项目说明书。**任何任务开始前必须先读本文件**，并遵守其中的约束。

## 1. 项目是什么

浏览器即点即玩的精品小游戏街机厅（Web Arcade）。主站提供大厅、游戏库、容器、账号、存档、排行榜；游戏运行在隔离 iframe 中，通过 Bridge 与主站通信。

**权威文档（先读再动手）：**

| 文档 | 作用 |
|---|---|
| `游戏厅实现清单.md` | 需求、里程碑（M0–M4）、验收标准、风险 |
| `game-integration-spec.md` | 游戏接入协议：消息、输入、存档、排行榜、容器权限 |

冲突时以 `game-integration-spec.md` 的协议为准；排期以清单的里程碑表为准。

## 2. 技术栈（已拍板，勿擅自更换）

- **仓库**：npm workspaces monorepo（不是 pnpm/yarn，勿加 `pnpm-lock.yaml`）
- **语言**：TypeScript 5，`strict: true`，`verbatimModuleSyntax`，禁止 `any`
- **前端**：React 18 + Vite 5
- **测试**：Vitest
- **Lint**：ESLint 9 flat config + typescript-eslint
- **包管理**：npm（Node ≥ 24；API 使用内置 `node:sqlite`）

新增运行时依赖必须先说明理由并获确认；能用现有依赖实现就不要加包。

## 3. 目录结构

```
apps/
  web/            主站（大厅、游戏库、容器）
  game-demo/      样板游戏 NEON DODGE
  game-paddle/    第二款游戏 PADDLE DUEL
  game-snake/     SNAKE
  game-skyhop/    SKY HOP
  game-breakout/  BREAKOUT
  game-2048/      2048
  game-memory/    MEMORY
  game-simon/     SIMON
  game-tetris/    TETRIS
  game-whack/     WHACK
  game-invaders/  SPACE INVADERS
  game-asteroids/ ASTEROIDS
  game-minesweeper/ MINESWEEPER
  game-connect4/  CONNECT FOUR
  game-dino/      DINO RUN
  api/           排行榜 API（Node + SQLite）
packages/
  shared/         共享类型与常量（协议版本、动作集、输入方式）
  bridge/         postMessage 协议：信封、校验、消息类型
  input/          输入抽象：动作映射、键鼠/手柄/触屏 adapter
  game-kit/       确定性工具：固定步长、种子随机、回放录制、校验和
  game-runtime/   游戏侧运行时：握手、心跳、暂停、结果上报
```

- 内部包名统一 `@arcade/*`，包之间用 `"*"` 版本引用（npm workspaces 会链接本地）。
- 包通过 `exports` 直接暴露 `src/index.ts`（源码优先，无需先 build 包）。
- 不要新增顶层目录，除非先更新本文件。

## 4. 常用命令

```bash
npm install          # 安装依赖
npm run dev          # 主站开发服务器（已开放局域网，便于手机调试）
npm run dev:api      # 排行榜 API（:8787）
npm run dev:game     # NEON DODGE（:5174）
npm run dev:paddle   # PADDLE DUEL（:5175）
npm run dev:snake    # SNAKE（:5176）
npm run dev:skyhop   # SKY HOP（:5177）
npm run dev:breakout # BREAKOUT（:5178）
npm run dev:2048     # 2048（:5179）
npm run dev:memory   # MEMORY（:5180）
npm run dev:simon    # SIMON（:5181）
npm run dev:tetris   # TETRIS（:5182）
npm run dev:whack    # WHACK（:5183）
npm run dev:invaders # SPACE INVADERS（:5184）
npm run dev:asteroids # ASTEROIDS（:5185）
npm run dev:minesweeper # MINESWEEPER（:5186）
npm run dev:connect4 # CONNECT FOUR（:5187）
npm run dev:dino     # DINO RUN（:5188）
npm run test         # 跑单测（vitest）
npm run smoke        # 只跑 Bridge 契约冒烟
npm run lint         # eslint
npm run typecheck    # 所有 workspace 的 tsc 检查
npm run build        # 构建所有 app
npm run size         # 检查体积预算（CI 门禁）
npm run build:site   # 组装可部署静态站点到 dist-site/
npm run serve:site   # 本地预览 dist-site/（http://localhost:4173）
npm run check        # lint + typecheck + test + build（提交前必须通过）
```

> npm 11 可能拦截 esbuild 的 postinstall。若构建报错找不到 esbuild，执行：
> `npm install-scripts approve esbuild && npm rebuild esbuild`

## 5. 架构铁律

1. **契约先行**：主站与游戏只通过 `postMessage` 通信，消息必须符合 `game-integration-spec.md` 的信封与类型。
2. **来源校验**：所有消息处理必须校验 `event.origin` 与 `event.source`；未知类型/非法结构直接丢弃。
3. **动作抽象**：游戏只能消费动作（`jump`/`attack`…），不得写死键位；键位由 `InputMap` 决定。
4. **确定性**：参与挑战/回放的游戏必须固定时间步 + 种子化随机 + 记录输入；禁止在逻辑里用 `Math.random()` 或 `Date.now()` 影响结果。
5. **游戏不得直连后端**：账号、存档、分数、币一律经 Bridge 由主站处理。
6. **隔离**：iframe 使用最小权限 sandbox；`allow-scripts` 与 `allow-same-origin` 不要同时开（除非有明确理由并记录）。
7. **存档**：必须带 `schemaVersion`、单槽 ≤ 64KB；存档不可存放可信度要求高的数据（如币余额）。

## 6. 编码约定

- 命名：组件 PascalCase，函数/变量 camelCase，常量 UPPER_SNAKE，类型/接口 PascalCase。
- 导入：类型导入统一用 `import type` / inline `type`（ESLint 会强制）。
- 不要用 `any`；外部输入用 `unknown` + 类型守卫。
- 纯函数优先放在 `packages/*`，副作用（DOM、网络）留在 app 层。
- 提交信息：`<type>(<scope>): <summary>`，如 `feat(bridge): validate envelope origin`。
- 一个任务一个提交；不要顺手重构无关模块。

## 7. 任务工作流

1. 先复述任务、列出 3–5 步计划，确认后再写代码。
2. 只改任务范围内的文件；需要跨模块改动先说明。
3. 写完必须自证：运行 `npm run check`（或相关子命令）并贴出结果。
4. 新增/修改行为必须有测试（`packages/*/src/*.test.ts`）。
5. 完成后更新对应里程碑的 checkbox 与状态。

## 8. 当前进度

- [x] **M0-1 仓库骨架**：workspaces、TS/ESLint/Vitest、三个内部包、两个 app、构建与测试跑通
- [x] M0-2 Bridge 协议库（信封、类型、校验 + 单测）
- [x] M0-3 容器组件（iframe、sandbox、聚焦、看门狗、全屏）
- [x] M0-4 输入抽象层
- [x] M0-5 样板游戏（确定性循环 + 存档 + 上报分数）
- [x] M0-6 主站最小页（握手 → 开局 → 结算）
- [x] M0-7 本地存档 + 埋点骨架
- [x] M0-8 契约冒烟测试

### M1（进行中）

- [x] **M1-1 游戏库增强**：搜索、标签筛选、网格/列表切换、空状态、全局错误监控
- [x] **M1-2 游戏运行时抽包 + 第二款游戏**：`@arcade/game-runtime`、PADDLE DUEL、多游戏构建
- [x] **M1-3 资源懒加载 + 性能预算**：路由级 code splitting、`npm run size` 体积门禁
- [x] **M1-4 基础排行榜**：Node + SQLite API、一次性运行券、分输入方式榜单、前端接入
- [x] **M1-5 移动端触屏控制**：屏幕方向键 / 重开，`inputModes` 含 touch
- [x] **M1-6 内容扩充（第一批）**：SNAKE、SKY HOP
- [x] **M1-7 内容扩充（第二批）**：BREAKOUT、2048、MEMORY、SIMON、TETRIS、WHACK（共 10 款）
- [x] **M1-8 内容扩充（第三批）**：SPACE INVADERS、ASTEROIDS、MINESWEEPER、CONNECT FOUR、DINO RUN（共 15 款）

### M2（进行中）

- [x] **M2-1 账号与会话**：游客自动创建、游客升级注册、登录、Bearer 会话
- [x] **M2-2 云存档**：多端同步、乐观锁冲突检测、写入前备份、64KB 上限
- [x] **M2-3 每日挑战**：服务端 UTC 种子、挑战榜按日期隔离
- [x] **M2-4 好友系统**：按用户名加/删好友、好友分数榜（按游戏 + 输入方式）
- [x] **M2-5 活动任务增强**：局数 / 不同游戏数 / 单局分数条件、进度展示、未完成不可领取

### M3（进行中）

- [x] **M3-1 成就 + 街机币 + 护照**：成就结算、币流水、每日领取、护照页
- [x] **M3-2 轻商店 + 外观**：头像框/主题/机台皮肤购买与装备
- [x] **M3-3 战绩分享卡**：Canvas 生成图片、下载/系统分享
- [x] **M3-4 活动配置**：后台 API 配置活动 + 护照领取
- [x] **M3-5 每日街机日历与街机角**：UTC 日历、双倍币日、街机厅视图、个人街机角

### M4（进行中）

- [x] **M4-1 输入设置与云同步**：手柄预设、死区、震动、键位重绑、`GET/PUT /settings/input`
- [x] **M4-2 手柄状态与徽章**：连接检测、兼容提示、手柄成就、手柄榜（按 inputMode 分榜）
- [x] **M4-3 重点游戏手柄适配验收**：15 款游戏全部接入统一输入层与动作映射；发布前做真机手柄回归

### M5（完成）

- [x] **M5-1 赛季通行证**：赛季经验（对局/每日/不同游戏/最高分）、等级、外观与街机币奖励领取
- [x] **M5-2 幽灵回放**：共享运行时游戏上传输入日志、榜一回放页、`host:replayPlay` 重演（11/15 款）
- [x] **M5-3 公会与周联赛**：创建/加入/退出公会、成员列表、每周公会榜
- [x] **M5-4 异步接力**：用自己最佳分向好友发起目标分接力，好友超过目标自动完成
- [x] **M5-5 派对模式**：2–4 人同屏轮流挑战、回合计分与结算排名
- [x] **M5-6 弹幕互动**：游戏页弹幕列表、发送与轮询，不参与成绩与公平性

> M5 的幽灵回放覆盖 11 款共享运行时游戏；NEON DODGE / PADDLE DUEL / SNAKE / SKY HOP 这 4 款旧游戏暂未迁移到统一回放容器。

### M6（完成）

- [x] **M6-1 全站手柄导航与无障碍**：方向键/A/B 焦点导航、减少动态、高对比、大字号、电视大屏模式
- [x] **M6-2 手机变手柄**：二维码配对、手机触屏方向键/跳跃/攻击、HTTP 轮询转发键盘输入
- [x] **M6-3 社区种子关卡**：创作者发布固定 seed/目标分关卡、挑战次数与点赞、custom 模式独立榜
- [x] **M6-4 猜你喜欢**：基于最近游玩标签的轻量推荐
- [x] **M6-5 接入文档与外设墙**：游戏 SDK 示例、接入要求、键盘/手柄/触屏/手机设备清单

### M7+（待评估）

- 创作者现金分成（需支付渠道）
- 真正同时多人在线 / 观战 / 精彩集锦
- 插件化活动市场与关卡可视化编辑器
- AI 模型导玩 / NPC
- 多实例数据库与横向扩展

详见 `游戏厅实现清单.md`。
