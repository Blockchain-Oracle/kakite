#!/usr/bin/env bash
# Runs the checks against the test database. In GitHub's machines DATABASE_URL is already there.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -z ${DATABASE_URL:-} ]]; then
  scripts/db.sh
  export DATABASE_URL="postgres://kakite@127.0.0.1:${KAKITE_DB_PORT:-5477}/kakite_test"
fi
export AUTH_SECRET=only-for-the-checks-and-nowhere-else LIVE_SECRET=only-for-the-checks KEY_SECRET=only-for-the-checks-too
exec "$@"
