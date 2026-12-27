#!/bin/bash
# S06 rev 3: the PC drew 302-402, the Mac draws the last four frames (reels/064-octopus-arms/s06_tail). Run from the repo root once those are in.
set -e
R=reels/064-octopus-arms; D=$(mktemp -d); mkdir "$D/f"
unzip -q $R/partial/S06_r3_0302-0402.zip -d "$D/f"; cp $R/s06_tail/S06_040[3-6].jpg "$D/f/"
[ "$(ls "$D/f" | wc -l)" = 105 ] || { echo "Not all 105 frames are here"; exit 1; }
(cd "$D/f" && zip -q -0 "$D/064-octopus-arms__plates__S06__r3.zip" *.jpg)
python3 blender/farm/collect.py "$D/064-octopus-arms__plates__S06__r3.zip"
echo "Compare frames 402 and 403 for a visible step in noise or colour before pushing S06.mp4."
