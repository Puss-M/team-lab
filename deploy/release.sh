#!/usr/bin/env bash
# Build locally, upload the standalone bundle, flip the symlink, restart.
set -euo pipefail

# Target host and key come from the environment so no address lives in the repo.
: "${HOST:?set HOST=user@your-server before running}"
KEY="${KEY:-$HOME/.ssh/id_ed25519}"
APP_DIR="/srv/swift"
STAMP="$(date +%Y%m%d-%H%M%S)"

cd "$(dirname "$0")/.."

echo "==> build"
npm run build

echo "==> assemble standalone"
rm -rf .deploy
mkdir -p .deploy
cp -r .next/standalone/. .deploy/
# Never ship local member data — production keeps its own copy in /srv/swift/var.
rm -rf .deploy/var
# static assets and public/ are not in standalone by default
mkdir -p .deploy/.next/static
cp -r .next/static/. .deploy/.next/static/
if [ -d public ]; then
  mkdir -p .deploy/public
  cp -r public/. .deploy/public/
fi

echo "==> upload to $HOST:$APP_DIR/releases/$STAMP"
ssh -i "$KEY" "$HOST" "mkdir -p $APP_DIR/releases/$STAMP"
tar -C .deploy -czf - . | ssh -i "$KEY" "$HOST" "tar -C $APP_DIR/releases/$STAMP -xzf -"

echo "==> activate"
ssh -i "$KEY" "$HOST" "
  set -e
  mkdir -p $APP_DIR/var
  chown -R swift:swift $APP_DIR/var
  ln -sfn $APP_DIR/releases/$STAMP $APP_DIR/current
  chown -h swift:swift $APP_DIR/current
  systemctl restart swift
  sleep 2
  systemctl is-active swift
"

rm -rf .deploy
echo "==> done: $STAMP"
