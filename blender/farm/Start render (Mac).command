#!/bin/bash
cd "$(dirname "$0")" || exit 1
B="/Applications/Blender.app/Contents/MacOS/Blender"
if [ ! -x "$B" ] || ! "$B" --version | grep -q "Blender 5\.3"; then
  echo "Blender 5.3 isn't installed yet. Get it from blender.org, drag it into Applications, then open this again."
  read -r -p "Press Return to close."; exit 1
fi
printf "\n  1  Test one frame (do this first on a new computer)\n  2  Render everything that's waiting\n  3  Show what's left\n\n"
read -r -n 1 -p "Press 1, 2 or 3: " k; echo
case "$k" in 1) M=test;; 3) M=status;; *) M=go;; esac
echo; echo "Keep the lid open and the charger in. Closing this window stops the render; start it again later and it carries on."
caffeinate -is "$B" -b --factory-startup -P "$PWD/start.py" -- "$M"
read -r -p "Press Return to close."
