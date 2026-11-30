#!/usr/bin/env bash
# Render every look-test frame and board plate, then grade them into the module as WebP.
#   bash tools/house-horror-plan/blender/render_all.sh <scratch dir with ground/first/exterior .blend copies>
set -euo pipefail
SCR="$1"
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="$HERE/../out"
MOD="$HERE/../../../src/components/portal/modules/house-horror-plan"
for shot in street title hide inside landing key play sheet penthouse; do
  "$B" -b "$SCR/ground.blend" --python "$HERE/look_test.py" -- --scratch "$SCR" --shot "$shot" \
    --out "$(cd "$OUT" && pwd -W)/look-$shot.png" --samples 256 --w 1600 --figure 2>&1 | grep -E "^REPORT" > "$OUT/look-$shot.report.json" || true
  g=0.03; v=0.28
  [ "$shot" = "sheet" ] && g=0.02 && v=0.2
  python -I "$HERE/post.py" "$OUT/look-$shot.png" "$MOD/look-$shot.webp" --grain "$g" --vignette "$v" --quality 86 > /dev/null
  cat "$OUT/look-$shot.report.json"
done
