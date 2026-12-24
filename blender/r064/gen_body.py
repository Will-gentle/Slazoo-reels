"""Octopus head+mantle as a smooth union of ellipsoid SDFs, meshed with marching cubes -> body.npz"""
import numpy as np, math, sys
from skimage import measure
BASE_Z = 0.075
def ell(P, c, r, roty=0.0):
    q = P - np.array(c)
    if roty:
        ca, sa = math.cos(roty), math.sin(roty)
        x, z = q[..., 0] * ca - q[..., 2] * sa, q[..., 0] * sa + q[..., 2] * ca
        q = np.stack([x, q[..., 1], z], -1)
    k0 = np.linalg.norm(q / np.array(r), axis=-1)
    k1 = np.linalg.norm(q / (np.array(r) ** 2), axis=-1)
    return k0 * (k0 - 1.0) / (k1 + 1e-9)
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)
h = 0.0025
xs = np.arange(-0.34, 0.2, h); ys = np.arange(-0.17, 0.17, h); zs = np.arange(-0.01, 0.46, h)
X, Y, Z = np.meshgrid(xs, ys, zs, indexing="ij"); P = np.stack([X, Y, Z], -1)
d = ell(P, (0.0, 0, BASE_Z + 0.0), (0.105, 0.105, 0.042))                       # arm crown
d = smin(d, ell(P, (0.028, 0, BASE_Z + 0.07), (0.085, 0.078, 0.07)), 0.035)      # head
for sg in (1, -1):
    d = smin(d, ell(P, (0.05, sg * 0.058, BASE_Z + 0.108), (0.04, 0.036, 0.034)), 0.02)   # eye bulges
d = smin(d, ell(P, (-0.095, 0, BASE_Z + 0.19), (0.145, 0.102, 0.112), math.radians(-35)), 0.06)  # mantle
d = smin(d, ell(P, (-0.185, 0, BASE_Z + 0.265), (0.08, 0.075, 0.075)), 0.05)        # rounded tip
# subtle ridge between eyes and folds on the mantle
d = d + 0.0018 * np.sin(X * 90 + 2.0 * np.sin(Y * 60)) * np.sin(Z * 70) * np.clip((-0.02 - X) / 0.08, 0, 1)
v, f, n, _ = measure.marching_cubes(d, 0.0, spacing=(h, h, h))
v = v + np.array([xs[0], ys[0], zs[0]])
print(len(v), len(f))
np.savez_compressed(sys.argv[1], v=v.astype(np.float32), f=f.astype(np.int32))
