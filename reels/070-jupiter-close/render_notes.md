# 070 render notes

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
