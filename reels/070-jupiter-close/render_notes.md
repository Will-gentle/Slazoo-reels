# 070 "What if Jupiter was as close as the Moon?": render notes

William picked this what-if on 31 Dec 2026. 22 shots, 1,295 frames, both computers.

## How it's built
- `blender/r070/sky.py`: one world shader with a true-size Jupiter (21.4 degrees wide, ray-traced from the 8k map), Moon at the same distance, stars, cloud, eclipse ring. `disc` dims the air in front of a dark planet so it still reads as a planet.
- `blender/r070/land.py`: sand, water, ocean, models, `person()` (clothed figures from the CC0 body; `hand`/`up` raise one arm).
- `blender/r070/orb.py`: space shots, 1 unit = 1,000 km. `fountain()` draws a plume on a card turned to `eye`.
- `blender/r070/shots.py`: the shots. `mist()` = soft lit spray cards; this is what made the wave look real.
- The ground swell (S09, S18) is two shape keys, sine and cosine, so it travels.
- `blender/r070/timing.json`: cuts and cues, shared with `Jupiter070.tsx`.

## Critic
- Stills, 31 Dec 16:25: **6.4**. Fixed before the full render: wave foam and hull, dark Jupiter in S11, plumes, Io swell framing, clothes/shoes/joined hands, darker eclipse, thinner orbits, orange volcano, water shell, night colour, sand ripples, S22 line-up at true scale, Red Spot moved in S05 and S09.

- Draft, 19:06: **6.9**. Then S04 S06 S07 S10 S12 S14 S17 S18 S22 were redrawn.
- Version 1, sent to William 21:37: **6.8**. Then S01 S07 S08 S09 S12 S17 were redrawn (people's hair, hands and shoes; the wave hits the lens; the road starts flat; slower drain; soft plume base), plus edit fixes.
- **Version 2, 23:12: 7.4.** Still weak, in order: Io's moving ground (S18: lava stretches, boulders look placed); Io doesn't look further away than Earth (S22: show two orbits); the wave's straight foam line (S08); wires lift off the poles (S09); round volcano sparks (S10). Critics disagree on "IO" or "Io" in the captions.

## Lessons
- `person()`: the arm rotation once grabbed the outer feet and left a slab between them. Limit it by height as well as distance.
- Pure red emission turns pink when bright. Add green (1, .3, .02) for fire.
- Check queue/posted.json before choosing an idea; ideas.json can be out of date.

---


## PC stills round, collected 31 Dec 2026
All 11 PC shots (S03 S04 S06 S07 S08 S09 S10 S12 S16 S17 S22) are complete, 33 stills. Drawn on the RTX 3060 Ti (OPTIX), about 14:05 to 14:16 UTC. No failed shots in status.json. No blank or noisy frames.

**Drawn with older scene code.** Commit 2a6ac5f (15:40 UTC) changed code these stills use, so they don't show the new version:
- S08: wave shape, foam and wave material
- S16, S17: the new plumes (`orb.fountain`)
- S06, S22: the new sun glint on Earth (`orb.earth`)

The PC counts them as done, so they need a `rev` or a new `dest` to be drawn again.

**Seen in the frames, worth a look:**
- S22 (all 3): a hard, flat pale-blue bar crosses Jupiter from the left edge to Earth, and an orange-white bar sits at the bottom right. Probably the two `orbit_ring`s seen edge-on; they read as a glitch, not as orbits.
- S06 (310, 344): the lit side of the raised water is a solid white patch with a jagged edge, and the right side of Earth's rim has a notch where the water shell crosses it (about x 980, y 1470 in 344). All 3: the sun glint is a soft white blob off Somalia (older glint code).
- S08_0475: the crest foam is smooth and grey, more like cloth or rock than white water, with thin vertical streaks along the top. The hull hangs in front of the wave face with no water around it. The foam code has changed since, the ship may still need checking.
- S16, S17 (all): the plumes look like clean wireframe umbrellas (older plume code).
- S12 (all): there is a dark flat slab on the sand between each figure's feet, and the stance is stiff and wide.
- S09 (all): the road has a hard, dark gap along its left edge, as if it floats above the grass.
- S10 (all): the bottom third or so is almost black. May be intended.

S03, S04 and S07 look fine.

## PC stills round 2 (stills2), collected 31 Dec 2026
All 11 PC shots (S03 S04 S06 S07 S08 S09 S10 S12 S16 S17 S22) are complete, 33 stills. Drawn on the RTX 3060 Ti (OPTIX), about 16:03 to 16:14 UTC, after commit a2b37a9 (16:00). No failed shots in status.json. No blank or noisy frames.

**Looks fixed since round 1:** S22's bars across Jupiter, S06's white patch, S09's gap beside the road, S12's slabs under the feet, S16/S17's wireframe plumes.

**Seen in the frames, worth a look:**
- S08_0475: the ship hangs in front of the wave face with clear space under the hull, no water touching it. In 0420 and 0447 the keel also sits at or just above the water with no waterline. The crest foam (447, 475) is still smooth and grey, like rock or cloud, with vertical streaks along its edges; the spray in 420 and 447 is a row of separate white dots.
- S12 (all 3): bright, ragged gaps at both figures' ankles, as if the trousers end and the feet are missing or see-through. The child's arm reaches out but the hands don't meet. Both figures are close to silhouettes.
- S04 (all 3): the clock's two hands don't share a centre. Their round hubs sit side by side, both off the middle of the dial.
- S16, S17 (all 3): the plumes are softer, but still read as neat flat fans with a straight lower edge. In S17 the near one ends in a hard straight line on the ground.
- S06 (310, 344): the raised water is an even turquoise dome with small white flecks, so it reads more like a glass shell than sea. Its lower half shows as a second, darker egg below Earth.
- S10 (all 3): the bottom third is still almost black. May be intended.
- S03_0108: very dark apart from the windows and the Moon. Probably intended (ordinary moonlight).

S07, S09 and S22 look fine.

## PC full render, batch 1, collected 31 Dec 2026 17:15 UTC
S09 (40 frames) and S10 (52 frames) are complete. RTX 3060 Ti (OPTIX), no failed shots in status.json. First, middle and last frames checked: nothing blank or noisy, subjects and framing fine.

- S09 was drawn at 16:29, before commit 807114e (16:42). That commit doesn't change anything S09 uses, so it is current. Looks fine.
- S10 was drawn after that commit. The lava streams are orange now, but the glow above the crater and the sparks are still pale peach to white, and the sparks are round dots of similar size with no streaks. The bottom third is still very dark; the snowy trees are there but barely visible.
- Encoding: the sandbox that made these two clips swapped collect.py's x264 settings (slow, crf 12) for veryfast, crf 9. Frame count, size and 30 fps are right; the files are just larger than usual.

## PC full render, batch 2, collected 31 Dec 2026 18:30 UTC
S03 S04 S06 S07 S08 S12 S16 S17 S22 (532 frames) are complete, so **all 11 PC shots are now in the repo**. Zips finished between 17:20 and 18:09 UTC, after commit 807114e. No failed shots in status.json; the last log (S07) shows the RTX 3060 Ti (OPTIX). collect.py found no stray frames. First, middle and last frames checked: nothing blank or noisy, no missing subjects.

**Seen in the frames, worth a look:**
- S04 (all): the clock is still wrong. The two hands have separate round hubs, side by side and both off the middle of the dial, and the red hand starts from a third point.
- S06 (middle and last): the raised water is a smooth turquoise dome with a hard edge, more like a glass egg around Earth than sea. Its lower half shows as a darker second egg below Earth.
- S08 (about 463 to 476): spray now covers most of the waterline, but the ship still tilts up with the straight keel edge showing over the foam, so it looks laid on top. The foam at the bottom ends in a straight horizontal line against flat grey water. The crest foam reads as cloud, with a dark ragged band under it.
- S12: hands now meet and the figures are lit. Small gaps still show at the ankles, just above the wet sand. By 719 a bright, hard-edged white streak has appeared on the sand left of the lamp; it isn't there at 656 or 688.
- S16, S17: the plumes are softer, but the big one in S17 still has a flat lower edge that ends above the horizon, so it looks detached from the ground. S17's lava patches are nearly white in the middle.

S03, S07 and S22 look fine. S03 cuts from moonlight to Jupiter light between 121 and 126, which looks intended.

Encoding: as in batch 1, the sandbox used x264 veryfast, crf 9 instead of slow, crf 12. Frame counts are right; files are larger than usual.

## Mac redo, rev 2, collected 31 Dec 2026 19:25 UTC
S04 (70 frames) and S12 (64 frames) are complete, drawn on the Mac (METAL) from 18:55 to 19:20 UTC, after commit e999a6b. No failed shots in status.json, no stray frames. First, middle and last frames checked: nothing blank or noisy.

- S04: the clock is fixed. Both hands point at XII from one hub in the middle of the dial.
- S12: the white streak on the sand is gone, the lamp stands on the sand and the hands meet. **Still there, small:** pale notches at the trouser hems of both figures, just above the wet sand (all three frames). A hard diagonal shadow crosses the adult's back, probably the arm or the child blocking the lamp.
- Encoding: the sandbox swapped x264 slow, crf 12 for veryfast, crf 9, as in the PC batches. Frame counts are right.
- Not collected: the S14 and S18 zips on the Mac are rev 1, so out of date. Still to draw: S10 (started 19:20), then S06 S17 S22 S07 S18 S14.

## Mac redo after the final critic, part 1, collected 31 Dec 2026 22:25 UTC
S08 rev 2 (59 frames) and S01 rev 2 (66 frames) are complete, drawn on the Mac (METAL) from 21:54 to 22:23 UTC, after commit e4be610. No failed shots in status.json, no stray frames. Seven frames of S08 and four of S01 checked: nothing blank or noisy.

- S08: the wave now comes over the ship and reaches the lens at the end, and the spray hides most of the hull's edge.
  - From about 447 to 472 the water in front of the ship is flat grey with vertical streaks, and the foam ends on it in a straight horizontal line.
  - The crest still has smooth, flat grey patches among the spray, like rock or paper (clearest at 458 to 472).
  - The underside of the crest is a hard, almost straight edge across the frame, with a dark ragged band under it on the right.
  - At about 458 to 472 a pale, hard-edged wedge shows under the bow, where the foam looks cut off in a straight diagonal.
- S01: the hair is now loose strands, the sleeves are whole and the hands meet.
  - **Still there, small:** pale notches at the trouser hems of both figures, just above the wet sand (0 and 65). S12 rev 3 uses the same `person()` code, so check it there too.
  - The hems of both jackets have small ragged nicks on the right side.
  - The shallow water behind them has a net of dark lines that reads a little like cracked mud.
- Encoding: the sandbox swapped x264 slow, crf 12 for veryfast, crf 9, as before. Frame counts are right.
- Still to draw: S12 rev 3 (started 22:23), then S09 rev 2, S07 rev 3 and S17 rev 3. The older zips of these in the Mac's finished folder are out of date.
