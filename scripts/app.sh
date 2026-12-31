#!/usr/bin/env bash
# The Mac app straight from the source: save a file, and the open window changes in about a second. Nothing is packed or signed.
# It comes up invisibly, with its own empty data folder and a pretend camera. Look at it through port 9555, or at its moments with `pnpm moments`.
# It starts the server too, if that isn't on yet. Ctrl+C stops what it started.
# What it can't show: writing into other apps. The Mac only lets the signed app do that: pnpm --filter @kakite/desktop app
set -euo pipefail
cd "$(dirname "$0")/.."

readonly WEB=${KAKITE_PORT:-3400}
export KAKITE_ADDRESS=http://localhost:$WEB LIVE_ADDRESS=ws://localhost:$((WEB + 1)) KAKITE_PAGES=$((WEB + 2)) KAKITE_TRY=$PWD/.data/app
[[ ${1:-} == --new ]] && rm -rf "$KAKITE_TRY"
mkdir -p "$KAKITE_TRY"

if ! curl -sfo /dev/null --max-time 2 "$KAKITE_ADDRESS"; then
  scripts/dev.sh >.data/dev.log 2>&1 &
  trap 'trap - EXIT; kill $(jobs -p) 2>/dev/null; wait' EXIT INT TERM
  echo "The server is starting. What it says is in .data/dev.log"
  for _ in {1..60}; do curl -sfo /dev/null --max-time 5 "$KAKITE_ADDRESS" && break; sleep 1; done
fi

# Swift takes half a minute, so only when something in it is newer than what was built last.
BUILT=apps/desktop/native/out/mac.node
if [[ ! -f $BUILT || -n $(find apps/desktop/native -path '*/out' -prune -o -path '*/.build' -prune -o -type f -newer "$BUILT" -print -quit) ]]; then
  (cd apps/desktop && native/build.sh)
fi
cd apps/desktop
node_modules/.bin/electron-vite dev --watch --remoteDebuggingPort "${KAKITE_LOOK:-9555}" -- --quiet --use-fake-device-for-media-stream --use-fake-ui-for-media-stream
