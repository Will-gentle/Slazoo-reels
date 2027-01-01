"""Sound for reel 066 (one turtle's race), all synthesised: film sound. Close and dry on the sand, then the door shuts and everything is water."""
import numpy as np, wave, os
from scipy.signal import butter, sosfilt
os.chdir(os.path.dirname(os.path.abspath(__file__)))
SR = 48000; rng = np.random.default_rng(66); T = lambda d: np.arange(int(d * SR)) / SR; N = lambda d: rng.standard_normal(int(d * SR))
def save(name, x, pk=0.89, fade=0.012):
    x = np.stack([x, x], 1) if x.ndim == 1 else x; x = x / (np.abs(x).max() + 1e-9) * pk; k = int(fade * SR); r = np.linspace(0, 1, k)[:, None]; x[:k] *= r; x[-k:] *= r[::-1]
    with wave.open(f"s066_{name}.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes())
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
def thud(d=1.2, f0=95, f1=34, k=.25): t = T(d); return sweep(f1 + (f0 - f1) * np.exp(-t / .06)) * np.exp(-t / k)
def under(d, env, lo=40, hi=420): t = T(d); e = E(t, *env); return st(f_(N(d), [lo, hi], "band") * e, f_(N(d), [lo, hi], "band") * e) * 3 + (np.sin(2 * np.pi * 48 * t) * e * .5)[:, None]
def grains(d, n, lo, hi, dens=lambda u: 1.0, w=.012):
    x = np.zeros(int(d * SR)); [put(x, s, f_(N(.03), [lo, hi], "band") * np.exp(-T(.03) / (w * rng.uniform(.3, 1))), rng.uniform(.2, 1) * dens(s / d)) for s in rng.uniform(0, d - .04, n)]; return x
def patter(d, rate=11, g=1.0):
    x = np.zeros(int(d * SR)); [put(x, s + rng.uniform(-.012, .012), f_(N(.05), [500, 5200], "band") * np.sin(np.pi * T(.05) / .05) ** 1.3, g * rng.uniform(.5, 1)) for s in np.arange(.03, d - .08, 1 / rate)]; return x
d = 2.2; t = T(d); save("surf", sea(5.0, ([0, 1.1, 2.0, 3.2, 4.2, 5], [.3, 1, .4, .9, .35, .3]), 180, 4200), .5, .3)
x = f_(N(d), [700, 9000], "band") * E(t, [0, .06, .22, .8, d], [0, .35, 1, .35, 0]); y = np.zeros(len(t)); put(y, .09, thud(1.2), 3.0); g_ = grains(d, 260, 1800, 9500, lambda u: max(0, 1 - u) ** 1.2); save("burst", st(x + y + g_, np.roll(x, 200) + y + np.roll(g_, 400)), .95, .003)
save("patter", patter(2.4) + .5 * grains(2.4, 160, 1500, 8000), .6, .03)
x = np.zeros(int(2.4 * SR)); [np.add(x, patter(2.4, r, .5), out=x) for r in (9, 10.3, 11.7, 13.1, 14.4, 8.1)]; save("crowd", st(x, np.roll(x, 2600)), .6, .25)
d = 1.9; t = T(d); save("dig", st(f_(N(d), [90, 900], "band") * (1 + .8 * np.sin(2 * np.pi * 4.2 * t)), f_(N(d), [90, 900], "band") * (1 + .8 * np.sin(2 * np.pi * 4.2 * t + 1))) * 2 * E(t, [0, .2, 1.25, 1.5, d], [.3, 1, 1, .2, 0])[:, None] + grains(d, 200, 1200, 6000)[:, None] * 1.4, .7, .03)
save("glow", pad(2.6, (146.8, 220, 293.7, 440, 587.3), ([0, 1.9, 2.35, 2.6], [.02, 1, .6, 0]), .005), .8, .03)
x = np.zeros(int(2.2 * SR)); [put(x, s, f_(N(.02), [1800, 7000], "band") * np.exp(-T(.02) / .003), a) for s, a in [(.1 + .075 * i + rng.uniform(0, .02), .6) for i in range(11)] + [(1.12, 2.2), (1.16, 1.8)]]; put(x, 1.15, f_(N(.9), [200, 2600], "band") * E(T(.9), [0, .08, .7, .9], [0, 1, .5, 0]), .8); put(x, 1.14, thud(.8, 120, 46), 1.4); save("crab", verb(x, .42, 9, .021), .85)
x = np.zeros(int(1.9 * SR)); put(x, .03, thud(.6, 140, 55, .12), 1.6); put(x, .03, f_(N(.2), [600, 5000], "band") * np.exp(-T(.2) / .05), .9); u = T(.28); kw = f_(np.sign(np.sin(2 * np.pi * np.cumsum(430 - 160 * u / .28) / SR)) * np.sin(np.pi * u / .28) + .4 * N(.28) * np.sin(np.pi * u / .28), [350, 2600], "band"); put(x, .50, kw, 1.1); put(x, .98, f_(N(.16), [700, 6000], "band") * np.sin(np.pi * T(.16) / .16) ** 2, 1.1); put(x, 1.11, thud(.7, 180, 50, .14), 2.6); put(x, 1.11, f_(N(.12), [900, 8000], "band") * np.exp(-T(.12) / .02), 1.5); save("heron", verb(x, .35, 7, .03), .92)
x = patter(1.5, 15, .5); [put(x, s, thud(.4, 150, 60, .1), 1.3) for s in (.25, .62, 1.05)]; [put(x, s, f_(N(.02), [1800, 7000], "band") * np.exp(-T(.02) / .003), 1.2) for s in rng.uniform(0, 1.4, 16)]; save("massacre", verb(x, .35, 6), .8)
d = 3.3; t = T(d); e = E(t, [0, 1.4, 2.5, 2.85, d], [.06, .3, 1, .9, 0]) ** 1.5; w = st(f_(N(d), [50, 1100], "band") * 3, f_(N(d), [50, 1100], "band") * 3) * e[:, None] + st(f_(N(d), [1100, 9500], "band"), f_(N(d), [1100, 9500], "band")) * (e ** 1.5)[:, None] * 1.1; w[:, 0] += sweep(E(t, [0, 2.4, d], [40, 46, 30])) * e * 3; w[:, 1] += sweep(E(t, [0, 2.4, d], [40, 46, 30])) * e * 3; save("wave", w, .97, .02)
d = 3.4; t = T(d); x = under(d, ([0, .04, .9, d], [1.6, 1.6, .55, .4])); b_ = np.zeros(len(t))
for s in np.sort(rng.exponential(.55, 90)):
    if s < d - .2: u = T(.09); f0 = rng.uniform(350, 1500); put(b_, s, np.sin(2 * np.pi * np.cumsum(f0 * (1 + 1.4 * u / .09)) / SR) * np.exp(-u / .025), rng.uniform(.1, .6))
save("plunge", x + st(b_, np.roll(b_, 900)) + np.stack([thud(d, 80, 30, .5)] * 2, 1) * 3, .9, .003)
save("deep", under(5.0, ([0, .6, 4.2, 5], [.2, 1, .9, 0])), .6, .2)
d = 3.0; t = T(d); save("dread", pad(d, (36.7, 38.9, 73.4, 77.8), ([0, 1.6, 2.5, d], [.05, 1, .7, 0]), .006) + (np.sin(2 * np.pi * 31 * t) * E(t, [0, 1.6, d], [0, 1, 0]) * 6)[:, None], .9, .05)
x = np.zeros((int(1.7 * SR), 2))
for s, p in ((0, .2), (.18, .8), (.36, .35), (.55, .7), (.74, .25), (.95, .6)): u = T(.5); q = f_(N(.5), [110, 1500], "band") * np.exp(-((u - .2) / .07) ** 2); i = int(s * SR); x[i:i + len(q), 0] += q * p; x[i:i + len(q), 1] += q * (1 - p)
save("chase", x + under(1.7, ([0, .2, 1.3, 1.7], [.3, 1, 1, 0])) * .25, .9)
d = 2.0; t = T(d); x = f_(N(d), [80, 900], "band") * E(t, [0, .5, .86, .90, d], [.05, .3, 1.2, .1, 0]) ** 1.3 * 2; put(x, .90, thud(1.0, 130, 32, .32), 4.2); put(x, .90, f_(N(.06), [500, 3500], "band") * np.exp(-T(.06) / .01), 2.0); save("jaws", x, .97, .01)
d = 3.5; t = T(d); x = np.zeros(len(t)); [put(x, s, np.sin(2 * np.pi * (1500 if k % 2 else 1180) * T(.05)) * np.exp(-T(.05) / .008), .5) for k, s in enumerate(np.arange(.1, 3.2, .125))]; save("day", pad(d, (110, 164.8, 220, 329.6, 440, 659.3), ([0, .9, 1.7, 2.6, d], [.1, .7, 1, .5, 0]), .004) * 2 + st(x, np.roll(x, 500)) + sea(d, ([0, 1.7, d], [.3, .8, .2]), 300, 3000) * .5, .7, .1)
save("gold", pad(2.6, (196, 246.9, 293.7, 392, 493.9), ([0, .5, 1.8, 2.6], [0, 1, .7, 0]), .004), .7, .1)
d = 2.5; t = T(d); save("up", sea(d, ([0, 1.5, 2.2, d], [.03, .6, 1, 0]), 200, 4500) * 1.6 + pad(d, (98, 196, 293.7), ([0, 2.0, d], [.05, 1, 0])), .8, .05)
d = 4.0; t = T(d); sh = np.zeros((len(t), 2))
for i in range(26): s = .5 + i * .11; f = rng.choice((1174.7, 1318.5, 1568, 1760, 2093, 2349)); u = T(.7); q = np.sin(2 * np.pi * f * u) * np.exp(-u / .2); p = rng.random(); i0 = int(s * SR); m_ = min(len(q), len(t) - i0); sh[i0:i0 + m_, 0] += q[:m_] * p * .5; sh[i0:i0 + m_, 1] += q[:m_] * (1 - p) * .5
save("field", pad(d, (73.4, 110, 146.8, 220, 293.7, 440), ([0, .9, 1.5, 3.3, d], [.1, .3, 1, .8, 0]), .005) * 2.2 + sh, .85, .05)
save("road", pad(3.2, (110, 164.8, 220, 277.2, 329.6, 440), ([0, .4, 2.4, 3.2], [0, 1, .9, 0]), .005), .8, .1)
d = 1.9; t = T(d); save("shark", under(d, ([0, .7, 1.4, d], [.2, 1, 1, 0]), 30, 260) + (sweep(E(t, [0, .8, d], [34, 62, 40])) * E(t, [0, .7, 1.4, d], [0, 1, .6, 0]) * 5)[:, None], .92, .04)
d = 2.5; t = T(d); rain = st(f_(N(d), [1500, 11000], "band"), f_(N(d), [1500, 11000], "band")) * .5; x = np.zeros(len(t))
for s, a in ((.34, 1.0), (1.24, 1.2)): put(x, s, f_(N(1.2), [50, 5200], "band") * (np.exp(-T(1.2) / .03) * 2.6 + np.exp(-T(1.2) / .40) * (.6 + .4 * np.sin(2 * np.pi * 8 * T(1.2)))), a * 1.5)
save("storm", rain * E(t, [0, .08, 2.1, d], [0, 1, 1, 0])[:, None] + sea(d, ([0, .5, 1.3, 2.0, d], [.3, 1, .6, 1, 0]), 60, 1500) * 2 + st(verb(x, .5, 10), verb(x, .5, 10)), .95, .02)
d = 3.3; t = T(d); x = np.zeros(len(t))
for k in range(1, 8):
    s = 1.55 * (k / 7.3) ** .75; put(x, s, f_(N(.16), [150, 2500], "band") * np.sin(np.pi * T(.16) / .16) ** 2, .9); put(x, s + .03, thud(.5, 75, 42, .10), 1.4)
for s in (1.95, 2.18): put(x, s, thud(.5, 64, 40, .11), 1.5 if s < 2 else 1.0)
save("years", st(x, np.roll(x, 300)) + pad(d, (73.4, 110, 146.8, 220), ([0, 1.5, 1.8, 2.6, d], [.1, 1, .35, .5, 0]), .005) * 1.4, .88, .02)
d = 3.2; t = T(d); x = np.zeros(len(t)); [put(x, s, f_(N(.75), [60, 900], "band") * np.sin(np.pi * T(.75) / .75) ** 1.4, 1.5) for s in (.15, 1.15, 2.15)]; put(x, 1.7, f_(N(.9), [300, 1900], "band") * np.sin(np.pi * T(.9) / .9) ** 1.6, .55); [put(x, s, thud(.6, 70, 38, .14), 1.1) for s in (.5, 1.5, 2.5)]; save("home", st(x, x) + sea(d, ([0, .9, 1.8, d], [.5, .8, .3, .4]), 250, 4500) * .55, .85, .05)
d = 3.5; t = T(d); x = np.zeros(len(t)); [put(x, s, verb(sweep(260 - 90 * np.clip(T(.22) / .08, 0, 1)) * np.exp(-T(.22) / .035) + .5 * f_(N(.22), [300, 2200], "band") * np.exp(-T(.22) / .012), .3, 4), .8) for s in np.arange(.2, 2.1, .30)]; h_ = f_(N(d), [250, 6500], "band") * E(t, [0, 2.1, 2.5, 3.1, d], [0, 0, 1.1, 1.3, 0]); save("nest", verb(x, .4, 8, .017) + h_ + grains(d, 200, 1200, 8000, lambda u: max(0, u - .55) * 2) , .8, .02)
d = 2.6; save("still", sea(d, ([0, .8, 1.6, d], [.1, .8, .4, .3]), 180, 4200) + grains(d, 60, 2500, 9000, lambda u: max(0, 1 - 1.6 * u))[:, None] * .5, .5, .05)
t = T(.5); save("whoosh", f_(N(.5), [250, 3800], "band") * np.sin(np.pi * t / .5) ** 2, .7)
