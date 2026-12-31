"""Sound for reel 070 (Jupiter), all synthesised: a weight in the sky you feel more than hear, then sea, rock and fire answering it."""
import numpy as np, wave, os
from scipy.signal import butter, sosfilt
os.chdir(os.path.dirname(os.path.abspath(__file__)))
SR = 48000; rng = np.random.default_rng(70); T = lambda d: np.arange(int(d * SR)) / SR; N = lambda d: rng.standard_normal(int(d * SR))
def save(name, x, pk=0.89, fade=0.012):
    x = np.stack([x, x], 1) if x.ndim == 1 else x; x = x / (np.abs(x).max() + 1e-9) * pk; k = int(fade * SR); r = np.linspace(0, 1, k)[:, None]; x[:k] *= r; x[-k:] *= r[::-1]
    with wave.open(f"s070_{name}.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes())
f_ = lambda x, a, kind, o=2: sosfilt(butter(o, a, kind, fs=SR, output="sos"), x); sweep = lambda fr: np.sin(2 * np.pi * np.cumsum(fr) / SR); E = lambda t, xs, ys: np.interp(t, xs, ys)
def verb(x, g=0.55, n=14, d0=0.037):
    y = x.copy()
    for i in range(1, n): d = int(SR * d0 * i * (1 + 0.17 * (i % 3))); y[d:] += g ** (i * 0.7) * x[:-d]
    return y
def put(x, s, y, g=1.0): i = int(s * SR); e = min(len(x), i + len(y)); x[i:e] += g * y[:max(0, e - i)]
st = lambda a, b: np.stack([a, b], 1)
def pad(d, notes, env, det=.004):
    t = T(d); L, R = np.zeros(len(t)), np.zeros(len(t))
    for f in notes:
        for k in range(5): q = f * (1 + rng.normal(0, det)); s = sum(np.sin(2 * np.pi * q * h * t + rng.uniform(0, 6)) / h ** 1.7 for h in range(1, 7)); p = rng.uniform(.2, .8); L += s * p; R += s * (1 - p)
    e = E(t, *env); return st(f_(L, 1600, "low") * e, f_(R, 1600, "low") * e)
def sea(d, env, lo=300, hi=5200): t = T(d); e = E(t, *env); return st(f_(N(d), [lo, hi], "band") * e, f_(N(d), [lo, hi], "band") * np.roll(e, 1800))
# the planet: a low brass-like swell with a sub under it; also carries the loop
t = T(4.0); save("jup", pad(4.0, (36.7, 55, 73.4, 110, 146.8), ([0, .05, .8, 2.4, 4], [.75, 1, .8, .5, 0])) + (1.3 * np.sin(2 * np.pi * 36.7 * t) * np.exp(-t / 1.3))[:, None] * 4, .9, .004)
save("shore", sea(2.6, ([0, .7, 1.4, 2.0, 2.6], [.25, .9, .35, .7, .2])), .6, .2)
t = T(2.2); x = pad(2.2, (293.7, 440, 587.3, 880, 1174.7), ([0, .03, .5, 2.2], [0, 1, .55, 0])); save("light", x + (sweep(70 * np.exp(-t / .5) + 34) * np.exp(-t / .5) * 9)[:, None] + st(f_(N(2.2), 5000, "high") * np.exp(-t / .25), f_(N(2.2), 5000, "high") * np.exp(-t / .3)) * 1.2, .9, .003)
x = np.zeros(int(1.45 * SR)); put(x, 0, f_(N(1.4), [300, 900], "band") * .02); save("night", x + .02 * np.sin(2 * np.pi * 4100 * T(1.45)) * (np.sin(2 * np.pi * 11 * T(1.45)) > 0) * (np.sin(2 * np.pi * 1.3 * T(1.45)) > -.2), .25, .1)
x = np.zeros(int(2.6 * SR))
for i in range(10): put(x, .05 + i * .25, (f_(N(.05), [2200, 7000], "band") + .8 * np.sin(2 * np.pi * (2300 if i % 2 else 1900) * T(.05))) * np.exp(-T(.05) / .006), 1 if i % 2 else .7)
save("tick", verb(x, .3, 5), .6, .003)
save("drain", sea(1.8, ([0, .25, 1.2, 1.8], [.2, 1, .7, .1]), 900, 9000), .7, .05)
d = 2.6; t = T(d); gr = f_(N(d), [30, 240], "band") * (1 + .8 * np.sin(2 * np.pi * 7 * t)) * 5; x = gr * E(t, [0, .2, 1.4, d], [.1, 1, .7, 0]) + sweep(E(t, [0, .5, d], [30, 90, 52])) * E(t, [0, .1, 1.2, d], [0, 1, .6, 0]) * 3; save("pull", st(x, x) + sea(d, ([0, .3, 1.2, d], [0, 1, .5, 0]), 200, 3000) * 1.2, .95, .02)
t = T(.8); save("plip", verb(sweep(500 + 500 * np.clip(t / .06, 0, 1)) * np.exp(-t / .09), .4, 7), .7, .003)
d = 1.5; t = T(d); x = np.zeros(len(t))
for s, f in ((.05, 210), (.5, 165), (.95, 240)): u = T(.5); put(x, s, np.sign(np.sin(2 * np.pi * np.cumsum(f * (1 + .25 * np.sin(2 * np.pi * 2.2 * u))) / SR)) * (rng.random(len(u)) < .6) * np.sin(np.pi * u / .5) ** 2)
x = f_(x, [150, 1800], "band"); [put(x, s, sweep(900 + 700 * np.clip(T(.12) / .05, 0, 1)) * np.exp(-T(.12) / .02), .25) for s in (.2, .43, .8, 1.1, 1.3)]; save("creak", verb(x, .5, 10), .8)
d = 2.4; t = T(d); e = E(t, [0, .5, 1.7, 2.1, d], [.05, .45, 1, 1, .2]) ** 1.6; save("wall", st(f_(N(d), [35, 900], "band") * 3, f_(N(d), [35, 900], "band") * 3) * e[:, None] + st(f_(N(d), [900, 9000], "band"), f_(N(d), [900, 9000], "band")) * (e ** 1.6)[:, None] * .8 + (np.sin(2 * np.pi * 34 * t) * e * 5)[:, None], .97, .02)
d = 1.7; t = T(d); x = f_(N(d), [22, 160], "band") * 6 * (1 + .6 * np.sin(2 * np.pi * 3.1 * t)) * E(t, [0, .15, 1.2, d], [0, 1, .8, 0]); [put(x, .1 + rng.exponential(.5) % 1.4, f_(N(.12), [300, 2500], "band") * np.exp(-T(.12) / .02), .8) for _ in range(14)]; put(x, .35, sweep(E(T(1.0), [0, 1], [95, 82])) * np.exp(-T(1.0) / .35), 1.2); save("ground", x, .95, .02)
d = 2.0; t = T(d); x = 4 * sweep(30 + 90 * np.exp(-t / .06)) * np.exp(-t / .5) + f_(N(d), [40, 1400], "band") * 3.2 * E(t, [0, .03, .5, d], [0, 1, .75, .35]); [put(x, rng.uniform(0, 1.9), f_(N(.04), [900, 7000], "band") * np.exp(-T(.04) / .006), rng.uniform(.3, 1.1)) for _ in range(70)]; save("erupt", st(x, np.roll(x, 300)), .97, .003)
t = T(1.3); x = f_(N(1.3), [60, 5000], "band") * (np.exp(-t / .03) * 2.4 + np.exp(-t / .35) * (.6 + .4 * np.sin(2 * np.pi * 9 * t))); save("thunder", verb(x, .6, 14, .05), .95, .002)
d = 3.0; t = T(d); save("dim", pad(d, (73.4, 110, 146.8, 220), ([0, .3, 1.3, 1.6, d], [.1, .6, 1, .25, 0])) + (sweep(E(t, [0, 1.25, 1.6, d], [420, 380, 60, 40])) * E(t, [0, .8, 1.35, 1.7, d], [0, .2, .6, .3, 0]) * 3)[:, None], .85, .03)
d = 2.3; x = sea(d, ([0, .8, 1.5, d], [.15, .5, .2, .35]), 200, 2600); 
for s in (.15, .42, 1.25, 1.52): x[int(s * SR):int(s * SR) + int(.3 * SR)] += (np.sin(2 * np.pi * 46 * T(.3)) * np.exp(-T(.3) / .07))[:, None] * 2.0
save("dark", x, .6, .08)
save("space", pad(4.4, (55, 82.4, 110, 164.8, 329.6), ([0, .5, 3.4, 4.4], [0, 1, .7, 0]), .006), .7, .1)
x = np.zeros(int(2.6 * SR)); [put(x, .02 + s, sum(a * np.sin(2 * np.pi * f * k * T(.10)) * np.exp(-T(.10) / dd) for f, a, dd in ((2950, 1, .010), (5400, .6, .006), (1800, .4, .014))), g) for s, k, g in zip(np.sort(rng.uniform(0, 1.5, 60) ** 1.4), rng.uniform(.8, 1.25, 60), rng.uniform(.2, 1, 60))]; put(x, 0, sum(np.sin(2 * np.pi * f * T(2.2)) * np.exp(-T(2.2) / q) for f, q in ((523, .7), (1307, .5), (2510, .3))), .55); save("scale", verb(x, .4, 8), .8, .003)
for nm, d in (("fly", 1.5),): t = T(d); e = np.exp(-((t - .75) / .24) ** 2); a = f_(N(d), [60, 1600], "band") * e; save(nm, st(a * E(t, [0, d], [1, .25]), a * E(t, [0, d], [.25, 1])) + (sweep(E(t, [0, .75, d], [95, 80, 52])) * e * 2)[:, None], .9, .02)
d = 1.9; save("gas", sea(d, ([0, .3, 1.4, d], [.1, 1, .7, 0]), 500, 7000) + (f_(N(d), [30, 120], "band") * 4 * E(T(d), [0, .3, 1.5, d], [0, 1, .7, 0]))[:, None], .7, .05)
d = 3.8; t = T(d); br = np.zeros(len(t)); [put(br, s, f_(N(1.1), [350, 2400], "band") * np.sin(np.pi * T(1.1) / 1.1) ** 1.5, g) for s, g in ((.15, 1.0), (1.6, .7))]; save("helmet", st(br, br), .5, .05)
d = 1.8; save("rise", pad(d, (36.7, 55, 73.4, 110, 146.8), ([0, d], [0, 1])) * (T(d) / d)[:, None], .85, .004)
t = T(.5); save("whoosh", f_(N(.5), [250, 3800], "band") * np.sin(np.pi * t / .5) ** 2, .7)
