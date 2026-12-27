# Render pack: Blender reels on William's own computers

William has a Windows PC (RTX 3060 Ti, main renderer, not always available) and a MacBook Air (slower, always with him). Either can render alone or both at once. This replaces Kaggle for every Blender reel.

**On the computer:** Blender 5.3, plus a folder (`C:\Slazoo` on the PC, `~/Slazoo` on the Mac) holding `start.py` and the launcher for that system. Double-click it: 1 = test frames, 2 = render everything waiting, 3 = what's left. It downloads scenes, jobs and its own updates from this repo each time, so new reels need nothing copied by hand.

**Adding a reel:** put an entry in `queue.json` and push to main.
- `order`: heaviest shot first. The PC works from the front, the Mac from the back, so they meet in the middle.
- `frames`: first and last frame, inclusive. `cost`: rough time per frame relative to a plain shot. `tests`: `[shot, frame]` pairs, heaviest first, ideally one for every shot.
- Stills round: `"kind": "stills", "dest": "stills"`, and per shot `"stills": [30, 90]` instead of `frames`.
- A new reel's shots.py must take `<shot> <out_dir> [still=N]`, name frames `<shot>_####.jpg`, call `lib.setup_render`, and seed all randomness.

**How work is shared:** a shot is skipped once `reels/<reel>/plates/<shot>.mp4` is in the repo. The computers can't see each other's unfinished work, so deliver finished shots often when both are running. A shot is never split between computers (two cards give slightly different noise).

**Delivering:** finished shots appear as zips in the folder's `finished`. In a chat linked to that computer: stage the zips, `python blender/farm/collect.py <zips>`, look at the plates, commit `reels/<reel>/plates`, push. `status.json` shows progress and speed, `log.txt` the last Blender log.

**Look:** quality is never lowered. If a card runs out of memory, the same frame is drawn in smaller tiles.

**Octopus reel (27 Dec 2026):** the Mac is still on its own runner (blender/local/runner.sh), run by the MACBOOK BLENDER chat. Leave it as it is until this reel is done, then move the Mac to this pack so both computers share one queue. The Mac's S16, S01 and S02 are left out of `order`; add them back if the PC should take them over.
