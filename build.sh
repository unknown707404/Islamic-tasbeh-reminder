#!/usr/bin/env bash
# ============================================
# Build packaged zips for Chrome Web Store and Firefox (AMO).
# Produces:
#   dist/islamic-tasbeeh-chrome.zip
#   dist/islamic-tasbeeh-firefox.zip
# ============================================
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
DIST="$ROOT/dist"

rm -rf "$DIST"
mkdir -p "$DIST/chrome" "$DIST/firefox"

# Files shared by both browsers
SHARED=(audio icons compat.js dhikr-audio.js background.js popup.html popup.css popup.js salah.js webgl-bg.js)

# ── Chrome build (uses offscreen document for audio) ──
for f in "${SHARED[@]}" offscreen.html offscreen.js; do
  cp -r "$ROOT/$f" "$DIST/chrome/"
done
cp "$ROOT/manifest.json" "$DIST/chrome/manifest.json"

# ── Firefox build (plays audio directly in the background page; no offscreen) ──
for f in "${SHARED[@]}"; do
  cp -r "$ROOT/$f" "$DIST/firefox/"
done
cp "$ROOT/manifest.firefox.json" "$DIST/firefox/manifest.json"

# ── Zip them (store paths relative to each build root) ──
( cd "$DIST/chrome"  && zip -qr "../islamic-tasbeeh-chrome.zip"  . -x '.*' )
( cd "$DIST/firefox" && zip -qr "../islamic-tasbeeh-firefox.zip" . -x '.*' )

echo "Built:"
echo "  $DIST/islamic-tasbeeh-chrome.zip"
echo "  $DIST/islamic-tasbeeh-firefox.zip"
