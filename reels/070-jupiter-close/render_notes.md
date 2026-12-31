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
