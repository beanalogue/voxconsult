#!/usr/bin/env bash
# Refresh the shipped copies of the session app from the development copy (web/):
#   docs/                              — the GitHub Pages build (audio included)
#   skills/voxconsult/assets/session/  — the skill's reference app (code only;
#                                        the pre-rendered audio stays on the Pages
#                                        site, so a local copy falls back to the
#                                        browser voice instead of shipping 14 MB)
# Run after changing anything under web/.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
SRC="$ROOT/web"
DOCS="$ROOT/docs"
DEST="$ROOT/skills/voxconsult/assets/session"

CODE=(index.html styles.css app.js data.js i18n.js i18n-scen.js i18n-zh.js i18n-scen-zh.js i18n-v05.js i18n-v051.js voxcodec.js byok.js)

mkdir -p "$DOCS" "$DEST"
for f in "${CODE[@]}"; do cp "$SRC/$f" "$DOCS/$f"; done
rm -rf "$DOCS/audio"
cp -r "$SRC/audio" "$DOCS/audio"

for f in "${CODE[@]}"; do cp "$SRC/$f" "$DEST/$f"; done
mkdir -p "$DEST/audio"
cat > "$DEST/audio/manifest.js" <<'JS'
/* The pre-rendered interviewer audio lives with the demo (docs/audio, 14 MB).
   This copy carries an empty manifest so the session app falls back to the
   browser voice and makes no missing-file requests. */
window.VOX_VOICE = { entries: {} };
JS

echo "synced web/ → $DOCS (code + audio) and $DEST (code + empty manifest)"
