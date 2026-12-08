# 部署说明

## 本地构建与预览

```bash
npm run build:site   # 组装主站 + 样板游戏到 dist-site/
npm run serve:site   # http://localhost:4173
```

- `SITE_BASE` 控制部署子路径，默认 `/`。
- 子路径示例（GitHub Pages 项目站点）：

```bash
# Windows PowerShell
$env:SITE_BASE="/arcade/"; npm run build:site
```

```bash
# bash
SITE_BASE=/arcade/ npm run build:site
```

产物结构：

```
dist-site/
  index.html            # 主站
  assets/...
  games/neon-dodge/     # NEON DODGE
  games/paddle-duel/    # PADDLE DUEL
  games/snake/          # SNAKE
  games/sky-hop/        # SKY HOP
```

## GitHub Actions

| 工作流 | 作用 |
|---|---|
| `.github/workflows/ci.yml` | push / PR 时执行 `npm run check` |
| `.github/workflows/deploy.yml` | push 到 main 后构建并部署到 GitHub Pages |

### 启用 Pages

1. 打开仓库 **Settings → Pages**。
2. **Build and deployment → Source** 选择 **GitHub Actions**。
3. 推送到 `main`（或手动运行 `deploy` 工作流）。
4. 站点地址：`https://tanhf11.github.io/arcade/`。

`deploy.yml` 使用 `SITE_BASE=/arcade/`，与项目站点路径一致；若使用自定义域名或用户站点（`<user>.github.io`），改成 `/`。

## 同源沙箱说明（重要）

当前 `build:site` 把游戏放在主站同源的 `/games/neon-dodge/` 下，便于零配置部署。
此时 `GameFrame` 保留 `sandbox="... allow-same-origin"`，**只适用于受信任的第一方游戏**。

接入第三方或 UGC 游戏前，必须满足以下之一：

1. 把游戏部署到**独立 origin**（独立域名或子域），主站侧移除 `allow-same-origin`；或
2. 保持不透明源（移除 `allow-same-origin`），并为游戏静态资源配置 CORS 头。

这是 `game-integration-spec.md` §12 的安全前提，不要跳过。

## 性能预算

`npm run size` 在构建后检查体积，CI 与部署都会执行：

| 项 | 预算 |
|---|---|
| 主站初始加载（entry + 静态 import，gzip） | ≤ 120 KB |
| 主站全部 JS/CSS（gzip） | ≤ 250 KB |
| 单款游戏 JS/CSS（gzip） | ≤ 60 KB |
| 单文件原始大小 | ≤ 500 KB |

当前实测：主站初始约 49 KB，两款游戏各约 7 KB。超预算会让 `npm run check` 失败。

## 排行榜 API

排行榜、账号与会话共用同一个 Node 服务（`apps/api`），不会随静态站点部署；未配置时前端自动降级为本地模式。

本地启动：

```bash
npm run dev:api
```

已提供接口：

- `POST /auth/guest`、`POST /auth/register`、`POST /auth/login`、`POST /auth/logout`、`GET /auth/me`
- `GET /saves/:gameId`、`PUT /saves/:gameId`、`DELETE /saves/:gameId`（云存档，需登录）
- `GET /profile`、`POST /wallet/daily`、`GET /wallet/transactions`（成就 / 街机币，需登录）
- `GET /shop`、`POST /shop/:itemId/buy`、`POST /profile/equip`（商店 / 头像框 / 主题 / 机台皮肤，需登录）
- `GET /settings/input`、`PUT /settings/input`（输入设置云同步，需登录）
- `GET /activities`、`POST /activities/:id/claim`（活动，需登录领取）
- `GET /season`、`POST /season/claim/:tierId`（赛季通行证，需登录）
- `POST /replays`、`GET /replays/:gameId/top?mode=normal|daily`（确定性回放）
- `GET /guild`、`POST /guild`、`POST /guild/join`、`POST /guild/leave`、`GET /guilds/leaderboard`（公会 / 周榜）
- `GET /relays`、`POST /relays`（异步接力，需登录）
- `GET /danmaku/:gameId`、`POST /danmaku`（弹幕）
- `POST /controller/sessions`、`POST /controller/sessions/:code/join`、`POST /controller/sessions/:code/actions`、`GET /controller/sessions/:code/actions`、`POST /controller/sessions/:code/close`（手机手柄）
- `GET /challenges`、`POST /challenges`、`GET /challenges/:id`、`POST /challenges/:id/play`、`POST /challenges/:id/like`（社区种子关卡）
- `GET /calendar?date=YYYY-MM-DD`（UTC 街机日历：双倍币日 / 每日奖励）
- `GET /friends`、`POST /friends`、`DELETE /friends/:friendId`、`GET /friends/leaderboard?gameId=&inputMode=`（好友 / 好友榜，需登录）
- `GET/POST /admin/activities`（后台配置，需 `ADMIN_TOKEN` + `x-admin-token`）
- `POST /runs`（`mode=daily` 时由服务端按 UTC 日期生成种子）、`POST /scores`
- `GET /leaderboards/:gameId?mode=normal|daily&date=YYYY-MM-DD`
- `GET /health`

生产构建前端时指定 API 地址：

```bash
# PowerShell
$env:VITE_LEADERBOARD_API="https://api.example.com"; npm run build:site
```

```bash
# bash
VITE_LEADERBOARD_API=https://api.example.com npm run build:site
```

部署 API：

- 构建：`npm run build -w @arcade/api`
- 启动：`node apps/api/dist/main.js`
- 环境变量：
  - `PORT`（默认 8787）
  - `DB_PATH`（SQLite 文件路径，默认 `apps/api/data/arcade.db`）
  - `CORS_ORIGINS`（逗号分隔，必须包含站点 origin，如 `https://tanhf11.github.io`）
  - `ADMIN_TOKEN`（可选；设置后启用活动配置接口）
- 选型建议：Fly.io / Render / Railway + 持久卷；SQLite 单实例足够 M1。需要横向扩展时再换 Postgres。

活动配置示例：

```bash
curl -X POST https://你的域名/admin/activities \
  -H "content-type: application/json" \
  -H "x-admin-token: $ADMIN_TOKEN" \
  -d '{"name":"周末活动","description":"领取 50 街机币","startsAt":0,"endsAt":4102444800000,"rewardCoins":50}'
```

带条件的任务（进度满足后才可领取）：

```bash
# 玩 2 款不同游戏
curl -X POST https://你的域名/admin/activities \
  -H "content-type: application/json" -H "x-admin-token: $ADMIN_TOKEN" \
  -d '{"name":"体验两款游戏","description":"任意两款游戏各完成一局","startsAt":0,"endsAt":4102444800000,"rewardCoins":30,"rule":{"type":"runs","count":2,"distinctGames":2}}'

# 单局达到 100 分
curl -X POST https://你的域名/admin/activities \
  -H "content-type: application/json" -H "x-admin-token: $ADMIN_TOKEN" \
  -d '{"name":"得分挑战","description":"任意游戏单局 100 分","startsAt":0,"endsAt":4102444800000,"rewardCoins":30,"rule":{"type":"score","minScore":100}}'
```

`rule` 省略或 `{"type":"none"}` 表示无门槛；`runs` 的 `count` 是总局数，带 `distinctGames` 时改为统计不同游戏数。

### 一键部署配置

仓库已提供：

| 文件 | 用途 |
|---|---|
| `apps/api/Dockerfile` | Node 24 + 构建 API 的多阶段镜像 |
| `fly.toml` | Fly.io 配置（挂载 `/data` 持久卷） |
| `render.yaml` | Render Blueprint（需要 Starter 计划才能挂磁盘） |
| `docker-compose.yml` | 本地/任意 Docker 主机运行 |

**Fly.io（推荐）**

```bash
fly auth login
fly launch --no-deploy          # 使用现有 fly.toml
fly volumes create arcade_data --size 1
fly deploy
```

部署完成后 API 地址形如 `https://arcade-api.fly.dev`。

**Render**

把仓库连到 Render，选择 Blueprint（`render.yaml`）。免费实例不能挂持久磁盘，SQLite 会随重启丢失；需要持久化请用 Starter 计划。

**任意 Docker 主机**

```bash
docker compose up -d --build
```

### 前端接入

```bash
# Windows PowerShell
$env:VITE_API_BASE="https://arcade-api.fly.dev"; npm run build:site
```

```bash
# bash
VITE_API_BASE=https://arcade-api.fly.dev npm run build:site
```

同时把站点 origin 加进 API 的 `CORS_ORIGINS`，否则浏览器会拦截账号/存档请求。

## 腾讯云（Lighthouse 轻量应用服务器）

推荐用 **Ubuntu 24.04 / 2C2G 轻量应用服务器**。国内地域需要域名 ICP 备案；不想备案可选香港/新加坡地域。

### 当前部署

- 主机：`43.138.129.217`（Ubuntu 26.04，2C2G）
- 网站：`https://43.138.129.217/`（同机托管） + `https://tanhf11.github.io/arcade/`
- API：`https://43.138.129.217/api`（推荐）；根路径 API 保留兼容 GitHub Pages
- 健康检查：`https://43.138.129.217/api/health` / `https://43.138.129.217/health`
- 服务：`arcade-api`（Node 24，仅监听 `127.0.0.1:8787`）、`caddy`（Let's Encrypt IP 证书自动续期）
- 前端：GitHub Pages 与同机站点都使用 `https://43.138.129.217/api`
- 数据库：`/opt/arcade/data/arcade.db`
- 备份：`/opt/arcade/data/backups/`，每日 03:15 UTC 自动备份并保留 14 天
- SSH：仅允许密钥登录；密码登录已关闭
- 手机手柄会话：API 内存，15 分钟过期

> IP 证书为 Let's Encrypt `shortlived`，约 6 天有效；Caddy 会自动续期。若之后绑定域名，把 `VITE_API_BASE` 改成域名并重新部署前端即可。

仓库已提供：

- `apps/api/deploy/setup-lighthouse.sh`：一键安装 Node 24 / Caddy / systemd 并构建 API
- `apps/api/deploy/serve-site.sh`：同机托管前端，API 挂到 `/api`
- `apps/api/deploy/arcade-api.service`：systemd 服务
- `apps/api/deploy/nginx.conf.example`：Nginx 反向代理

### 一键部署（推荐）

先在 Lighthouse 防火墙放行 `22`、`80`、`443`，然后用 root 执行：

```bash
# 没有域名：自动使用公网 IP + Let's Encrypt 6 天 IP 证书
sudo bash apps/api/deploy/setup-lighthouse.sh

# 已有域名（A 记录已指向服务器）
sudo bash apps/api/deploy/setup-lighthouse.sh api.example.com
```

如果还想让同一台服务器直接托管前端：

```bash
sudo bash apps/api/deploy/serve-site.sh 43.138.129.217
# 网站: https://43.138.129.217/
# API:  https://43.138.129.217/api
```

当前线上已执行该脚本：`https://43.138.129.217/` 是完整站点，`/api/health` 是 API；GitHub Pages 继续可用。

脚本会构建静态站点到 `/opt/arcade-site`，Caddy 将 `/api/*` 反向代理到 `127.0.0.1:8787`，其余路径提供 SPA 静态文件；旧的根路径 API 仍保留，GitHub Pages 不受影响。

`setup-lighthouse.sh` 会：

- 安装 Node.js 24、Git、Caddy
- 把仓库拉到 `/opt/arcade` 并构建 `@arcade/api`
- 创建 `arcade` 用户、SQLite 数据目录与 `.env`（自动生成 `ADMIN_TOKEN`）
- 启动 `arcade-api` systemd 服务与 Caddy HTTPS
- 无域名时使用 Let's Encrypt `shortlived` IP 证书（约 6 天，Caddy 自动续期）
- 输出并自检 `https://<域名或IP>/health`

> 国内地域使用域名需要 ICP 备案；直接使用公网 IP 不需要备案，但证书只有约 6 天有效期，依赖 Caddy 自动续期（需保持 80/443 可访问）。

### 手动步骤

### 1. 购买与网络

1. 轻量应用服务器 → 新建：Ubuntu 24.04，2C2G。
2. 防火墙放行 `22`、`80`、`443`；**不要**放行 `8787`。
3. 域名 A 记录指向服务器公网 IP；国内地域先完成 ICP 备案。

### 2. 初始化服务器

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git nginx certbot python3-certbot-nginx
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # 应为 v24.x

sudo useradd -m -s /bin/bash arcade
sudo mkdir -p /opt
sudo chown arcade:arcade /opt
```

### 3. 拉取并构建

```bash
sudo -u arcade git clone https://github.com/TanHF11/arcade.git /opt/arcade
cd /opt/arcade
sudo -u arcade mkdir -p /opt/arcade/data
sudo -u arcade npm ci
sudo -u arcade npm run build -w @arcade/api
```

### 4. 启动服务

```bash
sudo cp /opt/arcade/apps/api/deploy/arcade-api.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now arcade-api
sudo systemctl status arcade-api
curl http://127.0.0.1:8787/health   # {"ok":true}
```

### 5. Nginx + HTTPS

```bash
sudo cp /opt/arcade/apps/api/deploy/nginx.conf.example /etc/nginx/sites-available/arcade-api
sudo sed -i 's/api.example.com/你的域名/g' /etc/nginx/sites-available/arcade-api
sudo ln -s /etc/nginx/sites-available/arcade-api /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d 你的域名
```

### 6. 前端接入

GitHub 仓库 → Settings → Secrets and variables → Actions → Variables：

- 新增 `VITE_API_BASE = https://你的域名`

之后 push 或手动运行 `deploy` 工作流，前端会自动用该地址构建。

### 7. 验证

```bash
curl https://你的域名/health
curl -X POST https://你的域名/auth/guest | head
```

线上主站打开后，顶部应显示「游客」，而不是「本地模式」。

### 8. 更新与备份

```bash
cd /opt/arcade
sudo -u arcade git pull
sudo -u arcade npm ci
sudo -u arcade npm run build -w @arcade/api
sudo systemctl restart arcade-api
```

备份 SQLite：

```bash
sudo cp /opt/arcade/data/arcade.db /opt/arcade/data/arcade-$(date +%F).db
```

> 国内地域 + 域名必须完成 ICP 备案，否则 80/443 访问会被拦截；只想快速上线可先用香港地域。

## 其他静态托管

产物是纯静态站点，可直接部署到 Vercel / Netlify / Cloudflare Pages：

- 构建命令：`npm run build:site`
- 输出目录：`dist-site`
- 根路径部署时设置 `SITE_BASE=/`
- SPA 使用 hash 路由（`#/`），无需额外的 history fallback 配置
