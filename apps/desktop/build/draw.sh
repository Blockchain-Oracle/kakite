#!/usr/bin/env bash
# Draws the two small pictures again from the hand in Kakite.icon. Run it by hand after the hand changes.
set -euo pipefail
cd "$(dirname "$0")"
hand=Kakite.icon/Assets/hand.svg
# The menu bar gives a picture its colour itself, so this one is only black and clear. 18 points high, like the Mac's own.
menu=$(sed -e 's/viewBox="0 0 1024 1024"/viewBox="180 192 664 664"/' -e 's/#d5f53b/#000/' $hand)
rsvg-convert --width 18 --height 18 -o menuTemplate.png <<< "$menu"
rsvg-convert --width 36 --height 36 -o menuTemplate@2x.png <<< "$menu"
composer="$(xcode-select -p)/../Applications/Icon Composer.app/Contents/Executables/ictool"
for scale in 1 2; do
  "$composer" Kakite.icon --export-image --output-file "drag$([[ $scale == 2 ]] && echo @2x).png" --platform macOS --rendition Default --width 64 --height 64 --scale $scale > /dev/null
done
# The same one for the page that says what to press, and the arrow behind the window that opens after the download.
"$composer" Kakite.icon --export-image --output-file ../../web/public/get/kakite.png --platform macOS --rendition Default --width 192 --height 192 --scale 1 > /dev/null
for scale in 1 2; do rsvg-convert --zoom $scale -o "disk$([[ $scale == 2 ]] && echo @2x).png" disk.svg; done
