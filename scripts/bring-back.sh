#!/usr/bin/env bash
# Brings the newest copy of the database back into an EMPTY database, and makes sure that nothing from the past happens again.
#   scripts/bring-back.sh postgres://…/new_and_empty [copies/2027-01-03T01-00-12-345Z.age]
# Needs pg_restore, age and curl. The keys come from ~/.config/secrets/kakite.env: R2's, and KAKITE_COPY_KEY, which isn't on any server.
# When it breaks off, run it again on the same database: it goes on where it was.
# Afterwards: point DATABASE_URL at the new one, and start Kakite. Everybody with an account signs in again.
set -euo pipefail
cd "$(dirname "$0")/.."
readonly INTO=${1:?which database, new and empty?} BOX=${R2_BOX:-kakite-copies}
if [[ -z ${KAKITE_COPY_KEY:-} ]]; then set -a; . ~/.config/secrets/kakite.env; set +a; fi
readonly AT="${R2_ADDRESS:-https://$CLOUDFLARE_ACCOUNT_ID.r2.cloudflarestorage.com}/$BOX"
r2() { curl --silent --show-error --fail --aws-sigv4 'aws:amz:auto:s3' --user "$R2_ACCESS_KEY_ID:$R2_SECRET_ACCESS_KEY" "$@"; }
keys() { local from=''; while :; do local page; page=$(r2 "$AT?list-type=2&prefix=$1$from"); grep -o '<Key>[^<]*' <<<"$page" | cut -c6- || true; from=$(sed -n 's/.*<NextContinuationToken>\([^<]*\).*/\1/p' <<<"$page"); [[ -n $from ]] || break; from="&continuation-token=$(node -p 'encodeURIComponent(process.argv[1])' "$from")"; done; }

# It broke off after the copy was in and before it was settled: then only the rest is done.
half() { [[ $(psql "$INTO" -Atc "select to_regclass('noted') is not null") == t && $(psql "$INTO" -Atc "select count(*) from noted where name = 'half back'") == 1 ]]; }
FOLDER=$(mktemp -d); trap 'rm -rf "$FOLDER"' EXIT
# What was deleted since. Without that list, all of it, nothing goes in: somebody could get something back that they threw away.
list() {
  [[ $1 =~ ^[0-9a-f-]{36}$ ]] || { echo 'This copy doesn’t know which list is its own.' >&2; exit 1; }
  r2 "$AT/gone/$1" --output "$FOLDER/gone"
  [[ $(tail -1 "$FOLDER/gone") == "all $(($(wc -l < "$FOLDER/gone") - 1))" ]] || { echo 'The list of what was deleted isn’t whole.' >&2; exit 1; }
}
if half; then
  echo 'It’s half back already. Doing the rest.'
  list "$(psql "$INTO" -Atc "select says->>'id' from noted where name = 'database'")"
else
  [[ $(psql "$INTO" -Atc "select count(*) from pg_tables where schemaname = 'public'") == 0 ]] || { echo 'That database isn’t empty. This only writes into a new one.' >&2; exit 1; }
  NAME=${2:-$(keys copies%2F | tail -1)}
  [[ -n $NAME ]] || { echo 'There’s no copy there.' >&2; exit 1; }
  # The list of what was deleted goes back fifteen days. An older copy would bring back what somebody deleted before that.
  readonly DAYS=14
  [[ $NAME =~ ^copies/([0-9]{4}-[0-9]{2}-[0-9]{2})T && ! ${BASH_REMATCH[1]} < $(node -p "new Date(Date.now() - $DAYS * 864e5).toISOString().slice(0, 10)") ]] || { echo "That copy is older than $DAYS days, or it isn’t one of ours." >&2; exit 1; }
  echo "Bringing back $NAME"
  r2 "$AT/$NAME" --output "$FOLDER/locked"
  # The whole file is checked before a word of it goes into the database.
  age --decrypt --identity <(printf '%s\n' "$KAKITE_COPY_KEY") --output "$FOLDER/plain" "$FOLDER/locked"
  pg_restore --no-owner --no-privileges --file "$FOLDER/words" "$FOLDER/plain"
  list "$(sed -n 's/^database\t.*"id": "\([0-9a-f-]*\)".*/\1/p' "$FOLDER/words" | head -1)"
  # In the same step as the copy itself: whoever starts Kakite on it before it's settled gets nowhere.
  echo "insert into public.noted (name, says) values ('half back', '{}');" >> "$FOLDER/words"
  psql "$INTO" --quiet --no-psqlrc --set ON_ERROR_STOP=1 --single-transaction --file "$FOLDER/words" > /dev/null
fi
DATABASE_URL="$INTO" node packages/server/src/settle.ts "$FOLDER/gone"
