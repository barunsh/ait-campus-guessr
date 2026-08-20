#!/usr/bin/env bash
# Import iPhone photos as game locations.
#
#   ./scripts/import-photos.sh "/path/to/photo folder"
#
# For each HEIC/JPG in the folder this:
#   1. reads the GPS coordinates out of the photo's metadata,
#   2. converts and downsizes it into public/locations/,
#   3. STRIPS ALL METADATA from the copy that gets served, and
#   4. prints a ready-to-paste LOCATIONS entry.
#
# Step 3 is the one that matters. A photo served with its GPS EXIF intact hands
# the exact answer to anyone who downloads the image, which defeats the whole
# point of withholding coordinates from player clients.
#
# macOS only (uses sips and mdls). Needs python3 with Pillow for the strip.
set -euo pipefail

SRC="${1:-}"
if [[ -z "$SRC" || ! -d "$SRC" ]]; then
  echo "usage: $0 <folder of photos>" >&2
  exit 1
fi

DEST="$(cd "$(dirname "$0")/.." && pwd)/public/locations"
mkdir -p "$DEST"

shopt -s nullglob nocaseglob
files=("$SRC"/*.heic "$SRC"/*.jpg "$SRC"/*.jpeg)
if (( ${#files[@]} == 0 )); then
  echo "no photos found in $SRC" >&2
  exit 1
fi

echo "// paste into src/data/locations.js"
i=0
for f in "${files[@]}"; do
  stem="$(basename "${f%.*}")"
  lat="$(mdls -raw -name kMDItemLatitude "$f" 2>/dev/null || true)"
  lng="$(mdls -raw -name kMDItemLongitude "$f" 2>/dev/null || true)"

  if [[ -z "$lat" || "$lat" == "(null)" ]]; then
    echo "  // SKIPPED $stem — no GPS in this photo, add lat/lng by hand" >&2
    continue
  fi

  sips -s format jpeg -s formatOptions 82 --resampleHeightWidthMax 1600 \
       "$f" --out "$DEST/$stem.jpg" >/dev/null

  python3 - "$DEST/$stem.jpg" <<'PY'
from PIL import Image
import sys
p = sys.argv[1]
im = Image.open(p).convert('RGB')
clean = Image.new('RGB', im.size)
clean.putdata(list(im.getdata()))          # new pixels only, no metadata
clean.save(p, 'JPEG', quality=82, optimize=True, progressive=True)
PY

  i=$((i+1))
  printf "  {\n    id: %d,\n    name: 'RENAME ME',\n    imageUrl: '/locations/%s.jpg',\n    lat: %.6f,\n    lng: %.6f,\n  },\n" \
    "$i" "$stem" "$lat" "$lng"
done

echo >&2
echo "Imported $i photo(s) into public/locations/." >&2
echo "Check every coordinate sits inside CAMPUS_BOUNDS in src/lib/map.js —" >&2
echo "a truth marker outside the bounds cannot be reached on the guess map." >&2
