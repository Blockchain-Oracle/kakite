#!/usr/bin/env bash
# Kakite's own Postgres for this computer, in .data/ (never in git). Starts it if it isn't running, and makes both databases:
# one to use while building, one that the checks empty every time.
set -euo pipefail
cd "$(dirname "$0")/.."
# Without it, Postgres on a Mac stops at start: "became multithreaded during startup".
export LC_ALL=en_US.UTF-8
readonly DIR=$PWD/.data/postgres PORT=${KAKITE_DB_PORT:-5477}

if [[ ! -d $DIR ]]; then
  mkdir -p "$(dirname "$DIR")"
  initdb --pgdata "$DIR" --username kakite --auth trust --encoding UTF8 --locale C >/dev/null
fi
if ! pg_ctl status --pgdata "$DIR" >/dev/null 2>&1; then
  pg_ctl start --wait --silent --pgdata "$DIR" --log "$DIR.log" --options "-p $PORT -c listen_addresses=127.0.0.1 -c unix_socket_directories=''" >/dev/null
fi
for name in kakite kakite_test; do
  psql -h 127.0.0.1 -p "$PORT" -U kakite -d postgres -Atc "select 1 from pg_database where datname = '$name'" | grep -q 1 || createdb -h 127.0.0.1 -p "$PORT" -U kakite "$name"
done
