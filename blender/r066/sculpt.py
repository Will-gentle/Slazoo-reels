"""Offline sculpting for reel 066 (system python with scikit-image): python3 blender/r066/sculpt.py -> assets/turtle066/*.npz
Turtle units: shell length = 1, +Y forward, +Z up, X to her right."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "r067"))
from sculpt import sdf_mesh, ell, cap, smin
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "turtle066")
mx = lambda X: np.concatenate([np.abs(X[..., :1]), X[..., 1:]], -1)
smax = lambda a, b, k: -smin(-a, -b, k)


def turtle_head(X, adult=False):
    M = mx(X); k = 1.0
    d = ell(X, (0, .675, .060), (.108, .150, .098)); d = smin(d, ell(X, (0, .800, .040), (.062, .078, .058)), .05); d = smin(d, ell(M, (.066, .620, .020), (.058, .100, .066)), .05)          # skull, snout, cheek muscle
    d = smin(d, ell(X, (0, .862, .030), (.026, .022, .034)), .030)                                                                                                                        # hooked beak
    d = smin(d, ell(M, (.056, .735, .098), (.044, .070, .026)), .022)                                                                                                                     # brow
    jaw = ell(X, (0, .742, -.022), (.066, .104, .032)); d = smin(d, jaw, .016)
    mouth = np.maximum(np.abs(X[..., 2] - (.006 - .10 * np.clip(X[..., 1] - .80, 0, 1) + .10 * np.clip(.72 - X[..., 1], 0, 1))) - .0022, .655 - X[..., 1]); d = smax(d, -np.maximum(mouth, -(d + .012)), .004)
    nk = cap(X, (0, .60, .030), (0, .34, .010), .084, .125) - .0045 * np.sin(X[..., 1] * 118 + 2.2 * np.sin(X[..., 0] * 16) + X[..., 2] * 20) * np.clip((.60 - X[..., 1]) * 12, 0, 1); d = smin(d, nk, .05)   # neck with folds
    d = smax(d, -ell(M, (.092, .740, .066), (.032, .038, .034)), .012)                                                                                                                    # eye socket
    lid = ell(M, (.078, .740, .066), (.0370, .0460, .0410)); hole = ell(M, (.114, .744, .066), (.040, .0365, .0290)); d = smin(d, smax(lid, -hole, .005), .012)                                 # one smooth lid with an almond opening
    d = smax(d, -ell(M, (.012, .870, .058), (.006, .010, .005)), .004); return d


def adult_head(X):
    return turtle_head(X)


def stump(X):
    """Shoulders, hips and tail: soft body inside the shell."""
    M = mx(X); d = ell(X, (0, .02, -.005), (.30, .42, .070)); d = smin(d, cap(M, (.14, .30, -.005), (.36, .285, -.015), .070, .050), .05); d = smin(d, cap(M, (.12, -.33, -.010), (.235, -.415, -.020), .055, .040), .04); d = smin(d, cap(X, (0, -.42, -.010), (0, -.60, -.030), .040, .008), .04); return d


def crab_body(X):
    """Ghost crab, shell 1 wide, +Y forward."""
    d = smax(ell(X, (0, 0, .24), (.56, .48, .25)), np.abs(X[..., 0]) + .18 * np.abs(X[..., 1] - .1) - .475, .09); d = smax(d, X[..., 1] - .36 + .25 * X[..., 0] ** 2, .06); d = smin(d, ell(X, (0, .30, .16), (.30, .10, .13)), .05); d = smin(d, ell(mx(X), (.20, -.02, .44), (.15, .22, .03)), .07); d = d + .006 * np.sin(X[..., 0] * 60) * np.sin(X[..., 1] * 57); return d


def grouper(X):
    """Big-mouthed reef fish, length 1, +Y forward."""
    y = X[..., 1]; M = mx(X); w = np.interp(y, [-.5, -.36, -.1, .15, .32, .46, .52], [.008, .035, .085, .115, .100, .066, .045]); hh = np.interp(y, [-.5, -.36, -.1, .15, .32, .46, .52], [.045, .055, .135, .165, .135, .085, .055]); cz = np.interp(y, [-.5, -.1, .2, .5], [.0, .01, .005, -.02])
    q = np.sqrt((X[..., 0] / w) ** 2 + (np.abs((X[..., 2] - cz) / hh)) ** 2); d = (q - 1) * np.minimum(w, hh) * .8; d = smax(smax(d, y - .500, .050), -.49 - y, .01); d = smin(d, ell(X, (0, .420, -.055), (.055, .105, .035)), .03)
    d = smin(d, ell(X, (0, .445, -.066), (.050, .090, .030)), .03); m = np.maximum(np.abs(X[..., 2] + .026 - .9 * (y - .50) * (y < .5) * np.abs(y - .50) * 2.2) - .0030, .345 - y); d = smax(d, -np.maximum(m, -(d + .03)), .006); d = smin(d, ell(M, (.070, .350, -.052), (.022, .050, .016)), .018); g = np.abs(np.hypot((y - .30) * 1.0, (X[..., 2] - .0) * .75) - .125) - .003; d = smax(d, -np.maximum(np.maximum(np.maximum(g, y - .25), np.abs(X[..., 2] - .010) - .088 + .02 * np.sin(y * 40)), -(d + .007)), .006); d = smin(d, ell(M, (.066, .378, .056), (.022, .034, .031)), .018); return d


def shark(X):
    """Tiger-ish shark, length 1, +Y forward, fins included."""
    y = X[..., 1]; M = mx(X); w = np.interp(y, [-.42, -.30, -.1, .1, .28, .42, .5, .53], [.008, .018, .050, .068, .066, .050, .030, .012]); hh = np.interp(y, [-.42, -.30, -.1, .1, .28, .42, .5, .53], [.012, .022, .056, .075, .066, .042, .028, .022]); cz = np.interp(y, [-.42, -.1, .2, .5], [.018, .004, .0, .006]); q = np.sqrt((X[..., 0] / w) ** 2 + ((X[..., 2] - cz) / hh) ** 2); d = (q - 1) * np.minimum(w, hh) * .8; d = smax(d, y - .505 + .9 * X[..., 0] ** 2 * 6, .040); d = smax(d, -.425 - y, .006)
    def fin(a, b, c, th, ax): # quad-ish blade through root a-b to tip c
        P = X if ax == "x" else M; a, b, c = (np.array(v, np.float32) for v in (a, b, c)); u = (a + b) / 2; t = np.clip(((P - u) @ (c - u)) / ((c - u) @ (c - u)), 0, 1); mid = u + t[..., None] * (c - u); half = np.linalg.norm(a - b) / 2 * (1 - t) ** .85 + .004; r = P - mid; dirc = (a - b) / np.linalg.norm(a - b); L_ = np.linalg.norm(c - u); al = r @ dirc - .13 * L_ * 4 * t * (1 - t) * (1 - .35 * t); nrm = np.cross(a - b, c - u); nrm = nrm / np.linalg.norm(nrm); n_ = np.abs(r @ nrm); return np.maximum(np.maximum(np.abs(al) - half, n_ - th * (1 - .7 * t)), np.abs(((P - u) @ (c - u)) / np.linalg.norm(c - u) - np.linalg.norm(c - u) * t) - .002) - .002
    for f in (fin((0, .10, .06), (0, -.03, .055), (0, -.045, .165), .0042, "x"), fin((.05, .205, -.025), (.046, .115, -.030), (.190, .010, -.070), .0042, "m"), fin((0, -.37, .025), (0, -.43, .020), (0, -.540, .165), .004, "x"), fin((0, -.385, .010), (0, -.425, .008), (0, -.47, -.075), .005, "x"), fin((.018, -.17, -.035), (.014, -.23, -.030), (.065, -.255, -.060), .004, "m"), fin((0, -.235, .030), (0, -.275, .026), (0, -.30, .055), .003, "x")): d = smin(d, f, .012)
    m = np.maximum(np.abs(X[..., 2] + .020 + .10 * np.clip(.47 - y, 0, 1)) - .002, .36 - y); return smax(d, -np.maximum(m, -(d + .010)), .003)


def main():
    os.makedirs(OUT, exist_ok=True); J = dict(head=(turtle_head, (-.17, .30, -.15), (.17, .92, .18), .0026), stump=(stump, (-.45, -.66, -.13), (.45, .48, .12), .007), crab=(crab_body, (-.66, -.6, -.1), (.66, .6, .6), .012), grouper=(grouper, (-.16, -.56, -.22), (.16, .60, .22), .004), shark=(shark, (-.26, -.60, -.14), (.26, .58, .22), .0032))
    for k in (sys.argv[1:] or J): fn, lo, hi, h = J[k]; v, f = sdf_mesh(fn, lo, hi, h); np.savez_compressed(os.path.join(OUT, k + ".npz"), v=v.astype(np.float32), f=f.astype(np.int32)); print(k, len(v), len(f), v.min(0).round(3), v.max(0).round(3))


if __name__ == "__main__": main()
