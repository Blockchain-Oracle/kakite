#!/usr/bin/env bash
# Builds the Swift part into one file that Electron loads, for Apple and Intel Macs.
set -euo pipefail
cd "$(dirname "$0")"

min_macos=14.2
headers=$(node -p "require('node:path').resolve(process.execPath, '../../include/node')")
mkdir -p out

build_for() {
  local arch=$1
  local target="$arch-apple-macos$min_macos"
  clang -c addon.c -o "out/addon-$arch.o" -target "$target" -O2 -Wall -Wextra -Werror -I "$headers"
  swiftc Sources/*.swift "out/addon-$arch.o" -o "out/mac-$arch.node" \
    -emit-library -module-name KakiteMac -target "$target" -swift-version 6 -O -warnings-as-errors \
    -Xlinker -bundle -Xlinker -undefined -Xlinker dynamic_lookup
}

build_for arm64 & arm=$!
build_for x86_64 & intel=$!
wait $arm
wait $intel
lipo -create out/mac-arm64.node out/mac-x86_64.node -output out/mac.node
