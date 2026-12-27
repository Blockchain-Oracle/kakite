#!/usr/bin/env bash
# Saves the login that sends the Mac app to Apple for approval. Run once per Mac:
#   bash scripts/apple-login.sh <Apple Account email>
# First copy an app-specific password on account.apple.com (Sign-In and Security). It is read from
# the clipboard, checked for its shape, kept in the Keychain, and never printed.
set -euo pipefail

email="${1:-}"
[[ "$email" == *@*.* ]] || { echo "Say which Apple Account: bash scripts/apple-login.sh you@example.com"; exit 1; }

team="$(security find-identity -v -p codesigning | sed -n 's/.*Developer ID Application.*(\([A-Z0-9]*\)).*/\1/p' | head -1)"
[[ -n "$team" ]] || { echo "There is no Developer ID certificate on this Mac."; exit 1; }

copied="$(pbpaste | tr -d '[:space:]')"
if [[ ! "$copied" =~ ^[a-z]{4}(-[a-z]{4}){3}$ ]]; then
  echo "What you copied isn't the password Apple makes for apps. Nothing was sent."
  echo "It has four groups of four letters, like abcd-efgh-ijkl-mnop."
  echo "Copy it on account.apple.com: Sign-In and Security, App-Specific Passwords. Then run this again."
  exit 1
fi

xcrun notarytool store-credentials kakite --apple-id "$email" --team-id "$team" --password "$copied"
