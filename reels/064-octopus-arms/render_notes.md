# Render notes for HQ

## PC check frames, 27 Dec 2026, 15:13 (full quality, RTX 3060 Ti, OptiX, 2.4 GB of 8 GB used)
Seconds a frame: S06 29, S05 29, S07 18, S08 19, S04 26, S03 37. About 3.7 h for the PC's six shots, started 15:14.

- **S07 (452): focus fix works.** Suckers are sharp. Good.
- **S05 (260): focus fix works, but the nerve is still blown out.** The near half is a flat, almost white band filling about a quarter of the frame, with no pulse or texture visible in it. Suggest a lower cord glow for this shot (and a thinner cord or some variation near the lens), then redo with "rev": 2. The PC will draw S05 as it is now unless it is changed and the render window restarted first.
- **S03 (170) and, less so, S06 (360) and S04 (205): the X-ray flesh has hard-edged flat pink patches** with clear holes between them, so the body reads as cut paper, not translucent flesh. S06 showed the same pattern (in grey) in the earlier Kaggle still. Cause not checked: worth looking at the transparent bounce limit (16) and the inner and outer skin layers. The finished S11 and S12 use the same X-ray look, so any change must match across them.
- **S04 (205), S06 (360), S08 (560):** otherwise clean, no noise, subject and framing right.
