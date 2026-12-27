#!/usr/bin/env bash
# Runs a command with this computer's own development keys. They live outside the repo, one file per service.
set -euo pipefail
for file in ~/.config/secrets/iris-speak.env ~/.config/secrets/openai.env; do
  if [[ -f $file ]]; then set -a; source "$file"; set +a; fi
done
export OPENAI_KEY_APP="${OPENAI_KEY_APP:-${OPENAI_API_KEY:-}}"
unset OPENAI_API_KEY
exec "$@"
