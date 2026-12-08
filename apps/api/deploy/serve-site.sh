#!/usr/bin/env bash
set -euo pipefail

# 把前端静态站点部署到 Lighthouse 本机，并把 API 放到 /api 前缀。
# 用法：
#   sudo bash apps/api/deploy/serve-site.sh 43.138.129.217
#
# 兼容旧的 GitHub Pages 前端：根路径 API（/auth、/profile、/runs...）仍然可用，
# 新站点使用同源 /api，避免 CORS 和混合内容问题。

if [[ ${EUID} -ne 0 ]]; then
  echo "请用 root 运行：sudo bash $0 <服务器公网IP>" >&2
  exit 1
fi

APP_DIR="/opt/arcade"
SITE_DIR="/opt/arcade-site"
HOST="${1:-$(curl -4fsS --max-time 5 https://ifconfig.me || true)}"

if [[ -z "$HOST" ]]; then
  echo "缺少服务器公网 IP" >&2
  exit 1
fi
if [[ ! "$HOST" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "本脚本目前只支持公网 IP；域名请手动配置 Caddyfile" >&2
  exit 1
fi

echo "==> 构建静态站点（SITE_BASE=/，API=/api）"
sudo -u arcade bash -lc "cd '$APP_DIR' && SITE_BASE=/ VITE_GAMES_BASE=/ VITE_API_BASE=/api npm run build:site"

echo "==> 复制到 ${SITE_DIR}"
rm -rf "$SITE_DIR"
cp -r "$APP_DIR/dist-site" "$SITE_DIR"
chmod -R a+rX "$SITE_DIR"

echo "==> 更新 Caddy"
cat >/etc/caddy/Caddyfile <<EOF
{
  default_sni ${HOST}
}
https://${HOST} {
  tls {
    issuer acme {
      profile shortlived
      disable_tlsalpn_challenge
    }
  }
  encode gzip
  route {
    handle /api/* {
      uri strip_prefix /api
      reverse_proxy 127.0.0.1:8787
    }
    @legacyApi path /auth/* /profile /profile/* /saves/* /runs /scores /leaderboards/* /shop /shop/* /settings/* /activities /activities/* /friends /friends/* /wallet/* /calendar /season /season/* /replays /replays/* /guild /guild/* /guilds/* /danmaku /danmaku/* /relays /relays/* /controller/* /challenges /challenges/* /health /admin/*
    handle @legacyApi {
      reverse_proxy 127.0.0.1:8787
    }
    handle {
      root * ${SITE_DIR}
      try_files {path} {path}/index.html /index.html
      file_server
    }
  }
}
EOF
systemctl reload caddy

sleep 3
echo "==> 验证"
curl -fsS "https://${HOST}/api/health"
echo
curl -fsS "https://${HOST}/" | head -n 5
echo

echo "=============================================="
echo "网站: https://${HOST}/"
echo "API:  https://${HOST}/api"
echo "健康: https://${HOST}/api/health"
echo "=============================================="
