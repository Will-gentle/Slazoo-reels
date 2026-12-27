#!/bin/bash
# Double-click once: rendering then starts by itself every time you log in. Double-click again to turn it off.
cd "$(dirname "$0")" || exit 1
ME="$PWD/$(basename "$0")"; P="$HOME/Library/LaunchAgents/com.slazoo.autorender.plist"
B="/Applications/Blender.app/Contents/MacOS/Blender"
if [ -f "$P" ] && [ ! -f .auto_login ]; then
  read -r -n 1 -p "Automatic rendering is on. Press T to turn it off, or any other key to start it now: " k; echo
  if [ "$k" = t ] || [ "$k" = T ]; then rm -f "$P"; echo "Turned off. If a render window is open, close it too."; exit 0; fi
elif [ ! -f "$P" ]; then
  mkdir -p "$(dirname "$P")"
  cat > "$P" <<X
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>com.slazoo.autorender</string>
<key>ProgramArguments</key><array><string>/bin/sh</string><string>-c</string><string>touch "\$0/.auto_login"; open "\$1"; open -ga Claude</string><string>$PWD</string><string>$ME</string></array>
<key>RunAtLoad</key><true/>
</dict></plist>
X
  echo "Done. From now on rendering starts by itself when you log in."
fi
rm -f .auto_login
echo "Leave this window open (minimise it if you like). Closing it stops rendering until you next log in."
while true; do
  if [ -x "$B" ]; then caffeinate -s "$B" -b --factory-startup -P "$PWD/start.py" -- auto
  else echo "Blender isn't in Applications. Install 5.3 from blender.org."; fi
  echo "$(date '+%H:%M') Next check in 15 minutes."; sleep 900
done
