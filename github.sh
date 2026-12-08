#!/usr/bin/env bash
set -euo pipefail

# Cron's PATH is minimal. Run `dirname $(which pm2)` over SSH and add that
# directory here if node/npm/pm2 aren't in the default locations.
export PATH="/usr/local/bin:/usr/bin:/bin"

# Make failures visible in the journal instead of the log just ending
trap 'echo "deploy FAILED at line $LINENO"' ERR

cd /var/www/app || exit 1

BEFORE=$(git rev-parse HEAD)

# --quiet means no "Already up to date." line every two minutes
git pull --ff-only --quiet origin main

AFTER=$(git rev-parse HEAD)

# Nothing new: stay silent and stop
if [ "$BEFORE" = "$AFTER" ]; then
  exit 0
fi

echo "deploy: ${BEFORE:0:7} -> ${AFTER:0:7} ($(git log -1 --oneline))"

# Reinstall only if dependency files changed
CHANGED=$(git diff --name-only "$BEFORE" "$AFTER")
if grep -qE '^package(-lock)?\.json$' <<< "$CHANGED"; then
  echo "deploy: installing dependencies"
  if [ -f package-lock.json ]; then
    npm ci --omit=dev
  else
    npm install --omit=dev
  fi
fi

echo "deploy: restarting app"
pm2 restart app

echo "deploy: done"