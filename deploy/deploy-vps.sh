#!/usr/bin/env bash
set -euo pipefail

# Tricon Hostinger KVM4 (Ubuntu 22.04 / 24.04) Deployment Script
# Run as root (or sudo bash deploy/deploy-vps.sh)

APP_DIR="/var/www/tricon"
REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"

echo "==> 1. Installing system packages (Nginx, curl, unzip)..."
apt-get update -y
apt-get install -y nginx curl unzip gnupg apt-transport-https

echo "==> 2. Installing .NET 8 SDK (if missing)..."
if ! command -v dotnet >/dev/null 2>&1; then
  wget https://packages.microsoft.com/config/ubuntu/$(lsb_release -rs)/packages-microsoft-prod.deb -O /tmp/packages-microsoft-prod.deb
  dpkg -i /tmp/packages-microsoft-prod.deb
  rm -f /tmp/packages-microsoft-prod.deb
  apt-get update -y
  apt-get install -y dotnet-sdk-8.0
fi

echo "==> 3. Installing Node.js 20 LTS (if missing)..."
if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi

echo "==> 4. Building Frontend (Vite)..."
cd "$REPO_DIR"
npm ci
npm run build
mkdir -p "$APP_DIR/dist"
rm -rf "$APP_DIR/dist/"*
cp -r dist/* "$APP_DIR/dist/"

echo "==> 5. Publishing Backend (.NET 8)..."
mkdir -p "$APP_DIR/api/storage/images"
dotnet publish Tricon.Api/Tricon.Api.csproj -c Release -o "$APP_DIR/api"

chown -R www-data:www-data "$APP_DIR"

echo "==> 6. Installing systemd service & Nginx config..."
cp "$REPO_DIR/deploy/tricon-api.service" /etc/systemd/system/tricon-api.service
systemctl daemon-reload
systemctl enable tricon-api
systemctl restart tricon-api

cp "$REPO_DIR/deploy/nginx-tricon.conf" /etc/nginx/sites-available/tricon
ln -sf /etc/nginx/sites-available/tricon /etc/nginx/sites-enabled/tricon
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

echo "==> Done! API running on 127.0.0.1:5000, Frontend served via Nginx on port 80."
echo "Next: Point your domain DNS to this VPS IP and run: certbot --nginx -d yourdomain.com -d www.yourdomain.com"
