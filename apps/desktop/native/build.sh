#!/usr/bin/env bash
# Builds the Swift part into the one file that Electron loads. For M chips only: that's what Kakite's app is for.
set -euo pipefail
cd "$(dirname "$0")"

target=arm64-apple-macos14.2
headers=$(node -p "require('node:path').resolve(process.execPath, '../../include/node')")
mkdir -p out
clang -c addon.c -o out/addon.o -target $target -O2 -Wall -Wextra -Werror -I "$headers"
swiftc Sources/*.swift out/addon.o -o out/mac.node \
  -emit-library -module-name KakiteMac -target $target -swift-version 6 -O -warnings-as-errors \
  -Xlinker -bundle -Xlinker -undefined -Xlinker dynamic_lookup
