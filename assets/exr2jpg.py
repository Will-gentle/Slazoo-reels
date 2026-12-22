"""Convert any fetched .exr under remotion/public/assets/models to a tone-mapped 8-bit .jpg next to it,
then delete the .exr (keeps big HDR files out of git). Used for the NASA SVS star map (reel 034)."""
import glob, os, numpy as np, OpenEXR, Imath
from PIL import Image
for p in glob.glob("remotion/public/assets/models/**/*.exr", recursive=True):
    f = OpenEXR.InputFile(p); dw = f.header()["dataWindow"]
    w, h = dw.max.x - dw.min.x + 1, dw.max.y - dw.min.y + 1
    ch = [np.frombuffer(f.channel(c, Imath.PixelType(Imath.PixelType.FLOAT)), np.float32).reshape(h, w) for c in "RGB"]
    x = np.clip(np.stack(ch, -1), 0, None)
    lum = x.mean(-1); s = 1.0 / max(np.percentile(lum, 99.7), 1e-6)
    y = 1 - np.exp(-x * s * 1.6)                     # soft shoulder so bright stars don't clip flat
    y = np.power(y, 1 / 2.2)
    out = p[:-4] + ".jpg"
    Image.fromarray((np.clip(y, 0, 1) * 255 + 0.5).astype(np.uint8)).save(out, quality=92)
    print("converted", p, "->", out, w, h, "p50", float(np.median(y)), "p99", float(np.percentile(y, 99)))
    os.remove(p)
