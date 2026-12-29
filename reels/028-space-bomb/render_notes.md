# 028 space bomb: render notes
- 28 Dec 2026, 15:00: full render queued (1,394 frames). PC: S11 S01 S14 S07 S10 S06 S08. Mac: S04 S05 S12 S13 S02 S09 S03. S01 and S14 stay on one computer because the loop joins them.
- Before this: stills, a moving preview of every shot and a fresh critic (about 7.1 as it stood, about 7.7 expected with its must-fixes, all of which are done).
- S10 is New Zealand (lake and mountains), not Hawaii. City lights in S07 vanish after the pulse on purpose. S06 has no explosion sound on purpose.
- Edit is ready: remotion/src/reels/r028/Space028.tsx, sounds in public/sfx/s028_*. Next: collect plates, render-reel.yml (variants=A), QA, critic, send William the video. Queue only after he approves.

## 28 Dec 2026, 19:25: Mac's seven shots collected (Mac collect task)
- **In plates/:** S02 (77 frames), S03 (75), S04 (99), S05 (98), S09 (85), S12 (130), S13 (97). All frame counts are right and `failed_shots` is empty. The Mac has nothing left to draw. Its last log (S03) says METAL; the logs of the other six are overwritten, so their device wasn't checked.
- **Not in the repo yet, all the PC's:** S01, S06, S07, S08, S10, S11, S14. This task can't see the PC, so it doesn't know whether it has started.
- **Looked at:** six frames across each shot, plus the frames around the S05 flash and some at full size. No black frames, wrong frames or brightness steps apart from the planned flash. Two small things for HQ to judge (nothing changed in the scenes):
  - **S04, about frame 353 to the end:** part of the radio aerial disappears against the dark sky, so its tip looks like a separate floating piece by the green bulb (clear at 385). Probably the chrome reflecting dark sky there.
  - **S12, seen at 1200:** the grid lines on many of Telstar's solar panels have a kink down the middle instead of running straight.
- **Encoding differs from the pack:** collect.py asked for x264 slow, CRF 12, but this cloud session's ffmpeg switched it to veryfast, CRF 9. The plates match the original frames closely (SSIM 0.994 to 0.999, lowest S13). The original zips are still in the Mac's `finished` folder if HQ wants to encode them again.

## HQ, 28 Dec 2026, 19:45
- S04 (aerial tip vanished) and S12 (bent panel lines) fixed in the scene; both redrawn on the Mac as rev 2.
- No sign of the PC drawing, so the Mac also takes S08, S06, S10 and S07. The PC keeps S11, S01 and S14 (loop: S01 and S14 stay together). If the PC started earlier it still has the old list; a shot drawn twice does no harm, use whichever arrives complete first.
- S02, S03, S05, S09 and S13 are good.

## HQ, 28 Dec 2026, 21:43
- Still nothing from the PC, so the Mac now has S11, S01 and S14 too (all 14 shots are its job). The Mac finished S04 r2, S12 r2, S08, S06, S10 and S07; HQ is collecting them.
- 21:50: S04 r2, S06, S07, S08, S10 and S12 r2 collected, checked and good (no jumps, all frames there). Only S11, S01 and S14 are left, on the Mac.

## 28 Dec 2026, 22:27: S11 collected (Mac collect task)
- **In plates/:** S11 (117 frames, none missing). Its log says METAL and nothing has failed. 12 of the 14 plates are now in.
- **Still to come, both on the Mac:** S01 was drawing at 22:24 (6 of 145 frames, about 11 s each), then S14 (76 frames). Rough finish 23:05 if the Mac stays on and plugged in. Their check frames (S01 120, S14 1340) look right.
- **Looked at in S11:** eight frames across the shot, one at full size, and the brightness of every frame: no jumps, black frames or wrong frames. One small thing for HQ to judge (scene not changed): from about frame 1024 to the end, the belt stops at a fairly straight, near-vertical edge in front of the planet, low and just right of centre (around x 550, y 1220-1340 at frame 1060). It looks more like a cut than a fade. Possibly where the belt's "spread" ends.
- **Encoding:** as before, this cloud session's ffmpeg used veryfast, CRF 9 instead of slow, CRF 12.

## HQ, 28 Dec 2026, 23:30
- S01 and S14 collected: all 14 plates are in. Loop S14 -> S01 matches (mean difference 0.9 of 255). First full render started.
- S11 had a seam in the belt pattern (angle wrapping round). Fixed; rev 2 queued for the Mac, about 35 min. If the Mac is off, the first version is usable: `git checkout 47f0feb -- reels/028-space-bomb/plates/S11.mp4`.
- 29 Dec, 00:07: S11 rev 2 in (seam gone). Critic gave the first full version 7.3; the edit fixes are in and version 2 is rendering.
- 29 Dec, 00:22: version 2 rendered, QA PASS, sent to William. Waiting for his OK (not queued). Critic 7.3 was before the edit fixes; not scored again.

## Approved, 29 Dec 2026
William watched version 2 and said to queue it. Nothing left to draw.
