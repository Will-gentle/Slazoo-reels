# Independent design critic: 022 nose (hero frames, 19 Dec 2026)

Three rounds, a fresh critic each time. Bar: every area >= 7, overall >= 7.5. **Not passed: held back, nothing rendered or queued.**

| Round | Comp | Light | Materials | Depth | Colour | Type | Motion | Finish | Overall |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 5 | 6 | 7 | 6 | 5 | 7 | 4 | 5 | 5.5 |
| 2 | 6 | 6 | 6 | 4 | 6 | 6 | 5 | 5 | 5.5 |
| 3 | 5 | 6 | 7 | 6 | 5 | 6 | 6 | 5 | 5.5 |

Fixed between rounds: candle flames on the real candleholders, nose on one side only, shaded/tapered nose shape, shallower depth of field, warm bookshelf room fill + haze, top-down field-of-view diagram regraded warm with the blocked slice in shadow, front-lit full Moons on a star field, bracket matched to the row.

Still open (round 3 fix list, for the next run):
1. The nose still reads as an overlay / light leak. Needs a real defocused skin mesh that occludes what's behind it. A 3D mesh near the lens was tried: the post-process depth of field doesn't blur objects that close (hard edge), so it needs its own blurred pass (e.g. render the nose in a second canvas layer and blur it, or a pre-blurred sprite lit to match).
2. F1: candelabra still near the right UI zone; flames need bloom/spill.
3. F2: black pieces cut at the bottom edge; dead top-left.
4. F3 diagram: board under the title; dead black bottom third; fans are flat hard-edged wedges (feather + haze); make the dark nose slice the hero and point the callout right at it.
5. F4 Moons: reads as a different show (flat graphic on black). Put the Moons in the candlelit world or grade it to match; bigger and centred within the safe zone.
6. Captions sit on the subject in some frames.

Voice (maya_deep_deadpan, 42.6 s A / 43.0 s B) and word timings are done; comp is Nose022 (remotion/src/reels/r022). Don't regenerate the voice.
