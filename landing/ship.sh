#!/usr/bin/env bash
# Puts this commit of the landing page online: checks it, builds it on the server, switches over, and waits until the new one answers.
# .env.deploy stays out of git. It has DEPLOY_HOST (ssh name), DEPLOY_APP (Coolify id) and DEPLOY_URL.
set -euo pipefail
cd "$(dirname "$0")"
source .env.deploy

readonly REPO=https://github.com/Blockchain-Oracle/kakite.git KEPT=.cache/kakite
readonly IMAGE=127.0.0.1:5000/kakite-landing TUNNEL_PORT=8001 MAX_LOAD=16 MIN_FREE_MB=4000
fail() { echo "ship: $*" >&2; exit 1; }

[[ -z $(git status --porcelain -- .) ]] || fail "commit your changes first"
commit=$(git rev-parse HEAD)
git fetch --quiet origin && [[ -n $(git branch --remotes --contains "$commit") ]] || fail "push it first, the server gets it from GitHub"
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
# Nothing big goes over our own line: the server gets the commit from GitHub and keeps the long film, which isn't in git (see .gitignore).
# A new film has a new name, so one that's there with the right size is the right one.
ssh "$DEPLOY_HOST" "mkdir -p $KEPT/films"
rsync --size-only "public$film.mp4" "public$film-small.mp4" "$DEPLOY_HOST:$KEPT/films/"
ssh "$DEPLOY_HOST" bash -s -- "$commit" "$(basename "$film")" "$KEPT" "$IMAGE" "$REPO" >/dev/null <<'EOF' || fail "the server couldn't build it"
set -euo pipefail
commit=$1 film=$2 kept=$3 image=$4 repo=$5
[[ -d $kept/code.git ]] || git clone --quiet --bare "$repo" "$kept/code.git"
git -C "$kept/code.git" fetch --quiet origin "$commit"
box=$(mktemp -d); trap 'rm -rf "$box"' EXIT
git -C "$kept/code.git" archive "$commit:landing" | tar xf - -C "$box"
cp "$kept/films/$film.mp4" "$kept/films/$film-small.mp4" "$box/public/film/"
docker build --quiet --memory 2g --build-arg "APP_COMMIT=$commit" --tag "$image:$commit" "$box"
docker push --quiet "$image:$commit"
EOF

curl -s -m 3 -o /dev/null "http://localhost:$TUNNEL_PORT/api/health" || ssh -o ExitOnForwardFailure=yes -f -N -L "127.0.0.1:$TUNNEL_PORT:localhost:8000" "$DEPLOY_HOST"
coolify app update "$DEPLOY_APP" --docker-tag "$commit" >/dev/null
coolify deploy uuid "$DEPLOY_APP" >/dev/null

for _ in $(seq 1 40); do
  [[ $(curl -s -m 5 "$DEPLOY_URL/health") == *"$commit"* ]] && { echo "online: $DEPLOY_URL"; exit 0; }
  sleep 3
done
fail "the new one doesn't answer. The old one may still be up: coolify app deployments list $DEPLOY_APP"
