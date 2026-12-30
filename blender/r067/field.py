"""The real sound field of the machine in reel 067: every one of the 72 speakers is a 40 kHz piston, and their waves are added up.
Writes assets/ant067/field.exr: one (r, z) half-slice, R,G = real,imag part of the TOP bowl's pressure, B = |top+bottom|, all normalised.
python blender/r067/field.py          (needs numpy and scipy; run once)"""
import math, os, sys
import numpy as np
LAM = .865; K = 2 * math.pi / LAM                 # cm; TinyLev: 8.65 mm at 25 C
R0 = 6.0; RING = ((6, 10.4), (12, 20.7), (18, 31.0)); A = .45     # bowl radius of curvature, rings (count, degrees off the axis), piston radius
RM, ZM, NR, NZ = 3.6, 5.4, 384, 1152               # the slice: r 0..RM, z -ZM..ZM


def seats(top=True):
    """Positions and inward directions of the 36 speakers of one bowl; centre of the machine is the origin."""
    P = []
    for n, th in RING:
        for k in range(n):
            a = 2 * math.pi * (k + (.5 if n == 12 else 0)) / n; t = math.radians(th); s = 1 if top else -1
            P.append((R0 * math.sin(t) * math.cos(a), R0 * math.sin(t) * math.sin(a), s * R0 * math.cos(t)))
    return np.array(P)


def pressure(P, X):
    from scipy.special import j1
    out = np.zeros(len(X), complex)
    for p in P:
        d = X - p; r = np.linalg.norm(d, axis=1).clip(.3); n = -p / np.linalg.norm(p); c = (d @ n) / r; s = np.sqrt(np.clip(1 - c * c, 0, 1)); q = K * A * s
        D = np.where(q < 1e-4, 1.0, 2 * j1(q) / np.where(q < 1e-4, 1, q)) * (c > 0); out += D / r * np.exp(1j * K * r)
    return out


def main():
    r = np.linspace(0, RM, NR); z = np.linspace(-ZM, ZM, NZ); Rr, Zz = np.meshgrid(r, z); tot_t, tot_b = 0, 0; ang = np.linspace(0, math.pi / 6, 5)[:-1]
    for a in ang:                                    # nearly round already: average a few cuts
        X = np.stack([Rr * math.cos(a), Rr * math.sin(a), Zz], -1).reshape(-1, 3); tot_t = tot_t + pressure(seats(True), X); tot_b = tot_b + pressure(seats(False), X)
    T = (tot_t / len(ang)).reshape(NZ, NR); B = (tot_b / len(ang)).reshape(NZ, NR); S = np.abs(T - B)      # driven in antiphase: a quiet gap sits exactly at the centre
    m = np.percentile(np.abs(T), 99.9); T = T / m; S = S / np.percentile(S, 99.95); g = S[:, 0]; mins = [round(float(z[i]), 2) for i in range(1, NZ - 1) if g[i] < g[i - 1] and g[i] < g[i + 1] and abs(z[i]) < 2.5]
    print("quiet gaps on the axis (cm):", mins); O = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "ant067"); os.makedirs(O, exist_ok=True)
    import cv2; os.environ["OPENCV_IO_ENABLE_OPENEXR"] = "1"
    np.savez_compressed(os.path.join(O, "field.npz"), top=np.stack([T.real, T.imag], -1).astype(np.float16), stand=S.astype(np.float16)); cv2.imwrite("/tmp/field.png", np.concatenate([np.clip(np.abs(T), 0, 1), np.clip(T.real * .5 + .5, 0, 1), np.clip(S, 0, 1)], 1)[::-1] * 255)


if __name__ == "__main__": main()
