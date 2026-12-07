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

## 其他静态托管

产物是纯静态站点，可直接部署到 Vercel / Netlify / Cloudflare Pages：

- 构建命令：`npm run build:site`
- 输出目录：`dist-site`
- 根路径部署时设置 `SITE_BASE=/`
- SPA 使用 hash 路由（`#/`），无需额外的 history fallback 配置
