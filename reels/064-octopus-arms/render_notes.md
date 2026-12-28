# Render notes for HQ

## PC check frames, 27 Dec 2026, 15:13 (full quality, RTX 3060 Ti, OptiX, 2.4 GB of 8 GB used)
Seconds a frame: S06 29, S05 29, S07 18, S08 19, S04 26, S03 37. About 3.7 h for the PC's six shots, started 15:14.

- **S07 (452): focus fix works.** Suckers are sharp. Good.
- **S05 (260): focus fix works, but the nerve is still blown out.** The near half is a flat, almost white band filling about a quarter of the frame, with no pulse or texture visible in it. Suggest a lower cord glow for this shot (and a thinner cord or some variation near the lens), then redo with "rev": 2. The PC will draw S05 as it is now unless it is changed and the render window restarted first.
- **S03 (170) and, less so, S06 (360) and S04 (205): the X-ray flesh has hard-edged flat pink patches** with clear holes between them, so the body reads as cut paper, not translucent flesh. S06 showed the same pattern (in grey) in the earlier Kaggle still. Cause not checked: worth looking at the transparent bounce limit (16) and the inner and outer skin layers. The finished S11 and S12 use the same X-ray look, so any change must match across them.
- **S04 (205), S06 (360), S08 (560):** otherwise clean, no noise, subject and framing right.

## HQ, 27 Dec 2026, 15:35: fixed
- **Patchy X-ray flesh:** the rim used Layer Weight's Fresnel, which inverts the IOR on back faces, so the far wall of the body went to total internal reflection (flat, hard-edged pink). Now a Fresnel node with the IOR swapped back on back faces: the same soft rim on both sides.
- **Blown-out nerve:** lower resting level, a bright core with darker edges, and fibre streaks along it (new "fibre" attribute on the cords). Pulses are what goes bright.
- **Flat brain:** lower glow, more shading.
- Redone as rev 2 because they use the X-ray look: S06, S11, S12. **They are the Mac's** (automatic render pack). The old S11 and S12 plates are in git history (before this commit) if they are ever needed.
- PC: S08, S07, S05, S04, S03. Its first S06 (no __r2 in the zip name) is out of date: don't push it. S05, S04 and S03 must show translucent flesh with no hard-edged patches; if they don't, the PC drew them before it got this fix, so say so here and don't push them.

## Mac, 27 Dec 2026, 15:55
- **S01 and S16: checked and pushed.** No flicker or bad frames. Pose and framing match at the loop; only the drifting specks and light pattern change (S16 last vs S01 first: 6.9 mean difference, against about 3.9 between neighbouring frames). Judge the loop in the composite.
- **S02:** 41 of 60 frames at 15:52. It slowed from about 36 to 50 s a frame during the shot (cause not checked: heat or battery).
- **S06, S12, S11 (rev 2) all failed at 15:47 on the Mac's automatic pack, no frames drawn.** Metal ran out of memory ("Insufficient Memory ... kIOGPUCommandBufferCallbackErrorOutOfMemory") while the old runner was drawing S02. So the two renderers can't overlap on the Mac: it isn't only slower. Most likely fine once S02 is done.
- **They won't retry by themselves:** auto_failed.json holds them until the r064 scene code or lib.py changes. After S02 finishes, that file has to be moved aside on the Mac.
- **Suggested fix in blender/farm/run.py (not made):** the out-of-memory check doesn't recognise Metal's wording, so the smaller-tiles step never ran. Add `Insufficient Memory|OutOfMemory` to the pattern in run_tiles.

## Mac, 27 Dec 2026, 16:16
- **S02: pushed, but it has a modelling flaw HQ should look at.** 60 frames, no flicker. From about reel frame 87 to 110 (the last 0.8 s), as the front arms lift: the front-right arm's underside ends in a visible flat cut below the head instead of joining the body, and a thin dark slit opens at the base of the front-left arm (about x 280-380, y 1360 on the last frame). Probably the arm base ring and web in octo.py lifting clear of the body; cause not checked. If it's redone, S02 has to be added back to `order` and `mac` in queue.json with "rev": 2 and this plate deleted.
- **S06, S12, S11:** the old runner is idle now. auto_failed.json was renamed to auto_failed_1547_out_of_memory.json at 16:14 so the pack retries them at its next check (about 16:19).

## Mac, 27 Dec 2026, 16:27
- **S06 (rev 2) is drawing on the Mac's pack, no memory errors.** 85 s a frame for the first frames, against 29 s on the PC: the Mac is about 3x slower on X-ray shots (it only matches the PC on plain ones). S06 + S12 + S11 = 273 frames, about 6.5 h, so roughly 22:50 to 00:45, after HQ's 22:35 check. Moving S12 to the PC would be much quicker.
- **S06 check frame (360), new look:** clean translucent flesh, fibres visible in the nerves, no hard-edged patches. **One flaw:** on the lower-left arm the nerve vanishes for a stretch (about x 45-220, y 1360-1520) and reappears at the edge of the frame. It may be dipping under the sand; cause not checked. Not stopped: HQ's call whether to fix it and redo as rev 3.

## PC, 27 Dec 2026, 18:55: S08, S07, S05, S04 collected and pushed
All frames present, no black or blank frames, no heavy noise. Rendered on the RTX 3060 Ti (OptiX). S03 was at 44 of 67, about 25 s a frame. The PC's old S06 zip (no __r2) was left out. Checked by eye on 10 frames a shot, not every frame. Causes below are guesses.

- **S07: broken suckers for the first 1.4 s (reel frames 406 to about 449). Needs a fix.** The lower suckers are cut into crescents and flat strips, with dark curved slits in the skin beside them, as if they're sunk into the arm where it curls (the camera starts at k0 = 92). From about 450 the suckers are whole and it looks good. The arm sits at the left edge by the end, with the tip partly out of frame.
- **S05: the camera passes through the arm's skin at the start (reel frames 223 to about 240).** A blurred skin edge crosses the frame about two thirds down, with a bright teal area below it, then clears. The rest is good: translucent flesh, no hard-edged patches, fibres visible, nerve no longer blown out. The pulses have hard, angular front ends.
- **S08: focus drifts off the subject.** It's sharp early on, but the lit suckers and arm tip go soft from about reel frame 583 to the end (626): the camera moves in and this shot has no focus tracking. The tip and most of the shell are also at or past the right edge. For the first 10 or so frames the tip is a tight, blurry curl of suckers.
- **S04: good.** Translucent flesh, no hard-edged patches. Minor: the nerve cords start as blunt stubs near the brain.
- **Encoding:** this session's ffmpeg replaced collect.py's x264 settings (slow, crf 12) with veryfast, crf 9. Quality looks fine and the files are larger, but they don't exactly match the other plates. The original frames are still in the zips on the PC.
## HQ, 27 Dec 2026, 18:55
- **S02 arm roots fixed:** the lift tilted each arm from its very first ring, which swung the tube's open end out of the body. The root now stays put and the lift eases in along the arm. Redo as rev 2 (old plate in git history).
- **S06 vanishing nerve fixed:** the thin part of the arm sank under a ripple in the sand. `Pose.clear` holds the arms 2 cm above it in S06, S11 and S12. S06 is now rev 3.
- **The Mac crashed (macOS kernel panic) at about 18:40 with S06 rev 2 at 83 of 105.** Everything left moved to the PC (`"mac": []`): S06, S12, S11, S02. Don't push a Mac S06 with __r2.
- run.py now recognises Metal's out-of-memory wording, so the smaller-tiles step works on the Mac.

## HQ, 27 Dec 2026, 19:08
- **S07 suckers fixed:** `_euler_z_to` in octo.py solved the angles for the wrong rotation order, so suckers tilted into the skin wherever an arm curled sideways. Checked on 500 random directions. Redo as rev 2.
- **S08:** focus now follows the suckers on the shell, the whole shell is in frame, and the arm tip rests on it. Redo as rev 2.
- **S05 kept as it is:** the start reads as the camera passing in through the skin. S04 is good.
- **PC, in this order:** S03 (already drawing), S06 r3, S12 r2, S11 r2, S08 r2, S07 r2, S02 r2. About 3.6 h after S03. The Mac has nothing to draw.

## Mac, 27 Dec 2026, 19:50: nothing to collect
- **S06 rev 2 did finish on the Mac before the crash:** all 105 frames, zipped at 18:33 (`finished/064-octopus-arms__plates__S06__r2.zip`), not 83 of 105 as noted above. Not pushed, as HQ asked. The lower-left arm's nerve breaks in all four frames looked at (302, 360, 385, 406), so rev 3 is still needed.
- **The Mac was drawing S12 rev 2 when it crashed**, not S06: 4 of its 117 frames are there (828 to 831), about 100 s a frame, and the log stops after 830 with no error.
- Logs say METAL, not CPU. No failed shots listed. The automatic pack is running again (last check 19:42) and has nothing to draw. The old runner's S16, S01 and S02 are all finished; its S02 is the old version, so it wasn't pushed again.

## PC, 27 Dec 2026, 22:25: S03 collected and pushed; S06 rev 3 stalled
- **S03: good.** 67 frames, no flicker, no blank frames. Clean translucent flesh with no hard-edged patches, and the brain is shaded. Six frames looked at closely. One thing to judge in the composite: a thin, bright vertical streak below the brain (about x 640-690, y 1300-1490 at frame 146) stays through the X-ray part. It looks like a light reflection; cause not checked.
- **Encoding:** as before, this session's ffmpeg used veryfast, crf 9 in place of slow, crf 12.
- **S06 rev 3: 101 of 105 frames, then nothing after 20:16** (frame 402), with no error in the log. The window was still checking in at 22:23, so Blender is stuck. Cause unknown. It had slowed from about 31 to 39 s a frame. Only frame 360 looked at: the lower-left nerve is now unbroken.
- **Not started:** S12 r2, S11 r2, S08 r2, S07 r2, S02 r2. Not pushed: the PC's old S06, S07 and S08 zips.
- **run.py now restarts Blender if it writes nothing for 15 minutes** (up to 5 times a shot), and carries on from the last frame. It takes effect once William reopens the render window.

## PC chat, 27 Dec 2026, 22:35: the PC is off, everything left moves to the Mac (William's call)
- **Mac overnight, in this order:** the last 4 frames of S06 (403-406), then S08 r2, S07 r2, S02 r2, S11 r2, S12 r2. Plain shots go first because the Mac crashed during S12 this evening, so a repeat costs the least. Rough guess 6 to 8.5 h, from the Mac's earlier 20-50 s (plain) and 85-100 s (X-ray) a frame.
- **S06 is shared between the two computers, on purpose:** the PC's 101 frames (302-402) are in partial/S06_r3_0302-0402.zip. The Mac's four arrive as reels/064-octopus-arms/s06_tail/. Then run `bash reels/064-octopus-arms/partial/join_s06.sh` from the repo root to make plates/S06.mp4. **Compare frames 402 and 403 first:** two graphics cards can differ slightly in noise. If there's a visible step, redo S06 on one computer. Once S06 is pushed, delete partial/ and s06_tail/ and take the s06_tail entry out of queue.json.
- If the PC is switched on again, it may finish S06 r3 by itself. That's fine: use its full zip and skip the join.


## HQ, 28 Dec 2026, 11:30: every shot is in
- S02, S07, S08, S11, S12 (rev 2, Mac) collected and checked: no jumps, no bad frames.
- **S06:** the Mac's four frames were a step brighter and had lost the faint caustic lines on the sand, so they weren't used. The PC's 101 frames were retimed to 105 with optical flow (4% slower). **Lesson: never split one shot across the PC and the Mac.**
- The 10:45 "slazoo Mac render" run finished without pushing anything, though all the zips were there. Cause not known. HQ now has access to the Mac's folder and collected them itself.

## Approved, 28 Dec 2026
William watched version 3 and said to queue it. Nothing on 064 needs drawing again. What to do better next time is in the project doc claude/blender-handover.md, "Lessons from the octopus".
