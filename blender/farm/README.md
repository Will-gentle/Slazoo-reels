# Render pack: Blender reels on William's own computers

William has a Windows PC (RTX 3060 Ti, main renderer, not always available) and a MacBook Air (slower, always with him). Either can render alone or both at once. This replaces Kaggle for every Blender reel.

**On the computer:** Blender 5.3, plus a folder (`C:\Slazoo` on the PC, `~/Slazoo` on the Mac) holding `start.py` and the launcher for that system. Double-click it: 1 = test frames, 2 = render everything waiting, 3 = what's left. It downloads scenes, jobs and its own updates from this repo each time, so new reels need nothing copied by hand.

**Automatic rendering (27 Dec 2026):** `Auto render (Windows).bat` / `Auto render (Mac).command` sits next to `start.py` in the folder. William double-clicks it once; from then on it opens at every login and checks GitHub every 15 minutes, drawing whatever is waiting (`start.py -- auto`). Double-click again to turn it off; closing the window stops it until the next login. The Mac only starts a shot on mains power. A shot that fails twice is left alone until its scene code changes: see `failed_shots`, `problem` and `last_check` in `status.json`, and `log_failed_<shot>.txt`. It waits if the ordinary launcher is already rendering.
- **Split:** `"mac": ["S16", "S01"]` on a reel gives the Mac exactly those shots and the PC the rest. Always set it, so nothing is drawn twice. The two are about equally fast (27 Dec 2026). If a computer hasn't checked in for a day, move its shots to the other one.
- **Redo a shot after fixing its scene:** set `"rev": 2` (then 3...) on the shot and delete its plate from the repo. Old frames are never reused.
- **Another stills round:** use a new `dest` (`stills2`, `stills3`).
- **Stages of a reel:** see "Fully automatic Blender reels" in claude/blender-handover.md.

**Adding a reel:** put an entry in `queue.json` and push to main.
- `order`: heaviest shot first. The PC works from the front, the Mac from the back, so they meet in the middle.
- `frames`: first and last frame, inclusive. `cost`: rough time per frame relative to a plain shot. `tests`: `[shot, frame]` pairs, heaviest first, ideally one for every shot.
- Stills round: `"kind": "stills", "dest": "stills"`, and per shot `"stills": [30, 90]` instead of `frames`.
- A new reel's shots.py must take `<shot> <out_dir> [still=N]`, name frames `<shot>_####.jpg`, call `lib.setup_render`, and seed all randomness.

**How work is shared:** before every shot, each computer fetches the queue and the list of delivered plates again (29 Dec 2026), so moving a shot in `queue.json` takes effect from the next shot. A shot already being drawn is finished, not stopped. A shot is skipped once `reels/<reel>/plates/<shot>.mp4` is in the repo. The computers can't see each other's unfinished work, so deliver finished shots often when both are running. A shot is never split between computers (two cards give slightly different noise).

**Delivering:** finished shots appear as zips in the folder's `finished`. In a chat linked to that computer: stage the zips, `python blender/farm/collect.py <zips>`, look at the plates, commit `reels/<reel>/plates`, push. `status.json` shows progress and speed, `log.txt` the last Blender log.

**Look:** quality is never lowered. If a card runs out of memory, the same frame is drawn in smaller tiles.

**Octopus reel (27 Dec 2026):** the Mac is still on its own runner (blender/local/runner.sh), run by the MACBOOK BLENDER chat. Leave it as it is until this reel is done, then move the Mac to this pack so both computers share one queue. The Mac's S16, S01 and S02 are left out of `order`; add them back if the PC should take them over.

Option 2 and automatic mode draw any missing check frames into `test` first, then carry straight on. `start.py` turns off Windows' click-to-pause (QuickEdit), the likely cause of the first PC run freezing, and updates itself.

**Freezes:** if Blender writes nothing for 15 minutes, the pack closes it and carries on from the last frame, up to 5 times a shot (`restarts_after_freeze` in status.json). Added after S06 froze on the PC at 20:16 on 27 Dec 2026.
