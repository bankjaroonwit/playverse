#!/usr/bin/env bash
# Render public/icon.svg to the PNG app icons (home-screen / PWA) with headless Edge.
# Run from the repo root after changing the logo: bash scripts/make-icons.sh
set -euo pipefail
EDGE="${EDGE:-/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe}"
tmp="$(mktemp -d)"
for size in 180 192 512; do
  name="icon-$size.png"; [ "$size" = 180 ] && name="apple-touch-icon.png"
  printf '<html><body style="margin:0"><img src="%s" width="%s" height="%s" style="display:block"></body></html>' \
    "file:///$(cygpath -m "$PWD/public/icon.svg")" "$size" "$size" > "$tmp/i.html"
  "$EDGE" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --window-size="$size,$size" --screenshot="$(cygpath -w "$PWD/public/$name")" "file:///$(cygpath -m "$tmp/i.html")" 2>/dev/null
  echo "public/$name"
done
rm -rf "$tmp"
