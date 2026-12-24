"""Octopus central brain (ring of lobes round the oesophagus) + two kidney-shaped optic lobes, SDF -> brain.npz.
Coordinates match octo.py (BASE_Z = 0.075; head centre ~ (0.028, 0, BASE_Z + 0.07))."""
import numpy as np, math, sys
from skimage import measure
BZ = 0.075
def ell(P, c, r):
    q = (P - np.array(c)) / np.array(r); k0 = np.linalg.norm(q, axis=-1)
    k1 = np.linalg.norm((P - np.array(c)) / (np.array(r) ** 2), axis=-1); return k0 * (k0 - 1) / (k1 + 1e-9)
def torus(P, c, R, r):
    q = P - np.array(c); xz = np.sqrt(q[..., 0] ** 2 + q[..., 1] ** 2) - R; return np.sqrt(xz ** 2 + q[..., 2] ** 2) - r
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
h = 0.0008
xs = np.arange(-0.02, 0.08, h); ys = np.arange(-0.065, 0.065, h); zs = np.arange(BZ + 0.03, BZ + 0.13, h)
X, Y, Z = np.meshgrid(xs, ys, zs, indexing="ij"); P = np.stack([X, Y, Z], -1)
d = torus(P, (0.03, 0, BZ + 0.075), 0.011, 0.009)                         # brain ring round the oesophagus
d = smin(d, ell(P, (0.022, 0, BZ + 0.092), (0.02, 0.016, 0.014)), 0.008)  # supra-oesophageal mass
d = smin(d, ell(P, (0.036, 0, BZ + 0.062), (0.016, 0.014, 0.01)), 0.006)  # sub-oesophageal mass
for sg in (1, -1):
    k = ell(P, (0.042, sg * 0.04, BZ + 0.083), (0.012, 0.016, 0.019))      # optic lobes (kidney: dent on the inner side)
    k = np.maximum(k, -ell(P, (0.042, sg * 0.028, BZ + 0.083), (0.008, 0.007, 0.01)))
    d = smin(d, k, 0.007)
    d = smin(d, ell(P, (0.04, sg * 0.024, BZ + 0.08), (0.006, 0.012, 0.005)), 0.004)   # optic tracts
d = d + 0.0006 * np.sin(X * 900) * np.sin(Y * 800) * np.sin(Z * 700)                    # gyri-like ripples
v, f, n, _ = measure.marching_cubes(d, 0.0, spacing=(h, h, h)); v = v + np.array([xs[0], ys[0], zs[0]])
print(len(v), len(f)); np.savez_compressed(sys.argv[1], v=v.astype(np.float32), f=f.astype(np.int32))
