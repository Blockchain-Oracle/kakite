#!/usr/bin/env bash
# Puts the live server's private settings in Coolify, from this computer's own key files, and restarts the app.
# Run it once, and again after a key changes. It never prints a key, and neither is there while the page is built.
set -euo pipefail
cd "$(dirname "$0")/.."
source .env.deploy
if [[ ${1:-} != with-keys ]]; then exec scripts/with-keys.sh "$0" with-keys; fi

readonly TUNNEL_PORT=8001
umask 077
file=$(mktemp)
trap 'rm -f "$file"' EXIT
for name in OPENAI_KEY_APP JUDGE_CODE COMPOSIO_API_KEY; do
  [[ -n ${!name:-} ]] || { echo "live-settings: $name isn't in ~/.config/secrets" >&2; exit 1; }
  printf '%s=%s\n' "$name" "${!name}" >>"$file"
done

if ! curl -s -m 3 -o /dev/null "http://localhost:$TUNNEL_PORT/api/health"; then
  ssh -o ExitOnForwardFailure=yes -f -N -L "127.0.0.1:$TUNNEL_PORT:localhost:8000" "$DEPLOY_HOST"
fi
coolify app env sync "$DEPLOY_APP" --file "$file" --build-time=false --is-literal >/dev/null 2>&1 || { echo "live-settings: Coolify didn't take them" >&2; exit 1; }
coolify deploy uuid "$DEPLOY_APP" >/dev/null 2>&1
echo "All three are set. The live app starts again with them in about a minute."
