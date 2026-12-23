#!/usr/bin/env bash
# Copy a reel's voices (with the approved studio polish) and word timings into remotion/public.
set -euo pipefail
d=${1%/}; id=$(basename "$d"); dst=remotion/public/reels/$id
mkdir -p "$dst"
for w in "$d"/voice*.wav; do
  ffmpeg -v error -y -i "$w" -af "$(cat voice/polish.txt)" "$dst/$(basename "$w")"
done
cp "$d"/words*.json "$dst/"
# Method 3 (Blender) reels: the rendered picture plates
if [ -d "$d/plates" ]; then mkdir -p "$dst/plates" && cp "$d"/plates/*.mp4 "$dst/plates/" 2>/dev/null || true; fi
