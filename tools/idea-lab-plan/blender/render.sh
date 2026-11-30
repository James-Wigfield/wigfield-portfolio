#!/usr/bin/env bash
# The specimen hero, end to end: shoot mock A from the live page → Cycles still → WebP in the module.
#   (dev server running: npx vite --port 5197 --strictPort)
#   bash tools/idea-lab-plan/blender/render.sh
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="$HERE/../out"
MOD="$HERE/../../../src/components/portal/modules/idea-lab-plan/specimen"
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
mkdir -p "$OUT"
node "$HERE/shoot-screen.mjs" "$OUT/screen-a.png"
W="$(cd "$OUT" && pwd -W)"
"$B" -b --python "$HERE/proof_hero.py" -- --screen "$W/screen-a.png" --out "$W/proof-hero.png" --samples 160 --w 1600 --h 900 2>&1 | grep -E "^REPORT"
python -I "$HERE/post.py" "$OUT/proof-hero.png" "$MOD/proof-hero.webp"
