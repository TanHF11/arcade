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
- 选型建议：Fly.io / Render / Railway + 持久卷；SQLite 单实例足够 M1。需要横向扩展时再换 Postgres。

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

## 其他静态托管

产物是纯静态站点，可直接部署到 Vercel / Netlify / Cloudflare Pages：

- 构建命令：`npm run build:site`
- 输出目录：`dist-site`
- 根路径部署时设置 `SITE_BASE=/`
- SPA 使用 hash 路由（`#/`），无需额外的 history fallback 配置
