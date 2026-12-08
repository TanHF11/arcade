# Changelog

## v0.6.0 — 2026-12-08

### 游戏

- 15 款确定性游戏：NEON DODGE、PADDLE DUEL、SNAKE、SKY HOP、BREAKOUT、2048、MEMORY、SIMON、TETRIS、WHACK、SPACE INVADERS、ASTEROIDS、MINESWEEPER、CONNECT FOUR、DINO RUN
- 统一固定步长、种子随机、输入录制与结算
- 键盘、手柄、触屏、手机手柄四种输入方式

### 平台

- 游客 / 注册 / 登录与会话
- 云存档、冲突检测、备份
- 排行榜、输入方式分榜、每日挑战
- 成就、街机币、护照、商店、机台皮肤、分享卡
- 每日街机日历、双倍币日、赛季通行证
- 好友、好友榜、接力挑战、公会与周榜
- 弹幕互动、2–4 人同屏派对
- 10 款游戏幽灵回放（输入日志重演）
- 手机扫码变手柄（二维码 + HTTP 轮询）
- 社区种子关卡、点赞与 custom 模式独立榜
- 猜你喜欢、全站手柄导航、无障碍与电视模式

### 部署

- 腾讯云 Lighthouse：`43.138.129.217`
- 同机站点：`https://43.138.129.217/`
- GitHub Pages：`https://tanhf11.github.io/arcade/`
- API：`https://43.138.129.217/api`
- Caddy + Let's Encrypt IP 证书自动续期
- systemd：`arcade-api`、`caddy`
- SQLite 每日备份，保留 14 天
- SSH 仅允许密钥登录

### 已知限制

- 幽灵回放覆盖 11/15 款；4 款旧游戏仍使用旧入口。
- 派对为轮流同屏，不是实时联机。
- 手机手柄为 HTTP 轮询、内存会话，适合演示与小规模。
- 创作者分成、可视化编辑器、插件市场、AI 模型导玩、真正同时多人未实现。
- API 为单实例 SQLite。
