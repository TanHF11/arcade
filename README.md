# Arcade

浏览器即点即玩的精品小游戏街机厅。主站提供大厅、游戏库、容器、账号、存档与排行榜；每款游戏运行在隔离 iframe 中，通过 Bridge 协议与主站通信。

## 文档

- [游戏厅实现清单](./游戏厅实现清单.md)：需求、里程碑、验收标准、风险
- [游戏接入规范](./game-integration-spec.md)：消息协议、输入、存档、排行榜、容器权限

## 快速开始

> 需要 Node 24+（排行榜 API 使用内置 `node:sqlite`）。

```bash
npm install
npm run dev        # 主站 http://localhost:5173
npm run dev:api    # 排行榜 API http://localhost:8787
npm run dev:game   # NEON DODGE http://localhost:5174
npm run dev:paddle # PADDLE DUEL http://localhost:5175
npm run dev:snake  # SNAKE http://localhost:5176
npm run dev:skyhop # SKY HOP http://localhost:5177
npm run dev:breakout # BREAKOUT http://localhost:5178
npm run dev:2048   # 2048 http://localhost:5179
npm run dev:memory # MEMORY http://localhost:5180
npm run dev:simon  # SIMON http://localhost:5181
npm run dev:tetris # TETRIS http://localhost:5182
npm run dev:whack  # WHACK http://localhost:5183
npm run dev:invaders # SPACE INVADERS http://localhost:5184
npm run dev:asteroids # ASTEROIDS http://localhost:5185
npm run dev:minesweeper # MINESWEEPER http://localhost:5186
npm run dev:connect4 # CONNECT FOUR http://localhost:5187
npm run dev:dino   # DINO RUN http://localhost:5188
```

> 联调多款游戏时，按需启动对应的 `dev:*`；想用排行榜再加 `dev:api`。
>
> 游戏库当前共 15 款：NEON DODGE、PADDLE DUEL、SNAKE、SKY HOP、BREAKOUT、2048、MEMORY、SIMON、TETRIS、WHACK、SPACE INVADERS、ASTEROIDS、MINESWEEPER、CONNECT FOUR、DINO RUN。
>
> 手机调试：开发服务器已开放局域网，手机访问 `http://<电脑局域网IP>:5173` 即可；游戏地址会自动使用同一 hostname。排行榜需要让 API 的 `CORS_ORIGINS` 包含该 origin。

## 常用命令

```bash
npm run check      # lint + typecheck + test + build，提交前必须通过
npm run test       # 单测
npm run smoke      # 只跑 Bridge 契约冒烟
npm run lint       # ESLint
npm run typecheck  # 全仓类型检查
npm run build      # 构建所有 app
npm run size       # 检查体积预算
```

## 构建与部署

```bash
npm run build:site   # 组装主站 + 游戏到 dist-site/
npm run serve:site   # http://localhost:4173 预览
```

- `SITE_BASE=/arcade/` 可把站点部署到子路径（GitHub Pages 项目站点）。
- 线上 API：`https://43.138.129.217/api`（GitHub Pages 与同机站点共用）。
- 同机站点：`https://43.138.129.217/`。
- GitHub Actions：`.github/workflows/ci.yml` 跑检查，`deploy.yml` 部署到 Pages。
- 详细步骤与同源沙箱注意事项见 [DEPLOY.md](./DEPLOY.md)。

## 联调与看门狗验收

```bash
npm run dev        # 主站 http://localhost:5173
npm run dev:api    # 排行榜 API http://localhost:8787
npm run dev:game   # NEON DODGE http://localhost:5174
npm run dev:paddle # PADDLE DUEL http://localhost:5175
npm run dev:snake  # SNAKE http://localhost:5176
npm run dev:skyhop # SKY HOP http://localhost:5177
npm run dev:breakout # BREAKOUT http://localhost:5178
npm run dev:2048   # 2048 http://localhost:5179
npm run dev:memory # MEMORY http://localhost:5180
npm run dev:simon  # SIMON http://localhost:5181
npm run dev:tetris # TETRIS http://localhost:5182
npm run dev:whack  # WHACK http://localhost:5183
npm run dev:invaders # SPACE INVADERS http://localhost:5184
npm run dev:asteroids # ASTEROIDS http://localhost:5185
npm run dev:minesweeper # MINESWEEPER http://localhost:5186
npm run dev:connect4 # CONNECT FOUR http://localhost:5187
npm run dev:dino   # DINO RUN http://localhost:5188
```

打开主站，流程为：**游戏库 → 游戏详情 → 开始游戏 → 结算 → 再来一局 / 返回详情**。

- **正常**：容器状态「运行中」，demo 页面显示「心跳中」。
- **玩法**：样板游戏 `NEON DODGE` —— `WASD/方向键` 移动，躲红块、吃金币；撞到红块结束，按 `R` 重开。得分显示在容器顶栏。
- **输入**：按 `W/A/S/D`、`空格`、`K`，下方「输入」行会实时显示当前动作；接上手柄后可直接识别。
- **看门狗**：在 demo 页面点「暂停心跳」，约 10 秒后主站显示「游戏无响应」，可重试或退出。
- **排行榜**：先启动 `dev:api`；每局开始会向 API 领取一次性运行券，结束后提交分数，详情页与结算页可查看分输入方式榜单。API 未启动时自动降级为本地模式。
- **账号**：API 启动后会自动创建游客身份；顶部可「注册」升级为正式账号，或用「登录」在另一台设备进入同一账号。API 未配置时顶部显示「本地模式」。
- **云存档**：登录/游客状态下存档优先写入云端，换设备登录后自动读取；API 不可用时回退本地 `localStorage`。
- **每日挑战**：游戏详情页「开始挑战」进入；服务端按 UTC 日期 + 游戏生成固定种子，挑战榜按日期独立，同一天成绩可比。
- **每日街机日历**：大厅顶部显示今日推荐机台、今日挑战、双倍币日与下一次双倍币日期；每日登录奖励按 UTC 日历发放 10 或 20 币。
- **街机厅视图**：游戏库支持「网格 / 街机厅 / 列表」三种视图；街机厅把每款游戏呈现为可点击的机台。
- **护照**：顶部「护照」查看等级、成就、街机币与流水；每天可领一次街机币，完成对局会结算成就并发放奖励。
- **商店**：顶部「商店」用街机币购买头像框、主题与机台皮肤，装备后头像边框、页面主题与街机厅机台外观会变化。
- **个人街机角**：护照页展示当前装备的机台皮肤与头像框。
- **赛季通行证**：护照页展示「霓虹季」等级、经验与奖励轨道；对局、每日挑战、不同游戏和最高分都会增加赛季经验，可领取街机币与外观。
- **幽灵回放**：11 款共享运行时游戏会在结算时上传输入日志；详情页「观看榜一回放」用确定性日志重演，不记录画面。
- **公会**：顶部「公会」创建/加入/退出，查看成员和每周公会榜。
- **接力挑战**：好友页用自己最佳分向好友发起目标分，好友在任意一局超过目标即自动完成。
- **派对模式**：顶部「派对」支持 2–4 人同屏轮流挑战，结算排名。
- **弹幕**：游戏页显示最近弹幕，登录后可发送；弹幕不影响成绩和公平性。
- **手柄导航**：方向键移动焦点，A 确认，B 返回；设置页新增减少动态、高对比度、大字号和电视/大屏模式。
- **手机手柄**：游戏页「手机手柄」生成二维码；手机打开链接后用方向键、跳跃、攻击和重开按钮控制当前游戏。
- **社区种子关卡**：顶部「关卡」发布固定 seed / 目标分关卡，支持挑战、点赞和 custom 模式独立榜。
- **猜你喜欢**：大厅根据最近游玩的标签推荐 3 款游戏。
- **开发者接入**：页脚「开发者接入」提供 `startArcadeGame` 示例、接入要求与外设墙。
- **分享卡**：结算页生成战绩图片，可下载 PNG 或调用系统分享。
- **活动**：护照页展示当前活动并领取奖励；支持局数、不同游戏数、单局分数三类任务条件与进度，未完成不可领取；后台配置见 `DEPLOY.md`。
- **好友**：顶部「好友」按用户名添加/移除好友，并按游戏 + 输入方式查看好友最高分对比。
- **输入设置**：顶部「设置」可改手柄预设、死区、震动强度与键位；登录后云同步。
- **手柄**：连接后详情页显示提示；10 款游戏均走统一输入层，手柄局数会记入手柄榜与「手柄玩家」成就。
- **触屏**：移动端或触屏设备会显示屏幕方向键与 `R` 键，可直接游玩；排行榜会按「触屏」分榜。
- **方向**：点击「开始游戏」时，触屏设备会尝试进入全屏并按游戏方向锁定（全部游戏均为横屏）；Android Chrome 支持方向锁定，iOS Safari 会显示横屏提示，需手动旋转。
- **存档**：最佳分数写入 `localStorage`（键 `arcade.save:neon-dodge:default`），刷新或重开后仍在。
- **埋点**：开发环境在控制台输出 `[analytics]` 事件（`library_view` / `game_click` / `game_open` / `game_start` / `game_over` / `game_save` / `game_replay` 等）。
- 注意：直接停掉 `dev:game` **不会**让已加载的游戏卡死，页面里的心跳仍会继续发；要验证看门狗请用「暂停心跳」。

## 已知限制

- 幽灵回放覆盖 11/15 款游戏；NEON DODGE / PADDLE DUEL / SNAKE / SKY HOP 仍使用旧版入口。
- 派对模式是 2–4 人同屏轮流挑战，不是实时联机。
- 手机手柄通过 HTTP 轮询转发，会话存在 API 内存中，适合演示与小规模使用。
- 创作者分成、可视化关卡编辑器、插件化活动市场、AI 模型导玩、真正同时多人未实现。
- API 为单实例 SQLite；横向扩展前需要迁移数据库与运行券/会话存储。
- 同机站点使用 Let's Encrypt IP 证书（约 6 天），依赖 Caddy 自动续期和 80/443 可达。

## 目录

```
apps/
  web/            主站
  game-demo/      样板游戏
packages/
  shared/         共享类型与常量
  bridge/         postMessage 协议
  input/          输入抽象
```

工程约定见 [AGENTS.md](./AGENTS.md)。
