#!/usr/bin/env bash
# Install the mirrorsmith skills into ~/.claude/skills (or $CLAUDE_SKILLS_DIR).
# Copies each skill folder and installs the co-located runtime deps so the
# helper scripts (pixelmatch/pngjs) resolve wherever the skill lives.
set -euo pipefail

SRC="$(cd "$(dirname "$0")/../.." && pwd)"          # repo root (this file is mirrorsmith/scripts/install.sh)
DEST="${CLAUDE_SKILLS_DIR:-$HOME/.claude/skills}"
mkdir -p "$DEST"

for s in mirrorsmith mirrorsmith-runtime-mirror mirrorsmith-recreate mirrorsmith-validate mirrorsmith-eval; do
  if [ -f "$SRC/$s/SKILL.md" ]; then
    rm -rf "$DEST/$s"
    cp -R "$SRC/$s" "$DEST/$s"
    echo "installed  $s"
  else
    echo "skipped    $s (not authored yet)"
  fi
done

# Runtime deps live next to the scripts so imports resolve from any CWD.
if command -v npm >/dev/null 2>&1; then
  ( cd "$DEST/mirrorsmith" && npm install --omit=dev --silent )
  echo "deps       installed in $DEST/mirrorsmith"
else
  echo "WARNING: npm not found — install pixelmatch + pngjs in $DEST/mirrorsmith manually."
fi

echo "done → $DEST"
echo "Restart Claude Code, then: \"mirror this site: <url>\""
