#!/usr/bin/env bash
set -euo pipefail

# 腾讯云 Lighthouse / Ubuntu 一键部署脚本
# 用法：
#   sudo bash apps/api/deploy/setup-lighthouse.sh [域名]
#   sudo bash apps/api/deploy/setup-lighthouse.sh              # 无域名时使用公网 IP + 6 天 IP 证书
#   sudo bash apps/api/deploy/setup-lighthouse.sh api.example.com
#
# 可选环境变量：
#   REPO_URL=https://github.com/TanHF11/arcade.git
#   REPO_REF=main
#   CORS_ORIGINS=https://tanhf11.github.io,http://localhost:5173
#   ACME_EMAIL=you@example.com

if [[ ${EUID} -ne 0 ]]; then
  echo "请用 root 运行：sudo bash $0 [域名]" >&2
  exit 1
fi

REPO_URL="${REPO_URL:-https://github.com/TanHF11/arcade.git}"
REPO_REF="${REPO_REF:-main}"
APP_DIR="/opt/arcade"
APP_USER="arcade"
API_PORT="${API_PORT:-8787}"
CORS_ORIGINS="${CORS_ORIGINS:-https://tanhf11.github.io,http://localhost:5173,http://127.0.0.1:5173}"
ACME_EMAIL="${ACME_EMAIL:-}"

PUBLIC_IP="$(curl -4fsS --max-time 5 https://ifconfig.me || true)"
HOST="${1:-}"
if [[ -z "$HOST" ]]; then
  HOST="$PUBLIC_IP"
fi
if [[ -z "$HOST" ]]; then
  echo "无法自动获取公网 IP，请显式传入域名或 IP：sudo bash $0 <域名或IP>" >&2
  exit 1
fi

if [[ "$HOST" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  SITE="https://${HOST}"
  API_URL="https://${HOST}"
  IP_MODE=1
else
  SITE="$HOST"
  API_URL="https://${HOST}"
  IP_MODE=0
fi

echo "==> 目标 API: ${API_URL}"
echo "==> 仓库: ${REPO_URL} (${REPO_REF})"

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y ca-certificates curl git openssl ufw

if ! command -v node >/dev/null 2>&1 || [[ "$(node -p 'process.versions.node.split(\".\")[0]')" -lt 24 ]]; then
  echo "==> 安装 Node.js 24"
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -y nodejs
fi
node -v

if ! id "$APP_USER" >/dev/null 2>&1; then
  useradd -m -s /bin/bash "$APP_USER"
fi

if [[ -d "$APP_DIR/.git" ]]; then
  echo "==> 更新仓库"
  git -C "$APP_DIR" fetch origin "$REPO_REF"
  git -C "$APP_DIR" reset --hard "origin/${REPO_REF}"
else
  echo "==> 克隆仓库"
  git clone --branch "$REPO_REF" "$REPO_URL" "$APP_DIR"
fi
mkdir -p "$APP_DIR/data"
chown -R "$APP_USER:$APP_USER" "$APP_DIR"

echo "==> 安装依赖并构建 API"
sudo -u "$APP_USER" bash -lc "cd '$APP_DIR' && npm ci && npm run build -w @arcade/api"

ENV_FILE="$APP_DIR/apps/api/.env"
if [[ ! -f "$ENV_FILE" ]]; then
  ADMIN_TOKEN="$(openssl rand -hex 24)"
  cat >"$ENV_FILE" <<EOF
NODE_ENV=production
PORT=${API_PORT}
HOST=127.0.0.1
DB_PATH=${APP_DIR}/data/arcade.db
CORS_ORIGINS=${CORS_ORIGINS}
ADMIN_TOKEN=${ADMIN_TOKEN}
EOF
  chown "$APP_USER:$APP_USER" "$ENV_FILE"
  chmod 600 "$ENV_FILE"
fi

if ! grep -q '^HOST=' "$ENV_FILE"; then
  echo 'HOST=127.0.0.1' >>"$ENV_FILE"
fi

echo "==> 配置 systemd"
install -m 644 "$APP_DIR/apps/api/deploy/arcade-api.service" /etc/systemd/system/arcade-api.service
mkdir -p /etc/systemd/system/arcade-api.service.d
cat >/etc/systemd/system/arcade-api.service.d/override.conf <<EOF
[Service]
EnvironmentFile=${ENV_FILE}
EOF
systemctl daemon-reload
systemctl enable --now arcade-api
systemctl restart arcade-api

for _ in $(seq 1 20); do
  if curl -fsS "http://127.0.0.1:${API_PORT}/health" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
curl -fsS "http://127.0.0.1:${API_PORT}/health"
echo

echo "==> 配置 Caddy 自动 HTTPS"
if ! command -v caddy >/dev/null 2>&1; then
  apt-get install -y debian-keyring debian-archive-keyring apt-transport-https
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
    | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
    >/etc/apt/sources.list.d/caddy-stable.list
  apt-get update
  apt-get install -y caddy
fi

{
  if [[ "$IP_MODE" -eq 1 ]]; then
    echo "{"
    echo "  default_sni ${HOST}"
    if [[ -n "$ACME_EMAIL" ]]; then
      echo "  email ${ACME_EMAIL}"
    fi
    echo "}"
  elif [[ -n "$ACME_EMAIL" ]]; then
    echo "{"
    echo "  email ${ACME_EMAIL}"
    echo "}"
  fi

  echo "${SITE} {"
  if [[ "$IP_MODE" -eq 1 ]]; then
    echo "  tls {"
    echo "    issuer acme {"
    echo "      profile shortlived"
    echo "      disable_tlsalpn_challenge"
    echo "    }"
    echo "  }"
  fi
  echo "  encode gzip"
  echo "  reverse_proxy 127.0.0.1:${API_PORT}"
  echo "}"
} >/etc/caddy/Caddyfile
systemctl enable --now caddy
systemctl reload caddy

if ufw status | grep -qi active; then
  ufw allow 22/tcp || true
  ufw allow 80/tcp || true
  ufw allow 443/tcp || true
fi

echo "==> 验证 HTTPS（首次签发证书可能需要几十秒）"
for _ in $(seq 1 30); do
  if curl -fsS "${API_URL}/health" >/dev/null 2>&1; then
    break
  fi
  sleep 2
done
curl -fsS "${API_URL}/health" || true
echo

echo "=============================================="
echo "API 地址: ${API_URL}"
echo "健康检查: ${API_URL}/health"
echo "数据库: ${APP_DIR}/data/arcade.db"
echo "服务: systemctl status arcade-api / caddy"
echo "=============================================="
