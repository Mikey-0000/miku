#!/usr/bin/env bash
# Upscale your Miku artwork to real HD and write the site's JPEG + WebP files.
#
#   1. Put your original images in  art-originals/  named miku-01.png … miku-10.png (png/jpg/webp all work).
#   2. Install Real-ESRGAN (ncnn-vulkan build, runs on any GPU): https://github.com/xinntao/Real-ESRGAN/releases
#      and make sure `realesrgan-ncnn-vulkan` is on your PATH. `ffmpeg` is needed too.
#   3. Run:  tools/upscale-art.sh          (AI upscale, best quality)
#            tools/upscale-art.sh --plain  (no AI: high-quality Lanczos resize only)
#   4. Commit the changed files in public/miku/ and push.
#
# The long side is capped at 2560 px so the site stays fast. Sharper files are bigger: if `npm run budget`
# complains about picture sizes, raise "maxFileBytes" in budget.json on purpose.
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=art-originals
OUT=public/miku
MODE="${1:-ai}"
MODEL="${MODEL:-realesrgan-x4plus-anime}"   # made for illustrations; use realesrgan-x4plus for photos
MAXSIDE=2560
[ -d "$SRC" ] || { echo "Put your originals in $SRC/ first."; exit 1; }
command -v ffmpeg >/dev/null || { echo "ffmpeg is required."; exit 1; }
if [ "$MODE" != "--plain" ]; then command -v realesrgan-ncnn-vulkan >/dev/null || { echo "realesrgan-ncnn-vulkan not found (use --plain for a non-AI resize)."; exit 1; }; fi
mkdir -p "$OUT"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
shopt -s nullglob nocaseglob
for f in "$SRC"/*.{png,jpg,jpeg,webp}; do
  name="$(basename "${f%.*}")"
  in="$f"
  if [ "$MODE" != "--plain" ]; then
    realesrgan-ncnn-vulkan -i "$f" -o "$TMP/$name.png" -n "$MODEL" -s 4 >/dev/null 2>&1
    in="$TMP/$name.png"
  fi
  # scale so the long side is MAXSIDE (never below the AI result's size unless it is larger), keep aspect, even dimensions
  vf="scale='if(gt(iw,ih),min($MAXSIDE,iw*4),-2)':'if(gt(iw,ih),-2,min($MAXSIDE,ih*4))':flags=lanczos"
  [ "$MODE" == "--plain" ] && vf="scale='if(gt(iw,ih),$MAXSIDE,-2)':'if(gt(iw,ih),-2,$MAXSIDE)':flags=lanczos,unsharp=5:5:0.5"
  ffmpeg -v error -y -i "$in" -vf "$vf" -q:v 2 "$OUT/$name.jpg"
  ffmpeg -v error -y -i "$in" -vf "$vf" -quality 86 "$OUT/$name.webp"
  echo "✔ $name → $(identify -format '%wx%h' "$OUT/$name.jpg" 2>/dev/null || ffprobe -v error -show_entries stream=width,height -of csv=p=0 "$OUT/$name.jpg")"
done
echo "Done. Run: npm run build && npm run budget"
