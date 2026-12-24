#!/usr/bin/env bash
# Push main, build that exact commit on the server while GitHub checks it, and switch over only if
# both checks pass and the new version is healthy.
# Reads DEPLOY_HOST (ssh name), DEPLOY_APP (Coolify id) and DEPLOY_URL from .env.deploy, which stays out of git.
set -euo pipefail
cd "$(dirname "$0")/.."
source .env.deploy

readonly IMAGE=127.0.0.1:5000/kakite
readonly TUNNEL_PORT=8001
readonly MAX_LOAD=16 MIN_FREE_MB=4000
fail() { echo "ship: $*" >&2; exit 1; }

[[ $(git branch --show-current) == main ]] || fail "not on main"
[[ -z $(git status --porcelain) ]] || fail "commit your changes first"
commit=$(git rev-parse HEAD)
git push --quiet origin main

# The server is shared by many live projects and has no swap.
read -r load free < <(ssh "$DEPLOY_HOST" "awk '{printf \"%d \", \$1}' /proc/loadavg; free -m | awk '/^Mem/{print \$7}'")
((load < MAX_LOAD && free > MIN_FREE_MB)) || fail "server busy (load $load, $free MB free), try again shortly"

echo "checking and building ${commit:0:7}"
git archive "$commit" | ssh "$DEPLOY_HOST" "docker build --quiet --memory 3g --build-arg APP_COMMIT=$commit --tag $IMAGE:$commit - && docker push --quiet $IMAGE:$commit" >/dev/null &
build=$!

for _ in $(seq 1 20); do
  run=$(gh run list --workflow checks --commit "$commit" --limit 1 --json databaseId --jq '.[0].databaseId // empty')
  [[ -n $run ]] && break
  sleep 2
done
[[ -n ${run:-} ]] || fail "GitHub started no checks for this commit"
gh run watch "$run" --exit-status --interval 5 >/dev/null || fail "a check failed: gh run view $run --log-failed"
wait "$build" || fail "the server couldn't build it"

if ! curl -s -m 3 -o /dev/null "http://localhost:$TUNNEL_PORT/api/health"; then
  ssh -o ExitOnForwardFailure=yes -f -N -L "127.0.0.1:$TUNNEL_PORT:localhost:8000" "$DEPLOY_HOST"
fi
coolify app update "$DEPLOY_APP" --docker-tag "$commit" >/dev/null 2>&1
coolify deploy uuid "$DEPLOY_APP" >/dev/null 2>&1

latest_status() {
  coolify app deployments list "$DEPLOY_APP" --format json 2>/dev/null | grep -o '"status": *"[a-z_-]*"' | head -1 | cut -d'"' -f4
}

echo "switching over"
for _ in $(seq 1 60); do
  if curl -s -m 5 "$DEPLOY_URL/api/health" | grep -q "\"version\":\"$commit\""; then
    echo "live: $DEPLOY_URL (${commit:0:7})"
    exit 0
  fi
  [[ $(latest_status) == failed ]] && fail "the new version didn't become healthy, so the old one is still up. See Coolify's deployment log"
  sleep 2
done
fail "deployed, but $DEPLOY_URL doesn't answer with the new version yet"
