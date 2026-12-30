#!/usr/bin/env bash
# Everything Kakite needs, on this computer: the database, the web app and the live line. Ctrl+C stops both programs.
set -euo pipefail
cd "$(dirname "$0")/.."

# Real keys, when they're on this computer. Never printed, never copied into the project. Kakite's own come last, so they win.
for file in iris-speak kakite; do
  [[ -f $HOME/.config/secrets/$file.env ]] && { set -a; source "$HOME/.config/secrets/$file.env"; set +a; }
done

scripts/db.sh
node scripts/big-files.mjs
node scripts/licences.mjs
export DATABASE_URL="postgres://kakite@127.0.0.1:${KAKITE_DB_PORT:-5477}/kakite"
export AUTH_SECRET=${AUTH_SECRET:-only-for-this-computer-and-nowhere-else} LIVE_SECRET=${LIVE_SECRET:-only-for-this-computer} KEY_SECRET=${KEY_SECRET:-only-for-this-computer-too}
# No question of ours is paid for while we build: OpenAI's answers come from .data/openai.
export NODE_OPTIONS="--import file://$PWD/scripts/kept-openai.mjs ${NODE_OPTIONS:-}"
# Where apps/desktop/release.sh puts what it made, to try the download and an update here.
export DOWNLOADS=${DOWNLOADS:-$PWD/apps/desktop/dist/give}
# Whatever is signed here is one of our own tests: its own key, its own hours, and it stops first.
export SIGNING_IS_A_TEST=1
pnpm --filter @kakite/server exec node src/db/migrate.ts

trap 'trap - EXIT; kill $(jobs -p) 2>/dev/null; wait' EXIT INT TERM
(cd apps/live && PORT=3401 exec node src/main.ts) & live=$!
(cd apps/web && exec node_modules/.bin/next dev --port 3400) & web=$!
# When one of them stops, so does the other. The Mac's own bash is too old for "wait -n".
while kill -0 $live 2>/dev/null && kill -0 $web 2>/dev/null; do sleep 1; done
