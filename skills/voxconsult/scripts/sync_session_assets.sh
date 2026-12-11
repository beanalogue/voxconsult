#!/usr/bin/env bash
# Refresh the shipped session app (skills/voxconsult/assets/session) from the
# development copy (web/). Run after changing anything under web/.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
SRC="$ROOT/web"
DEST="$ROOT/skills/voxconsult/assets/session"
mkdir -p "$DEST"
cp "$SRC"/index.html "$SRC"/styles.css "$SRC"/app.js "$SRC"/data.js "$SRC"/i18n.js "$SRC"/i18n-scen.js "$DEST"/
echo "synced web/ → $DEST"
