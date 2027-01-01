#!/usr/bin/env bash
# Puts this commit of the landing page online: checks it, builds it on the server, switches over, and waits until the new one answers.
# .env.deploy stays out of git. It has DEPLOY_HOST (ssh name), DEPLOY_APP (Coolify id) and DEPLOY_URL.
set -euo pipefail
cd "$(dirname "$0")"
source .env.deploy

readonly IMAGE=127.0.0.1:5000/kakite-landing TUNNEL_PORT=8001 MAX_LOAD=16 MIN_FREE_MB=4000
fail() { echo "ship: $*" >&2; exit 1; }

[[ -z $(git status --porcelain -- .) ]] || fail "commit your changes first"
commit=$(git rev-parse HEAD)
film=$(sed -n 's/.*data-film="\([^"]*\)".*/\1/p' public/demo.html)
[[ -n $film && -s public$film.mp4 && -s public$film-small.mp4 ]] || fail "the film that demo.html names isn't here: public$film.mp4 and public$film-small.mp4"
from=$(sed -n 's/.*data-from="\([^"]*\)".*/\1/p' public/demo.html)
player=$(sed -n 's/.*data-player="\([^"]*\)".*/\1/p' public/demo.html)
for piece in "$(basename "$film")/film.m3u8" "$(basename "$film")-light/film.m3u8" "$player"; do
  curl -sSf -m 20 -o /dev/null "$from/$piece" || fail "$from/$piece isn't online, so the film would be slow for everybody: run ./film.sh first"
done
pnpm types && pnpm test

# Many live projects share the server, and it has no swap.
read -r load free < <(ssh "$DEPLOY_HOST" "awk '{printf \"%d \", \$1}' /proc/loadavg; free -m | awk '/^Mem/{print \$7}'")
((load < MAX_LOAD && free > MIN_FREE_MB)) || fail "server busy (load $load, $free MB free), try again shortly"

echo "building ${commit:0:7}"
# The long film isn't in git (see .gitignore), so it's put beside the commit's own files.
pack=$(mktemp -d); trap 'rm -rf "$pack"' EXIT
git -C .. archive --output "$pack/landing.tar" "$commit:landing"
COPYFILE_DISABLE=1 tar --no-xattrs -rf "$pack/landing.tar" "public$film.mp4" "public$film-small.mp4"
ssh "$DEPLOY_HOST" "docker build --quiet --memory 2g --build-arg APP_COMMIT=$commit --tag $IMAGE:$commit - && docker push --quiet $IMAGE:$commit" <"$pack/landing.tar" >/dev/null

curl -s -m 3 -o /dev/null "http://localhost:$TUNNEL_PORT/api/health" || ssh -o ExitOnForwardFailure=yes -f -N -L "127.0.0.1:$TUNNEL_PORT:localhost:8000" "$DEPLOY_HOST"
coolify app update "$DEPLOY_APP" --docker-tag "$commit" >/dev/null
coolify deploy uuid "$DEPLOY_APP" >/dev/null

for _ in $(seq 1 40); do
  [[ $(curl -s -m 5 "$DEPLOY_URL/health") == *"$commit"* ]] && { echo "online: $DEPLOY_URL"; exit 0; }
  sleep 3
done
fail "the new one doesn't answer. The old one may still be up: coolify app deployments list $DEPLOY_APP"
