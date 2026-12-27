#!/usr/bin/env bash
# Build the Mac app for Apple and Intel Macs, have Apple approve it, and put it on our server.
# Everyone who has the app gets it by itself within a few hours. Raise the version in apps/desktop/package.json first.
# Once per Mac, whoever owns the Apple account runs: xcrun notarytool store-credentials kakite
# Reads DEPLOY_HOST (ssh name), DEPLOY_APP (Coolify id) and DEPLOY_URL from .env.deploy, which stays out of git.
set -euo pipefail
cd "$(dirname "$0")/.."
source .env.deploy

export APPLE_KEYCHAIN_PROFILE=kakite
readonly OUT=apps/desktop/dist/release
fail() { echo "ship-mac: $*" >&2; exit 1; }

[[ -z $(git status --porcelain) ]] || fail "commit your changes first"
version=$(node -p "require('./apps/desktop/package.json').version")
live=$(curl -sf "$DEPLOY_URL/mac/latest-mac.yml" | awk '/^version:/{print $2}' || true)
newest=$(printf '%s\n%s\n' "$live" "$version" | sort -V | tail -1)
[[ $version != "$live" && $newest == "$version" ]] || fail "version $version isn't newer than the live $live"
xcrun notarytool history --keychain-profile "$APPLE_KEYCHAIN_PROFILE" >/dev/null 2>&1 || fail "no Apple login saved. Run: xcrun notarytool store-credentials $APPLE_KEYCHAIN_PROFILE"

echo "building $version"
rm -rf "$OUT"
pnpm --filter @app/desktop release >/dev/null || fail "the build failed. See: pnpm --filter @app/desktop release"

# The builder only warns when Apple hasn't approved it. On anyone else's Mac it would be blocked.
for app in "$OUT"/mac/*.app "$OUT"/mac-arm64/*.app; do
  xcrun stapler validate -q "$app" || fail "Apple's approval isn't attached to $app"
  spctl --assess --type execute "$app" || fail "macOS would refuse to open $app"
done

send() {
  local name=$1
  # Under another name until it's whole.
  ssh "$DEPLOY_HOST" "docker exec -i \$(docker ps -qf name=$DEPLOY_APP | head -1) sh -c 'mkdir -p /data/mac && cat > /data/mac/$name.part && mv /data/mac/$name.part /data/mac/$name'" <"$OUT/$name"
}
echo "sending"
for chip in arm64 x64; do
  for kind in dmg zip zip.blockmap; do send "Kakite-$version-$chip.$kind"; done
done
# Last, so no Mac is told about a version that isn't here yet.
send latest-mac.yml

size=$(curl -sIL "$DEPLOY_URL/mac/Kakite.dmg" | tr -d '\r' | awk 'tolower($1)=="content-length:"{n=$2} END{print n}')
[[ $size == $(stat -f %z "$OUT/Kakite-$version-arm64.dmg") ]] || fail "the live download isn't the file we sent"

# The download page says "soon" until this file names a version. The page is made ahead of time, so it needs its own deploy.
cat >packages/core/src/constants/mac-release.ts <<TS
/** The Mac app people can download now. Written by scripts/ship-mac.sh once Apple has approved it and it's on our server. */
export type MacRelease = { version: string; on: string; megabytes: number }
export const MAC_RELEASE = { version: '$version', on: '$(date +%F)', megabytes: $((size / 1000000)) } as MacRelease | undefined
TS
echo "live: $DEPLOY_URL/mac/Kakite.dmg ($version)"
echo "Now commit packages/core/src/constants/mac-release.ts and run: pnpm ship"
