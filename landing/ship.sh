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
pnpm types && pnpm test

# Many live projects share the server, and it has no swap.
read -r load free < <(ssh "$DEPLOY_HOST" "awk '{printf \"%d \", \$1}' /proc/loadavg; free -m | awk '/^Mem/{print \$7}'")
((load < MAX_LOAD && free > MIN_FREE_MB)) || fail "server busy (load $load, $free MB free), try again shortly"

echo "building ${commit:0:7}"
git -C .. archive "$commit:landing" | ssh "$DEPLOY_HOST" "docker build --quiet --memory 2g --build-arg APP_COMMIT=$commit --tag $IMAGE:$commit - && docker push --quiet $IMAGE:$commit" >/dev/null

curl -s -m 3 -o /dev/null "http://localhost:$TUNNEL_PORT/api/health" || ssh -o ExitOnForwardFailure=yes -f -N -L "127.0.0.1:$TUNNEL_PORT:localhost:8000" "$DEPLOY_HOST"
coolify app update "$DEPLOY_APP" --docker-tag "$commit" >/dev/null
coolify deploy uuid "$DEPLOY_APP" >/dev/null

for _ in $(seq 1 40); do
  [[ $(curl -s -m 5 "$DEPLOY_URL/health") == *"$commit"* ]] && { echo "online: $DEPLOY_URL"; exit 0; }
  sleep 3
done
fail "the new one doesn't answer. The old one may still be up: coolify app deployments list $DEPLOY_APP"
