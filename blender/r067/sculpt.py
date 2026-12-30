"""Sculpts the insects' bodies as smooth-joined solids and saves them as meshes in assets/ant067 (needs scikit-image; run once, not on the render computers).
python blender/r067/sculpt.py [name ...]     units: millimetres, x forward, z up"""
import math, os, sys
import numpy as np


def sdf_mesh(fn, lo, hi, h):
    from skimage.measure import marching_cubes
    ax = [np.arange(a, b + h, h) for a, b in zip(lo, hi)]; X = np.stack(np.meshgrid(*ax, indexing="ij"), -1).astype(np.float32); D = fn(X); v, f, n, _ = marching_cubes(D, 0, spacing=(h,) * 3); return v + np.array(lo), f[:, ::-1]


def ell(X, c, r): q = (X - np.array(c, np.float32)) / np.array(r, np.float32); k = np.linalg.norm(q, axis=-1); return (k - 1) * min(r) * np.clip(k, .6, 1.2)
def cap(X, a, b, r0, r1): a, b = np.array(a, np.float32), np.array(b, np.float32); d = b - a; t = np.clip(((X - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(X - a - t[..., None] * d, axis=-1) - (r0 + (r1 - r0) * t)
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def rot(X, c, deg): a = math.radians(deg); c = np.array(c, np.float32); Y = X - c; co, si = math.cos(a), math.sin(a); return np.stack([Y[..., 0] * co - Y[..., 2] * si, Y[..., 1], Y[..., 0] * si + Y[..., 2] * co], -1) + c


def mirror(X): return np.concatenate([X[..., :1], np.abs(X[..., 1:2]), X[..., 2:]], -1)


def head(X):
    Y = mirror(X); d = ell(X, (.62, 0, .05), (.66, .60, .43)); d = smin(d, ell(Y, (.26, .27, .10), (.36, .34, .34)), .22); d = smin(d, ell(X, (1.12, 0, -.06), (.30, .40, .24)), .16); d = smin(d, ell(Y, (1.02, .33, -.10), (.26, .17, .20)), .10)
    d = smin(d, cap(X, (-.05, 0, 0), (.15, 0, .02), .15, .2), .08); d = d + .012 * np.exp(-((np.abs(X[..., 1]) - .20) / .035) ** 2 - ((X[..., 0] - .98) / .22) ** 2) - .010 * np.exp(-(X[..., 1] / .035) ** 2) * (X[..., 0] > .9) * (X[..., 2] > 0)
    d = smin(d, ell(Y, (.98, .215, .235), (.085, .085, .06)), .04); return np.maximum(d, -(np.linalg.norm(Y - np.array((1.00, .215, .305)), axis=-1) - .062))


def thorax(X):
    Y = mirror(X); d = ell(rot(X, (1.05, 0, .25), -14), (1.05, 0, .25), (.56, .46, .42)); d = smin(d, ell(X, (.50, 0, .36), (.40, .36, .32)), .10); d = smin(d, ell(X, (.30, 0, .02), (.62, .33, .34)), .16); d = smin(d, ell(X, (-.34, 0, .16), (.44, .33, .36)), .055)
    d = smin(d, cap(X, (1.45, 0, .22), (1.74, 0, .20), .20, .13), .10); d = smin(d, cap(X, (-.70, 0, .02), (-.98, 0, .0), .16, .10), .08); d = smin(d, ell(Y, (.98, .26, -.12), (.24, .16, .24)), .08); d = smin(d, ell(Y, (.34, .25, -.20), (.24, .16, .20)), .08); d = smin(d, ell(Y, (-.26, .24, -.14), (.24, .15, .20)), .08)
    d = d + .016 * np.exp(-((X[..., 0] - .74 - .25 * (X[..., 2] - .3)) / .03) ** 2) + .022 * np.exp(-((X[..., 0] - .10 + .1 * X[..., 2]) / .045) ** 2) * (X[..., 2] > .05); return d + .010 * np.exp(-(((Y[..., 1] - .30) - .1 * (X[..., 0])) / .03) ** 2) * (np.abs(X[..., 0] - .3) < .7)


def petiole(X): d = ell(rot(X, (-1.10, 0, .22), 8), (-1.10, 0, .22), (.115, .27, .36)); d = smin(d, cap(X, (-.90, 0, 0), (-1.42, 0, .02), .12, .10), .08); return d


SEG = (-1.34, -1.98, -2.46, -2.84, -3.10)


def gaster(X):
    x = X[..., 0]; u = np.clip((-1.32 - x) / 2.02, 0, 1); lip = np.zeros_like(x)
    for a, b in zip(SEG, SEG[1:] + (-3.4,)): t = np.clip((a - x) / (a - b), 0, 1); lip += np.where((x <= a) & (x > b), .040 * t ** 1.2 - .012 * np.exp(-((1 - t) / .06) ** 2), 0)
    q = np.stack([(x + 2.26) / 1.02, X[..., 1] / .80, (X[..., 2] - .20 + .10 * u) / .74], -1); k = np.linalg.norm(q, axis=-1); d = (k - 1) * .74; d = smin(d, cap(X, (-2.9, 0, .02), (-3.36, 0, -.10), .24, .05), .25); d = smin(d, cap(X, (-1.40, 0, .02), (-1.20, 0, .02), .16, .10), .08); return d - lip * np.clip((1.25 - k) * 4, 0, 1) * .9




def ladybody(X):
    Y = mirror(X); d = ell(X, (-.55, 0, -.02), (2.60, 2.02, .62)); d = smin(d, ell(X, (-.55, 0, .45), (2.35, 1.60, .75)), .3); d = smin(d, ell(X, (1.55, 0, -.05), (1.0, 1.25, .66)), .25); x = X[..., 0]
    for a in (.05, -.65, -1.25, -1.80, -2.30): d = d + .035 * np.exp(-((x - a - .06 * Y[..., 1] ** 2) / .05) ** 2) * (X[..., 2] < .1)
    for a in (1.75, .65, -.50): d = smin(d, ell(Y, (a, .55, -.50), (.36, .42, .22)), .12)
    return d


def ladypro(X):
    Y = mirror(X); d = ell(X, (2.05, 0, .10), (1.28, 1.72, 1.02)); d = np.maximum(d, -(ell(X, (1.02, 0, .1), (1.18, 2.6, 2.0)))); d = np.maximum(d, -(X[..., 2] + .16 - .10 * Y[..., 1])); d = np.maximum(d, -ell(X, (3.42, 0, -.12), (.52, .78, .60))); return d - .03


def ladyhead(X):
    Y = mirror(X); d = ell(X, (.22, 0, .02), (.52, .56, .38)); d = smin(d, ell(X, (.62, 0, -.10), (.22, .30, .18)), .12); return smin(d, cap(X, (-.4, 0, 0), (.1, 0, 0), .42, .4), .1)


PARTS = dict(ladybody=(ladybody, (-3.4, -2.3, -1.0), (2.8, 2.3, 1.4), .036), ladypro=(ladypro, (1.4, -1.9, -.6), (3.6, 1.9, 1.3), .028), ladyhead=(ladyhead, (-1.0, -.8, -.6), (1.1, .8, .6), .02),
             thorax=(thorax, (-1.15, -.62, -.5), (1.95, .62, .85), .016), petiole=(petiole, (-1.6, -.4, -.25), (-.75, .4, .7), .014), gaster=(gaster, (-3.55, -1.0, -.85), (-1.1, 1.0, 1.15), .018), head=(head, (-.25, -.78, -.60), (1.52, .78, .62), .014))


def main():
    O = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "ant067"); os.makedirs(O, exist_ok=True)
    for n in sys.argv[1:] or PARTS: fn, lo, hi, h = PARTS[n]; v, f = sdf_mesh(fn, lo, hi, h); np.savez_compressed(os.path.join(O, n + ".npz"), v=v.astype(np.float32), f=f.astype(np.int32)); print(n, len(v), len(f))


if __name__ == "__main__": main()
