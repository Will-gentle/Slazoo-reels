# Independent design critic (Method 2)

**Why:** the builder can't fairly mark its own work. Before style frames go to William, and again before a finished reel goes to review, a *fresh* agent that has not seen the build or the code scores the stills.

## How to run it
1. Render full-size stills (1080x1920): the 2-3 hero frames for a look check, or 8-12 frames across the reel (one per shot) before review. Save them as files.
2. Spawn a new agent (Agent tool, general-purpose). Give it **only** the image paths, the one-line reel premise, the style family and this file's checklist. Don't give it the code, the shot list, earlier critiques or your own opinion.
3. Ask for: a score out of 10 per area, the overall score, and a numbered fix list naming the frame. Ask for a final message of 250 words at most.
4. **Bar:** every area ≥ 7 and overall ≥ 7.5 before William sees anything. Below the bar: fix, re-render the stills, then run a *new* critic (not the same one) on the new stills. Three rounds at most, then show William with the scores.
5. Save the last verdict to `reels/<id>/critic.md`. The look issue shows it under "Independent design critic".

## Checklist given to the critic
Score each 1-10 against "would this pass as a frame from a professional science channel or studio?". Reference bar: Kurzgesagt / Vox / high-end product renders for polish (never copy them).

1. **Composition.** One clear subject; rule of thirds or strong central symmetry; foreground/midground/background layering; nothing important in the UI zones (top 230 px, bottom 480 px, right 230 px); no awkward tangents or cut-off objects at the frame edge.
2. **Lighting.** Motivated key light; real shadows grounding every object; rim/back light separating the subject; no flat, evenly lit "CG default" look; no blown-out whites or crushed blacks.
3. **Materials and realism.** Surfaces look like real materials (scanned/PBR, roughness variation, micro-detail); no plastic-looking primitives, no stretched or repeating textures; scale reads correctly.
4. **Depth.** Depth of field on close and medium shots (focus on the subject), atmospheric haze or fog with distance, parallax layers; wides stay sharp.
5. **Colour and grade.** Coherent palette (2-3 main hues plus an accent), consistent across frames; skin/sky/water look natural; contrast with a soft roll-off; grain/vignette subtle.
6. **Typography.** Titles legible at phone size, inside the safe zone, consistent system (mono kicker + bold title, HUD readouts), not covering the subject, ≤ 6 words.
7. **Motion read (from stills).** Implied motion makes sense (motion blur on fast objects, camera angle suggests movement); nothing looks frozen or posed.
8. **Professional finish.** Overall: does it look made by a studio, or by code? List the three things that most give away "code-made".

## Builder's motion checklist (the critic can't see motion; check it yourself on a preview render)
- Camera: symmetric smootherstep glides of 18-40 frames (`camPath`), every hold creeps in, rolls 4-5°, no hand-held float, impacts are sign-flipping kicks over ~7 frames (`kick`).
- Objects: overshoot and settle on entrances (`pop`); secondary parts lag 2-4 frames (`lag`); layered parallax.
- Lens: depth of field on close/medium shots with focus pulls between subjects (`lensPath`, shot `lens`), slight focus breathing (`breathe`).
- Every visual reaction lands 0-3 frames before its word.
