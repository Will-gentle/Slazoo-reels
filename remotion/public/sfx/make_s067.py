"""Sound for reel 067 (floating ant), all synthesised. The joke is in the mix: 72 voices scream upwards until they pass out of hearing, and the room goes dead quiet."""
import numpy as np, wave, os
from scipy.signal import butter, sosfilt
os.chdir(os.path.dirname(os.path.abspath(__file__)))
SR = 48000; rng = np.random.default_rng(67); T = lambda d: np.arange(int(d * SR)) / SR; N = lambda d: rng.standard_normal(int(d * SR))
def save(name, x, pk=0.89, fade=0.012):
    x = np.stack([x, x], 1) if x.ndim == 1 else x; x = x / (np.abs(x).max() + 1e-9) * pk; k = int(fade * SR); r = np.linspace(0, 1, k)[:, None]; x[:k] *= r; x[-k:] *= r[::-1]
    with wave.open(f"s067_{name}.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes())
f_ = lambda x, a, kind, o=2: sosfilt(butter(o, a, kind, fs=SR, output="sos"), x)
sweep = lambda fr: np.sin(2 * np.pi * np.cumsum(fr) / SR)
def verb(x, g=0.5, n=12, d0=0.031):
    y = x.copy()
    for i in range(1, n): d = int(SR * d0 * i * (1 + 0.17 * (i % 3))); y[d:] += g ** (i * 0.75) * x[:-d]
    return y
def put(x, s, y, g=1.0): i = int(s * SR); e = min(len(x), i + len(y)); x[i:e] += g * y[:e - i]
def choir(d, f0, f1, curve=1.0, n=72, wid=.05):
    """72 voices sliding together, each a little out of tune."""
    t = T(d); u = (t / d) ** curve; L, R = np.zeros(len(t)), np.zeros(len(t))
    for i in range(n): k = 1 + rng.normal(0, wid); fr = f0 * (f1 / f0) ** u * k * (1 + .006 * np.sin(2 * np.pi * rng.uniform(3, 9) * t + i)); s = sweep(fr) * (fr < 17000); p = rng.uniform(); L += s * p; R += s * (1 - p)
    return np.stack([L, R], 1)
# the scream: starts loud and glassy, climbs, and is gone by "you can't hear a thing"
d = 3.86; t = T(d); e = np.interp(t, [0, .04, 1.6, 3.2, 3.78, d], [.5, 1, .8, .55, .18, 0])[:, None]; x = choir(d, 900, 15500, 1.5) * e; sub = sweep(np.full(len(t), 43.0)) * np.exp(-t / .5) * 40; save("scream", x + sub[:, None], .85, .004)
# room: nothing but a far-off fridge and one tick
t = T(1.5); x = .03 * f_(N(1.5), 180, "low") * 8 + .012 * np.sin(2 * np.pi * 50 * t); put(x, .62, f_(N(.05), [1800, 6000], "band") * np.exp(-T(.05) / .004), .5); save("room", x, .30)
# legs: dry, tiny, quick
def legs(d, rate):
    x = np.zeros(int(d * SR)); s = .02
    while s < d - .05: put(x, s, f_(N(.025), [2500, 9000], "band") * np.exp(-T(.025) / rng.uniform(.0015, .004)), rng.uniform(.3, 1)); s += rng.exponential(1 / rate) * .6 + .4 / rate
    return x
save("legs", np.stack([legs(2.6, 21), legs(2.6, 21)], 1), .7)
# the frequency meter: one pure note climbing out of hearing
t = T(1.75); fr = 180 * (15800 / 180) ** (np.clip(t / 1.45, 0, 1) ** 1.15); save("climb", sweep(fr) * np.interp(t, [0, .05, 1.2, 1.5, 1.75], [0, 1, .5, .12, 0]) * np.minimum(1, 900 / fr + .16), .8)
# waves going past the ant like wind
t = T(2.1); g = .5 + .5 * np.sin(2 * np.pi * 2.6 * t - 1.2); save("gale", np.stack([f_(N(2.1), [160, 2600], "band") * g ** 2, f_(N(2.1), [160, 2600], "band") * np.roll(g, 2500) ** 2], 1), .85, .05)
# jet: fan whine, roar, chest
t = T(2.0); k = np.clip(t / 1.2, 0, 1); roar = f_(N(2.0), [40, 1800], "band") * 3.0 + f_(N(2.0), [1800, 9000], "band") * .8; wh = sum(sweep(f * (1 + .5 * k)) * a for f, a in ((1150, .35), (2300, .20), (3480, .10))); x = roar * (.45 + .9 * k) + wh * .5 + 1.6 * f_(N(2.0), 75, "low") * 5; save("jet", np.stack([x, np.roll(x, 380)], 1), .95, .006)
# 36 down, 36 up, then the crash and the freeze
save("down", choir(2.1, 5200, 420, .9, 36) * np.interp(T(2.1), [0, .06, 1.5, 2.1], [0, 1, .7, .1])[:, None], .8); save("up", choir(1.85, 420, 5200, 1.1, 36) * np.interp(T(1.85), [0, .06, 1.4, 1.85], [0, .8, 1, .5])[:, None], .8)
t = T(3.0); x = 2.2 * sweep(38 + 60 * np.exp(-t / .05)) * np.exp(-t / .30) + f_(N(3.0), [200, 5000], "band") * np.exp(-t / .07); s = .03
for f in (1046.5, 1318.5, 1568, 2093, 2637, 3136, 4186): put(x, s, np.sin(2 * np.pi * f * T(2.4)) * np.exp(-T(2.4) / .7), .30); s += .036
for i in range(60): put(x, .05 + rng.exponential(.22), f_(N(.03), [5000, 12000], "band") * np.exp(-T(.03) / .003), .5 * rng.uniform())
save("freeze", verb(x, .5, 10), .95, .003)
# a bead caught: a soft rubbery pluck
for i, f in enumerate((392, 493.9, 587.3, 740)): t = T(.9); save(f"catch{i}", verb(np.sin(2 * np.pi * (f * t + 5 * np.exp(-t / .03) * np.sin(2 * np.pi * 19 * t))) * np.exp(-t / .16), .4, 7), .8, .003)
t = T(.7); save("water", verb(sweep(420 + 900 * np.clip(t / .09, 0, 1) ** 2) * np.exp(-t / .07), .45, 8), .8, .003)
t = T(.6); save("squelch", f_(N(.6), [150, 1400], "band") * np.abs(np.sin(2 * np.pi * (9 * t + 14 * t * t))) * np.exp(-t / .16) + .5 * sweep(140 - 90 * t / .6) * np.exp(-t / .09), .8)
t = T(1.6); save("gem", verb(sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, a, d in ((2637, 1, .5), (3951, .6, .4), (5274, .5, .3), (7902, .3, .2))), .5, 9), .7, .002)
# 2006: mains hum and a wall clock running fast
t = T(5.2); x = .05 * f_(N(5.2), 220, "low") * 8 + .03 * sum(np.sin(2 * np.pi * 50 * k * t) / k for k in (1, 2, 3)); s = .3
while s < 5.0: put(x, s, f_(N(.04), [1500, 5000], "band") * np.exp(-T(.04) / .003), .45); s += np.interp(s, [0, 1.2, 3.6, 5], [.34, .075, .055, .30])
save("lab", x, .5)
# wing cases snap, wings start, she leaves
def buzz(d, env, f0=88, f1=104): t = T(d); fr = np.interp(t, [0, d], [f0, f1]) * (1 + .02 * f_(N(d), 12, "low") / .03); p = np.cumsum(fr) / SR; w = sum(np.sin(2 * np.pi * p * k + .7 * k) / k ** .75 for k in range(1, 26)); return (f_(w, [120, 5200], "band") + .5 * f_(N(d), [900, 6000], "band") * (np.sin(2 * np.pi * p) ** 2)) * np.interp(t, *env)
x = np.zeros(int(1.4 * SR)); put(x, 0, f_(N(.05), [900, 7000], "band") * np.exp(-T(.05) / .003), 1.5); put(x, .035, f_(N(.05), [1500, 9000], "band") * np.exp(-T(.05) / .003), 1.0); b = buzz(1.3, ([0, .06, .25, .7, 1.3], [0, .5, 1, .8, .35])); put(x, .06, b / np.abs(b).max(), .8); save("takeoff", x, .9, .002)
b = buzz(1.15, ([0, .2, .9, 1.02, 1.15], [.2, .8, 1, .2, 0])); save("flyin", b, .8)
t = T(1.0); gl = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, a, d in ((1870, 1, .10), (3120, .7, .08), (4650, .5, .05), (820, .8, .06))); x = gl + 1.4 * np.sin(2 * np.pi * 120 * t) * np.exp(-t / .05) + .8 * f_(N(1.0), [300, 4000], "band") * np.exp(-t / .012); put(x, .30, f_(buzz(.5, ([0, .1, .4, .5], [0, 1, .8, 0])), 900, "low"), .16); save("jar", verb(x, .35, 6), .95, .002)
# the last second winds back up into the first scream
t = T(1.6); save("rise", choir(1.6, 240, 900, 1.6, 40) * ((t / 1.6) ** 2.2)[:, None], .8, .003)
t = T(.5); save("whoosh", f_(N(.5), [250, 3800], "band") * np.sin(np.pi * t / .5) ** 2, .7)
