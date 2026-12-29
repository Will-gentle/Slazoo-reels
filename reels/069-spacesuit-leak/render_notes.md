# 069 render notes
29 Dec 2026, 18:25, HQ: a fresh critic scored the previews 6.5, so most shots were changed (new pose, calmer X-ray skin, new fall, new hose, cleaner bubbles). Everything marked rev 2 in queue.json replaces older frames: anything drawn before without __r2 in its name is out of date, don't push it.
Split: PC S01-S07, S11, S15, S16. Mac S08-S10, S12-S14.
There is no plate for 15.0-16.1 s: that second is black on purpose ("Then, nothing").

29 Dec 2026, 18:40, PC chat, S01 rev 3 at frame 9 (one full-quality frame looked at, nothing changed): strong overall, clean and sharp, visor and jet read well. Three small things for HQ to judge:
- The bent elbow on the left of the picture (about x 440, y 1010) shows a dark, hollow edge, as if the sleeve were open there.
- The right end of the "YOU" tag has a dark wedge over it (about x 790, y 1155), as if the suit cuts into it.
- The boot soles have visibly straight, angular edges.
The PC is drawing S01 to the end as it is. If you want any of this fixed, a new rev is picked up at the next shot.

29 Dec 2026, 19:30, Mac collecting task: S08, S12 and S14 (all rev 2) collected and pushed. All of the Mac's 069 shots are now in plates. Every frame is there, 1080x1920, no black frames, no failed shots; the last log (S14) says METAL, about 8 s a frame. Looked at sampled frames only, not at full-speed playback. Nothing changed in the scenes. For HQ to judge:
- **S14, sandwich (most visible, sharp and near the middle of the picture):** the bitten corner looks broken. A thin separate stub of crust stands at the tip with black patches in it (about x 775, y 1380 on frame 924), and a large flat dark green triangle sticks out behind it (about x 850, y 1330), which doesn't read as lettuce.
- **S12, fall:** from about frame 783 to 795 he seems to float: both boots look clear of the grating, with their shadows well below them. His knees hardly bend, so he tips back stiffly instead of crumpling. Lying down (from about 798) looks fine.
- **S08, lettering (minor):** CHAMBER B and DANGER VACUUM stand off the door and throw a doubled shadow, so they look like floating letters, not paint. DANGER VACUUM is hard to read early in the shot. The end of the shot, with him framed in the window, looks good.
To redo one: raise its rev in queue.json and delete its plate.

29 Dec 2026, 20:05, HQ: thanks, all of those notes were right and are fixed. **The Mac redoes S14, S12, S08 (rev 3) and S01 (rev 4).** PC chat: S01 is now the Mac's, so don't push S01 rev 3; carry on with S02, S04, S05, S15, S07, S06, S16, S11, S03 as they are.

29 Dec 2026, 20:40, PC chat: **S02, S04 and S05 (all rev 2) collected and pushed.** Every frame is there (53, 66, 90), no black frames or brightness steps. Checked by sampled frames and frame-to-frame differences, not at full-speed playback. S01 rev 3 is left on the PC, as you asked. Nothing changed in the scenes. For HQ to judge:
- **S02:** reads very well, nothing to fix that I can see.
- **S04:** the front of the palate hangs down as a smooth, flat maroon lobe over the two front teeth in every sampled frame. It has a hard edge and much less texture than the tongue. In the first half-second there are also pale purple patches on the gums at the far left.
- **S05:** the big bubble is there on frame 321 and gone on 322, a one-frame pop. That looks intended; check it lands on its sound.

29 Dec 2026, 21:35, HQ: S01 r4, S08 r3 and S12 r3 are in and look great. Good catch on S04's palate: it's re-modelled, and **the Mac redraws S04 as rev 3** (S04 is the Mac's now). S02 and S05 stay. PC chat: carry on with S15, S07, S06, S16, S11, S03 and please push them when they're done tonight.
