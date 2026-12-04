#!/usr/bin/env bash
# Generate resized copies of every JPEG in a folder, using macOS "sips" (nothing to install).
#
#   NAME.jpg  ->  resized/NAME-tn.jpg      256px wide max
#                 resized/NAME-medium.jpg  1080px wide max
#                 resized/NAME-large.jpg   3840px wide max
#
# Images are never enlarged: if the original is already narrower than a target
# width, it is only re-compressed at that size.
# Existing outputs that are newer than their original are skipped, so it is safe to re-run.
# After changing QUALITY or the sizes, delete the resized/ folder first to regenerate everything.
#
# Usage: scripts/resize-photos.sh [source-folder]
set -euo pipefail

SRC="${1:-$HOME/Pictures/Photos/wallpapers}"
export OUT="$SRC/resized"
export QUALITY="${QUALITY:-92}"   # JPEG quality; override with QUALITY=85 scripts/resize-photos.sh
export SIZES="tn:256 medium:1080 large:3840"

mkdir -p "$OUT"

resize_one() {
  local file="$1" base name width spec suffix target out
  base="$(basename "$file")"
  name="${base%.*}"
  width="$(sips -g pixelWidth "$file" | awk '/pixelWidth/ {print $2}')"

  for spec in $SIZES; do
    suffix="${spec%%:*}"
    target="${spec##*:}"
    out="$OUT/$name-$suffix.jpg"

    if [ -s "$out" ] && [ "$out" -nt "$file" ]; then
      continue
    fi

    if [ "$width" -gt "$target" ]; then
      sips --resampleWidth "$target" -s format jpeg -s formatOptions "$QUALITY" "$file" --out "$out" >/dev/null
    else
      sips -s format jpeg -s formatOptions "$QUALITY" "$file" --out "$out" >/dev/null
    fi
  done
  echo "done: $base"
}
export -f resize_one

# Top-level JPEGs only (maxdepth 1), so the resized/ folder is never re-processed.
# Four images at a time.
find "$SRC" -maxdepth 1 -type f \( -iname '*.jpg' -o -iname '*.jpeg' \) -print0 \
  | xargs -0 -n1 -P4 bash -c 'resize_one "$0"'

echo
echo "Output folder: $OUT"
echo "Files: $(find "$OUT" -type f -name '*.jpg' | wc -l | tr -d ' ')"
