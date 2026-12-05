#!/usr/bin/env bash
# Build locally, upload the standalone bundle, flip the symlink, restart.
#
# Target host and key come from the environment so no address lives in the repo:
#   HOST=user@server ./deploy/release.sh
set -euo pipefail

: "${HOST:?set HOST=user@your-server before running}"
KEY="${KEY:-$HOME/.ssh/id_ed25519}"
APP_DIR="${APP_DIR:-/srv/swift}"
# OpenSSH on Windows builds the home path in the console codepage, so a non-ASCII
# username makes it look for known_hosts somewhere that does not exist — the
# connect then dies with "Host key verification failed" despite a valid key.
# Passing the path explicitly sidesteps the encoding bug entirely.
SSH_OPTS=(-o BatchMode=yes)
if [ -n "${KNOWN_HOSTS:-}" ]; then
  SSH_OPTS+=(-o "UserKnownHostsFile=$KNOWN_HOSTS")
fi
SERVICE="${SERVICE:-swift}"
HEALTH_PORT="${HEALTH_PORT:-3010}"
STAMP="$(date +%Y%m%d-%H%M%S)"

cd "$(dirname "$0")/.."

echo "==> check (types + tests)"
npm run typecheck
npm run test

echo "==> build"
npm run build

echo "==> assemble standalone"
rm -rf .deploy
mkdir -p .deploy
# Next 16 may nest the bundle under the repo name; find the real server.js.
BUNDLE=".next/standalone"
if [ ! -f "$BUNDLE/server.js" ]; then
  candidate="$(find .next/standalone -maxdepth 2 -name server.js -print -quit 2>/dev/null || true)"
  if [ -z "$candidate" ]; then
    echo "!! no server.js under .next/standalone — is output:standalone still set?" >&2
    exit 1
  fi
  BUNDLE="$(dirname "$candidate")"
fi

cp -r "$BUNDLE/." .deploy/
# Never ship local member data — production keeps its own copy in $APP_DIR/var.
rm -rf .deploy/var
# static assets and public/ are not in the standalone bundle by default
mkdir -p .deploy/.next/static
cp -r .next/static/. .deploy/.next/static/
if [ -d public ]; then
  mkdir -p .deploy/public
  cp -r public/. .deploy/public/
fi
if [ -d content ]; then
  mkdir -p .deploy/content
  cp -r content/. .deploy/content/
fi
if [ -d data ]; then
  mkdir -p .deploy/data
  cp -r data/. .deploy/data/
fi
# The off-site backup timer runs scripts/offsite-backup.sh from the deployed
# release, and the handover page links to docs/. Neither is in the standalone
# bundle, so without this the timer fails with "No such file or directory".
if [ -d scripts ]; then
  mkdir -p .deploy/scripts
  cp -r scripts/. .deploy/scripts/
fi
if [ -d docs ]; then
  mkdir -p .deploy/docs
  cp -r docs/. .deploy/docs/
fi

echo "==> upload to $HOST:$APP_DIR/releases/$STAMP"
ssh -i "$KEY" "${SSH_OPTS[@]}" "$HOST" "mkdir -p $APP_DIR/releases/$STAMP"
tar -C .deploy -czf - . | ssh -i "$KEY" "${SSH_OPTS[@]}" "$HOST" "tar -C $APP_DIR/releases/$STAMP -xzf -"

echo "==> activate"
ssh -i "$KEY" "${SSH_OPTS[@]}" "$HOST" "
  set -e
  mkdir -p $APP_DIR/var
  chown -R swift:swift $APP_DIR/var
  PREVIOUS=\$(readlink -f $APP_DIR/current 2>/dev/null || true)
  ln -sfn $APP_DIR/releases/$STAMP $APP_DIR/current
  chown -h swift:swift $APP_DIR/current
  systemctl restart $SERVICE
  sleep 3
  if ! systemctl is-active --quiet $SERVICE; then
    echo '!! service failed, rolling back to '\$PREVIOUS >&2
    ln -sfn \$PREVIOUS $APP_DIR/current
    systemctl restart $SERVICE
    exit 1
  fi
  # Health check through the app port, so a 500 page cannot pass as a deploy.
  code=\$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 http://127.0.0.1:$HEALTH_PORT/ || echo 000)
  echo \"health: \$code\"
  if [ \"\$code\" != '200' ]; then
    echo '!! health check failed, rolling back' >&2
    ln -sfn \$PREVIOUS $APP_DIR/current
    systemctl restart $SERVICE
    exit 1
  fi
  # Keep the current release plus the five most recent: each one is a full
  # standalone bundle, and on a small VPS an unreleased pile eventually fills
  # the disk — at which point every data write starts failing.
  CURRENT=\$(readlink -f $APP_DIR/current 2>/dev/null || true)
  for old in \$(ls -1dt $APP_DIR/releases/*/ 2>/dev/null | tail -n +6); do
    old=\$(readlink -f \"\$old\")
    # Never remove what we are serving or the release we would roll back to.
    [ \"\$old\" = \"\$CURRENT\" ] && continue
    [ \"\$old\" = \"\$PREVIOUS\" ] && continue
    rm -rf -- \"\$old\"
  done
  echo \"releases kept: \$(ls -1d $APP_DIR/releases/*/ 2>/dev/null | wc -l)\"
"

rm -rf .deploy
echo "==> done: $STAMP"
