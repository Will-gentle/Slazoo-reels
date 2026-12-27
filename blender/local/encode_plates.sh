#!/bin/bash
# Turn rendered frames into plates for reel 064, but only for shots whose frames are all there and intact.
# Run in device_bash (needs ffmpeg), from anywhere:  bash blender/local/encode_plates.sh [S01 S02 ...]
# Frame ranges match T in r064/shots.py; ffmpeg settings match blender/kernel_runner.py (as used for S09-S15).
cd "$(dirname "$0")/../.." || exit 1
mkdir -p plates; bad=0
[ $# -eq 0 ] && set -- S01 S02 S03 S04 S05 S06 S07 S08 S16
for s in "$@"; do
  case $s in S01) a=0 b=51;; S02) a=51 b=110;; S03) a=110 b=176;; S04) a=176 b=223;; S05) a=223 b=302;;
    S06) a=302 b=406;; S07) a=406 b=499;; S08) a=499 b=626;; S16) a=1171 b=1194;; *) echo "$s: unknown shot"; bad=1; continue;; esac
  miss=""; broken=""
  for ((f=a; f<=b; f++)); do
    p=$(printf 'frames/%s_%04d.jpg' "$s" "$f")
    if [ ! -s "$p" ]; then miss="$miss $f"
    elif [ "$(tail -c 2 "$p" | od -An -tx1 | tr -d ' \n')" != "ffd9" ]; then broken="$broken $f"; fi   # cut-off JPEG
  done
  if [ -n "$miss$broken" ]; then echo "$s: NOT READY - missing: $(echo $miss | wc -w), cut off:${broken:- none}"; bad=1; continue; fi
  ffmpeg -v error -y -framerate 30 -start_number $a -i "frames/${s}_%04d.jpg" -frames:v $((b-a+1)) -c:v libx264 -preset slow -crf 12 -pix_fmt yuv420p -movflags +faststart "plates/$s.mp4" \
    && echo "$s: ok, $((b-a+1)) frames" || { echo "$s: ffmpeg failed"; bad=1; }
done
exit $bad
