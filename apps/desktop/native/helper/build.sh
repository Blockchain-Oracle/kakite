#!/usr/bin/env bash
# Builds the small program that puts Kakite's microphone into the Mac.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p ../out/helper
swiftc main.swift -o ../out/helper/Kakite -target arm64-apple-macos14.2 -swift-version 6 -O -warnings-as-errors
# By us, and with nothing it may do. So packing the app leaves it alone.
made=../out/helper/Kakite who=${SIGNED_BY:-Developer ID Application}
if security find-identity -v -p codesigning | grep -q "$who"; then
  [[ ${ASK_APPLE:-false} == true ]] && time=--timestamp || time=--timestamp=none
  codesign --force --options runtime "$time" --identifier dev.blockchainoracle.signing.helper --sign "$who" "$made"
else
  echo "Not signed: “$who” isn’t in this Mac’s keychain."
fi
