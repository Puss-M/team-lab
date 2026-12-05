#!/usr/bin/env bash
# Optional off-site backup.
#
# The in-app snapshots live on the same machine as the data, so they survive a
# bad edit but not a dead server or an unpaid bill. This script pushes an
# export somewhere else. It is opt-in: with no target configured it exits 0 and
# does nothing, so it can be installed and forgotten.
#
# Usage (cron or a systemd timer, daily):
#   /srv/swift/current/scripts/offsite-backup.sh
#
# Configuration, in /srv/swift/.env:
#   BACKUP_TARGET=user@host:/path     # rsync over ssh
#   BACKUP_KEEP_DAYS=90               # delete remote files older than this
#
# Requires `rsync` and an SSH key the swift user can use without a passphrase.
set -euo pipefail

APP_DIR="${APP_DIR:-/srv/swift}"
DATA_DIR="${DATA_DIR:-$APP_DIR/var}"
ENV_FILE="${ENV_FILE:-$APP_DIR/.env}"

if [ -f "$ENV_FILE" ]; then
  # shellcheck disable=SC1090
  set -a; . "$ENV_FILE"; set +a
fi

if [ -z "${BACKUP_TARGET:-}" ]; then
  echo "offsite-backup: BACKUP_TARGET 未配置，跳过（这是正常的）"
  exit 0
fi

if ! command -v rsync >/dev/null 2>&1; then
  echo "offsite-backup: 需要 rsync" >&2
  exit 1
fi

if [ ! -f "$DATA_DIR/members.json" ]; then
  echo "offsite-backup: 找不到 $DATA_DIR/members.json" >&2
  exit 1
fi

STAMP="$(date +%Y%m%d-%H%M%S)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

# One directory per run so a bad upload never overwrites a good one.
DEST="$WORK/swift-$STAMP"
mkdir -p "$DEST"
cp "$DATA_DIR/members.json" "$DEST/"
# Avatars are part of the site's content; a restore without them leaves blank
# profiles.
[ -d "$DATA_DIR/avatars" ] && cp -r "$DATA_DIR/avatars" "$DEST/"

echo "offsite-backup: 上传到 $BACKUP_TARGET"
rsync -az --protect-args "$DEST" "$BACKUP_TARGET/"

# A target is either `host:/path` or a local mount point. Decide once, up front,
# so the prune step never calls ssh on a local path.
if [[ "$BACKUP_TARGET" == *:* ]]; then
  IS_REMOTE=1
  HOSTONLY="${BACKUP_TARGET%%:*}"
  TARGET_DIR="${BACKUP_TARGET#*:}"
else
  IS_REMOTE=0
  HOSTONLY=""
  TARGET_DIR="$BACKUP_TARGET"
fi

echo "offsite-backup: 上传到 $BACKUP_TARGET"
rsync -az --protect-args "$DEST" "$BACKUP_TARGET/"

# Prune old copies. Best-effort on both branches: a failed prune must not make
# the backup itself look failed.
if [ -n "${BACKUP_KEEP_DAYS:-}" ]; then
  if [ "$IS_REMOTE" = "1" ]; then
    ssh "$HOSTONLY" \
      "find '$TARGET_DIR' -maxdepth 1 -name 'swift-*' -type d -mtime +${BACKUP_KEEP_DAYS} -exec rm -rf {} +" \
      || echo "offsite-backup: 远端清理失败（忽略）" >&2
  else
    find "$TARGET_DIR" -maxdepth 1 -name 'swift-*' -type d -mtime +"${BACKUP_KEEP_DAYS}" -exec rm -rf {} + 2>/dev/null \
      || echo "offsite-backup: 本地清理失败（忽略）" >&2
  fi
fi

echo "offsite-backup: 完成 $STAMP"
