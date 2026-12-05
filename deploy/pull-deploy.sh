#!/bin/bash
# GitHub の master ブランチを取得し、変更があれば nginx の公開フォルダへ反映する。
# VPS 上で cron から定期実行する想定（設定手順は deploy/README.md）。
#
# ・GitHub に鍵やパスワードは不要（公開リポジトリを読み取るだけ）
# ・アクセスカウンターのデータ (count.dat) はサーバー側の値を残すため反映しない
# ・リポジトリから消したファイルは、公開フォルダからは自動では消さない（安全のため）

set -euo pipefail

REPO_URL="https://github.com/VerzeArtie/WebSite.git"
BRANCH="master"
WORK_DIR="${HOME}/WebSite"            # GitHub から取得した作業用コピー
DOC_ROOT="/usr/share/nginx/html"      # nginx の公開フォルダ
STATE_FILE="${HOME}/.webdeploy_last_commit"
LOG_FILE="${HOME}/webdeploy.log"
LOCK_FILE="${HOME}/.webdeploy.lock"

log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*" >> "$LOG_FILE"; }

# 前回の実行がまだ終わっていなければ何もしない
exec 9>"$LOCK_FILE"
flock -n 9 || exit 0

trap 'log "ERROR: 反映に失敗しました (line $LINENO)"' ERR

if [ ! -d "$WORK_DIR/.git" ]; then
  log "初回: リポジトリを取得します"
  git clone --quiet --branch "$BRANCH" "$REPO_URL" "$WORK_DIR"
fi

cd "$WORK_DIR"
git fetch --quiet origin "$BRANCH"
NEW_COMMIT="$(git rev-parse FETCH_HEAD)"
LAST_COMMIT="$(cat "$STATE_FILE" 2>/dev/null || true)"

# 変更がなければ終了（毎回ここで終わるのが普通）
[ "$NEW_COMMIT" = "$LAST_COMMIT" ] && exit 0

git reset --quiet --hard "$NEW_COMMIT"
git clean --quiet -fd

rsync -rlt --chmod=D755,F644 \
  --exclude='.git/' \
  --exclude='.github/' \
  --exclude='deploy/' \
  --exclude='.gitignore' \
  --exclude='.gitattributes' \
  --exclude='count.dat' \
  --itemize-changes \
  "$WORK_DIR/" "$DOC_ROOT/" >> "$LOG_FILE"

echo "$NEW_COMMIT" > "$STATE_FILE"
log "反映しました: $(git log -1 --format='%h %s')"
