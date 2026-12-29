"""Models both lungs as smooth implicit shapes and saves verts/faces to assets/suit069/lungs.npz (system python + scikit-image)."""
import numpy as np, sys
from skimage.measure import marching_cubes
from scipy.ndimage import gaussian_filter
h = .0016; ax = np.arange(-.02, .165, h), np.arange(-.16, .10, h), np.arange(1.13, 1.52, h); X, Y, Z = np.meshgrid(*ax, indexing="ij"); out = {}
def smax(a, b, k): d = np.clip(.5 + .5 * (a - b) / k, 0, 1); return b + (a - b) * d + k * d * (1 - d)
for s in (1, -1):
    u = np.clip((Z - 1.19) / .285, 0, 1); w = .061 * np.sqrt(np.clip(1 - (np.clip(u - .10, 0, 1) / .93) ** 2.6, 0, 1)) * (1 - .10 * (1 - u) ** 3); d = .088 * np.sqrt(np.clip(1 - (np.clip(u - .10, 0, 1) / .95) ** 2.3, 0, 1)); cx = .070 - .026 * u ** 1.6; cy = -.030 + .036 * u
    qx, qy = (X - cx) / np.maximum(w, .004), (Y - cy) / np.maximum(d, .004); r = (np.abs(qx) ** 2.35 + np.abs(qy) ** 2.35) ** (1 / 2.35); f = (r - 1) * np.minimum(w, d); f = np.where(u >= 1, .02, f)
    fl = 1.196 + .046 * np.exp(-(((X - .066) / .055) ** 2 + ((Y + .035) / .075) ** 2)) + (.012 if s < 0 else 0) - .05 * np.clip((Y - .01) / .08, 0, 1); f = smax(f, fl - Z, .012)
    if s > 0: f = smax(f, .050 - np.sqrt((X - .012) ** 2 + (Y + .085) ** 2 + ((Z - 1.262) * .78) ** 2), .010)
    hil = .030 - np.sqrt((X + .004) ** 2 + (Y - .004) ** 2 + ((Z - 1.335) * .6) ** 2); f = smax(f, hil, .010)
    for z0, a, on in (((1.300, -.85, 0), (1.352, .10, 1)) if s < 0 else ((1.318, -.95, 0),)):
        g = np.abs((Z - z0) - a * (Y + .02)) / np.hypot(1, a); g = np.where(on & (Y > .005), .05, g); f = np.maximum(f, .0030 - g * 1.0 - np.clip(-f - .011, 0, 1) * .8)
    rg = np.random.default_rng(3 + s); f = f + gaussian_filter(rg.normal(0, 1, f.shape), 6) * .035
    V, F, _, _ = marching_cubes(gaussian_filter(f, .8), 0, spacing=(h,) * 3); V += [ax[0][0], ax[1][0], ax[2][0]]; V[:, 0] *= s
    out[f"v{s}"], out[f"f{s}"] = V.astype(np.float32), (F if s > 0 else F[:, ::-1]).astype(np.int32); print(s, V.shape, F.shape, V.min(0), V.max(0))
np.savez_compressed(sys.argv[1], **out)
