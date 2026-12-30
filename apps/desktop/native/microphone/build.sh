#!/usr/bin/env bash
# Builds Kakite's own microphone, the one a call can hear. It's put into the Mac by the app, and only when somebody asks for it.
set -euo pipefail
cd "$(dirname "$0")"

# What it stands on: https://github.com/gavv/libASPL, free to use (MIT). Always this very version of it.
version=633e0f70203edd87d320fc5a3cae901e1363aac5
out=../out/microphone made="../out/Kakite Microphone.driver"
if [[ "$(git -C "$out/libASPL" rev-parse HEAD 2>/dev/null || true)" != "$version" ]]; then
  rm -rf "$out/libASPL" && mkdir -p "$out/libASPL"
  git -C "$out/libASPL" init -q
  git -C "$out/libASPL" fetch -q --depth 1 https://github.com/gavv/libASPL.git "$version"
  git -C "$out/libASPL" checkout -q FETCH_HEAD
fi
rm -rf "$made" && mkdir -p "$made/Contents/MacOS" "$made/Contents/Resources"
# For both kinds of chip: the Mac's sound service itself decides which one it runs as.
clang++ -std=c++17 -O2 -bundle -arch arm64 -arch x86_64 -mmacosx-version-min=14.2 -fvisibility=hidden -Wno-deprecated-declarations -Wno-reorder-init-list -Wno-invalid-offsetof \
  -I "$out/libASPL/include" -I "$out/libASPL/src" Microphone.cpp "$out"/libASPL/src/*.cpp \
  -framework CoreFoundation -framework CoreAudio -o "$made/Contents/MacOS/Kakite Microphone"
cp Info.plist "$made/Contents/Info.plist"
cat "$out/libASPL/LICENSE" "$out"/libASPL/LICENSE.apple* > "$made/Contents/Resources/licences.txt"
# Signed here, because the app only puts in what's ours, and looks at that first. Apple wants a real time in it, for the one that people get.
who=${SIGNED_BY:-Developer ID Application}
if security find-identity -v -p codesigning | grep -q "$who"; then
  [[ ${ASK_APPLE:-false} == true ]] && time=--timestamp || time=--timestamp=none
  codesign --force --options runtime "$time" --sign "$who" "$made"
else echo "Nobody signed the microphone: this Mac has no “$who”. Kakite won’t put it in."; fi
