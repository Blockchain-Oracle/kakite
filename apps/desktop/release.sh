#!/usr/bin/env bash
# Makes the Mac app that people download, and the one it updates itself to.
#   release.sh 0.2.0          for this computer, to try it
#   ASK_APPLE=true release.sh 0.2.0    the same, and Apple looks at it
#   KAKITE_ADDRESS=https://… LIVE_ADDRESS=wss://… release.sh 0.2.0    for people. Apple has to have looked at it, or nothing is made.
# What comes out is in dist/give: two files, newest.json, which says which version everybody gets, and versions.txt, which says what each was made from.
# A bad one is out? 1. Put the good one's name back in newest.json (its file is kept as newest-VERSION.json), so nobody else gets the bad one.
# 2. Release the good one's commit again under the next number. A Mac never goes back to a smaller number by itself.
set -euo pipefail
cd "$(dirname "$0")"
version=${1:?which version, like 0.2.0}
[[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "“$version” isn’t a version like 0.2.0"; exit 1; }
address=${KAKITE_ADDRESS:-http://localhost:3400} give=${GIVE:-$PWD/dist/give}
[[ $address == https://* ]] && isForPeople=true || isForPeople=false
export ASK_APPLE=${ASK_APPLE:-false}; if $isForPeople; then ASK_APPLE=true; fi
[[ $isForPeople == true && -n $(git status --porcelain -- . ../../packages) ]] && { echo "Something here isn’t committed, so nobody could make this one again."; exit 1; }
[[ -e $give/Kakite-$version.zip && $isForPeople == true ]] && { echo "$version is out already. What people have can’t change, so take the next number."; exit 1; }
if $isForPeople; then
  # A trial build shows nothing on the screen. Everybody's Kakite would look dead.
  [[ -z ${KAKITE_TRY:-} ]] || { echo "KAKITE_TRY is on. That’s only for trying it here."; exit 1; }
  [[ ${LIVE_ADDRESS:-} == wss://* ]] || { echo "LIVE_ADDRESS has to be there too, and begin with wss://"; exit 1; }
fi
# Known before the long build, and not after it.
if $ASK_APPLE; then asc notarization list > /dev/null 2>&1 || { echo "Apple can’t look at it: the App Store tool on this Mac isn’t signed in. See: asc auth status"; exit 1; }; fi

native/build.sh
native/microphone/build.sh
native/helper/build.sh
node ../../scripts/big-files.mjs
KAKITE_ADDRESS=$address npx electron-vite build
rm -rf dist/release
npx electron-builder --mac --config electron-builder.give.yml --publish never -c.extraMetadata.version="$version" $($ASK_APPLE || echo -c.mac.timestamp=none)

# Looked at the way somebody's Mac gets it: unpacked again, and not the folder it was made in. Packing once broke Apple's signature for other people's apps.
look=$(mktemp -d); trap 'rm -rf "$look"' EXIT
ditto -xk "dist/release/Kakite-$version.zip" "$look"
codesign --verify --deep --strict "$look/Kakite.app"
[[ $(defaults read "$look/Kakite.app/Contents/Info" CFBundleShortVersionString) == "$version" ]]
if $ASK_APPLE; then xcrun stapler validate "$look/Kakite.app"; spctl --assess --type execute "$look/Kakite.app"; fi

mkdir -p "$give"
cp "dist/release/Kakite-$version.dmg" "dist/release/Kakite-$version.zip" "$give/"
node --input-type=module -e '
  import { createHash } from "node:crypto"
  import { readFileSync, renameSync, statSync, writeFileSync } from "node:fs"
  const [give, version] = process.argv.slice(1), zip = readFileSync(`${give}/Kakite-${version}.zip`)
  const newest = { version, at: new Date().toISOString(), bytes: statSync(`${give}/Kakite-${version}.dmg`).size, zip: { bytes: zip.length, sha256: createHash("sha256").update(zip).digest("hex") } }
  writeFileSync(`${give}/newest-${version}.json`, JSON.stringify(newest))
  // Beside its place first, and last of all: nobody is told of a version that is not whole.
  writeFileSync(`${give}/newest.json.new`, JSON.stringify(newest)); renameSync(`${give}/newest.json.new`, `${give}/newest.json`)
' "$give" "$version"
echo "$version $(git rev-parse --short HEAD) $(date -u +%FT%TZ) $address" >> "$give/versions.txt"
echo "Kakite $version is in $give. $($ASK_APPLE && echo 'Apple looked at it.' || echo 'Apple hasn’t looked at it.') $($isForPeople || echo 'Only for this computer.')"
