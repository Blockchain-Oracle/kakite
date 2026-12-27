#!/usr/bin/env bash
# Draws each .html here at 2x, wide for a laptop and tall for a phone, with the Chrome on this Mac: bash .github/diagrams/render.sh
# The README shows the wide PNGs. The docs show whichever fits the screen.
set -euo pipefail
cd "$(dirname "$0")"
readonly CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
draw() {
  local name=$1 shape=$2 width=$3 height=$4
  "$CHROME" --headless --hide-scrollbars --allow-file-access-from-files --force-device-scale-factor=2 --virtual-time-budget=4000 \
    --window-size="$width,$height" --screenshot="$PWD/../assets/$name-$shape.png" "file://$PWD/$name.html" 2>/dev/null
  magick "../assets/$name-$shape.png" -resize "$((width * 8 / 5))x" -quality 88 "../../apps/web/public/docs/$name-$shape.webp"
}
draw sentence wide 1360 640
draw sentence tall 620 1330
draw system wide 1360 720
draw system tall 620 1680

# What a link to it looks like in a chat: one for each language, and for the pages that are only in English.
card() {
  "$CHROME" --headless --hide-scrollbars --allow-file-access-from-files --virtual-time-budget=4000 --window-size=1200,630 \
    --screenshot="$PWD/card.png" "file://$PWD/card.html?title=$(jq -rn --arg words "$2" '$words | @uri')" 2>/dev/null
  magick card.png -quality 86 "../../apps/web/public/cards/$1.jpg"
  rm card.png
}
mkdir -p ../../apps/web/public/cards
card en 'Turn ASL into written English'
card es 'Convierte la ASL en inglés escrito'
card fr 'De l’ASL à l’anglais écrit'
card pt 'Da ASL para o inglês escrito'
card docs 'How it turns signing into English, step by step'
card demo 'See it work. You don’t need to know how to sign.'

# The README's banner.
"$CHROME" --headless --hide-scrollbars --allow-file-access-from-files --force-device-scale-factor=2 --virtual-time-budget=4000 --window-size=1280,640 --screenshot="$PWD/../assets/banner.png" "file://$PWD/banner.html" 2>/dev/null
