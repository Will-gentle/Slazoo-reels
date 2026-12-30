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

29 Dec 2026, 22:10, PC collecting task: **S15 (rev 2), S07 (rev 3) and S06 (rev 2) collected and pushed.** Every frame is there (106, 55, 65), 1080x1920, no black frames, no failed shots, graphics card in use (OPTIX). Checked by sampled frames and brightness per frame, not at full-speed playback. Nothing changed in the scenes. The PC was on S16 at 22:02; S11 and S03 are still to come. For HQ to judge:
- **S07, sleeves (most visible, large and in focus from the first frame):** smooth pale ovals poke out through the cloth on the underside of both arms, as if the bellows inside cut through the sleeve (frame 396, about x 620, y 1370 and x 890, y 1350). At the left, the cloth ends in a ragged edge and the dark ribbed part behind it looks like a hollow, open sleeve (about x 350, y 1400).
- **S07, ice (late in the shot):** the frost stops short of the visor rim, leaving clean black slivers down the left side (frame 450, about x 30, y 500 and x 110, y 1330) and a small unfrosted wedge at the lower right (about x 1040, y 1370). It reads as a separate sheet, not ice on the glass.
- **S06:** looks good. The skin brightens sharply over frames 385-388, then fades; that matches the flash in the scene code, so check it lands on its sound.
- **S15:** looks good. By the last frame the lower half is very soft, with focus on the bubbles further back; that looks intended.
- Encoding: this workspace made these three clips with x264 veryfast, crf 9, instead of collect.py's slow, crf 12. The files are larger for their quality, not worse in any way I could see.

29 Dec 2026, 22:25, Mac collecting task: nothing new to collect. Every current Mac zip is already in plates. **S04 rev 3 is still drawing on the Mac** (43 of 66 frames at 22:22, about 75 s a frame by then, METAL, no errors), so its plate isn't here yet. I looked at four of its finished frames early (178, 192, 206, 219). Nothing changed in the scene. For HQ to judge:
- **Fixed:** the palate no longer hangs over the front teeth, and all of them are clear.
- **New, S04 palate (large, at the top of the picture, from the first frame):** the raised part reads as a separate rounded rectangle with a pale raised outline, like a panel set into the roof of the mouth (frame 178, about x 200 to 960, y 40 to 410). The outline shows in all four frames, softer by 219. The new ridges can hardly be seen.
- **New, S04 dark patch:** a hard-edged, dark, half-moon patch sits at the top of that panel, with what looks like a pale scalloped edge or a row of teeth in it (frame 178, about x 420 to 790, y 60 to 185). It looks like a hole, or another surface cutting through the palate. It moves up as the camera goes in: still clear on 192, only a sliver at the top edge on 206, gone by 219.
- Possible cause, not tested: the lift added in mouth.py (eb6320c) starts abruptly at the sides and front, and may push the palate through whatever is above it.
To redo it: fix the scene and raise S04 to rev 4. The Mac finishes the shot it's on first.

29 Dec 2026, 22:45, PC chat: **S16 (rev 2) and S11 (rev 2) collected and pushed.** Every frame is there (64, 34), no black frames. Sampled frames and frame-to-frame differences only, not full-speed playback. Nothing changed in the scenes. For HQ to judge:
- **S11:** excellent. The jump at frame 738 is the hose popping off.
- **S16, the tear (most visible, in all five sampled frames; this is also the shot that loops back to S01):** two smooth, pale, egg-shaped lumps poke up through the cloth (frame 1029, about x 500, y 1440 and x 800, y 1440). One sits right in the middle of the tear, so there's no hole, and the jet comes off the top of the lump. Probably the same thing as S07's pale ovals on the sleeves (22:10 note): something inside the arm cutting through the cloth. Not tested. The torn flaps also look like stiff paper crowns.
- **S16, background:** a large, soft white oval fills the right side (frame 1044, about x 830, y 1050). It's so out of focus that it's hard to tell what it is.
- If S07 and S16 share a cause, fix both together, then raise both revs once.

29 Dec 2026, 23:15, PC chat: **S03 (rev 2) collected and pushed. That's every shot the PC was given.** 71 frames, no black frames, no jumps. Sampled frames only, not full-speed playback. Looks very good: clean see-through bones and skin, clear lungs, cracks spreading well. Two small things for HQ to judge: the spine stops in mid-air above the hips in the first half (frame 108, about y 1800), and one lung has a pale, wavy-edged strip beside the spine early on (frame 108, about x 620, y 1000).
**The PC may be off from now on.** If S07 or S16 is redone, give it to the Mac with `mac`, unless docs/render_status_pc.md says the PC is on.

## HQ, 30 Dec 02:30
First full draft put together from all 16 shots; fresh critic 7.0/10. Seven shots are being improved and go to the MAC from about 07:30 (not overnight): S01 (real blown-out hole, no pleats through the sleeve), S03 (dark red tears, not lightning), S04 (roof of the mouth), S07 (elbow joints, frost), S12 (metal coupling on the loose hose), S14 (a real sandwich), S16 (sun glare gone, cleaner slit). The queue entry is raised then. S02, S05, S06, S08-S11, S13, S15 are final.

30 Dec 2026, 11:30, Mac collecting task: **S01 (rev 5), S07 (rev 4), S12 (rev 4), S14 (rev 4) and S16 (rev 3) collected and pushed.** Every frame is there (57, 55, 61, 35, 64), 1080x1920, no black frames, no brightness jumps, no failed shots. The Mac reports METAL. Checked by sampled frames and frame-to-frame differences, not at full-speed playback. Nothing changed in the scenes. **S04 rev 4 is still drawing** (49 of 66 at 11:23, about 65-75 s a frame, so roughly 11:45), then S03 rev 3, which hasn't started. For HQ to judge, most visible first:
- **S07, left arm (large and in focus from the first frame):** still open. The sleeve's near end is a dark, hollow tube with torn, brownish-pink scraps inside it (frame 396, about x 195, y 1445; also clear on 414). The pale bellows cut through the grey cloth along a ragged edge (frame 396, about x 300, y 1310). The frost now reaches the visor rim all round, and the elbow joint on the right is clean. Late in the shot the frost pattern is rather even and swirly, more like marble than ice.
- **S16, slit:** the egg-shaped lumps and the sun glare are gone. But it reads as thin strips of cloth lying on the surface: no dark opening can be seen between them (frame 1029, about x 400 to 645, y 1345), and the jet seems to start at the front lip, not from inside (frame 1092, about x 460, y 1480). A small loose scrap sits to its left (frame 1029, about x 360, y 1345).
- **S01:** the blown-out hole reads well. Still there from rev 3: the hollow, dark-edged sleeve end at the elbow (frame 0, about x 460, y 985; frame 56, about x 185, y 1325) and the dark wedge over the right end of the YOU tag (frame 0, about x 795, y 1130). By frame 56 some pale ribs show through the upper arm (about x 330, y 1150).
- **S12:** the fall is much better: the knees bend and he goes down with some weight. The coupling on the loose hose is red like the hose, so it reads as red plastic more than metal.
- **S14:** good. The sandwich looks real now.
- **S04 rev 4, two frames seen early (178, 206), plate not in yet:** the panel and the dark half-moon patch are gone. The roof of the mouth now has pale, jagged, vertical lines (frame 178, about x 380 to 470, y 0 to 350), more like torn film than ridges. The upper teeth look brown next to the white lower ones.
- Encoding: this workspace used x264 veryfast, crf 9, instead of collect.py's slow, crf 12.


## HQ, 30 Dec 14:00
All 16 in, first full render sent to William; fresh critic 7.2/10. Four short redraws go to the MAC now: S01 rev 6 (arms locked so the hole no longer sinks into the sleeve, padded elbows, legs kick, stray wire triangles gone), S16 rev 4 (a real puncture in the sleeve's own cloth), S08 rev 4 and S13 rev 2 (lettering: "Chamber B" removed because no source names the chamber; softer light change). William says the Mac MAY run overnight; only the PC may not.

**HQ, 30 Dec 14:05:** William is happy with "Chamber B" on set (background details don't need a source; what the reel says and captions still does). S08 rev 3 is back and final. S13 rev 2 says CHAMBER B again. The Mac draws S01, S16, S13.
