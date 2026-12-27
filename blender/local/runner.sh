#!/bin/bash
# Slazoo local render runner (Mac or PC/Git-Bash). Claude adds jobs to queue.txt; this renders them in order.
# Job line: "<script under blender/> <SHOT> [still=N] [pct=N] [out=DIR]"   e.g.  r064/shots.py S03 still=150 out=test
cd "$(dirname "$0")/../.."
B="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
if [ ! -x "$B" ]; then echo "Blender isn't in Applications yet. Install Blender 5.3 from blender.org, then double-click again."; read -r; exit 1; fi
mkdir -p frames test logs; touch queue.txt done.txt results.txt
command -v caffeinate >/dev/null && caffeinate -dims -w $$ &      # keep the Mac awake while this window is open
echo "Slazoo render runner — leave this window open (lid open, charger in). Close it to stop."
while true; do
  [ -f STOP ] && { rm -f STOP; echo "stopped"; exit 0; }
  job=$(grep -v '^[[:space:]]*$' queue.txt | grep -vxF -f done.txt | head -1)
  if [ -z "$job" ]; then echo "idle $(date +%s)" > status.txt; sleep 20; continue; fi
  set -- $job; script=$1; shot=$2; shift 2
  out=frames; extra=()
  for a in "$@"; do case $a in out=*) out=${a#out=};; *) extra+=("$a");; esac; done
  t=$(date +%s); echo "running $job since $t" > status.txt
  echo "$(date '+%H:%M') rendering: $job"
  "$B" -b --python-exit-code 1 -P "blender/$script" -- "$shot" "$out" "${extra[@]}" > "logs/${shot}_$t.log" 2>&1
  rc=$?
  echo "$job" >> done.txt
  echo "$job | rc=$rc | $(( $(date +%s) - t ))s" >> results.txt
  echo "$(date '+%H:%M') finished ($(( ($(date +%s) - t) / 60 )) min, rc=$rc)"
done
