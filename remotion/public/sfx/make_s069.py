"""Sound for reel 069 (spacesuit leak), all synthesised. Rule: sound dies as the air leaves, so the hiss fades over the 15 seconds,
your own heartbeat takes over, and 'Then, nothing' is true silence."""
import numpy as np, wave, os
from scipy.signal import butter, sosfilt
os.chdir(os.path.dirname(os.path.abspath(__file__)))
SR = 48000; rng = np.random.default_rng(69); T = lambda d: np.arange(int(d * SR)) / SR; N = lambda d: rng.standard_normal(int(d * SR))
def save(name, x, pk=0.89, fade=0.012):
    x = np.stack([x, x], 1) if x.ndim == 1 else x; x = x / (np.abs(x).max() + 1e-9) * pk; k = int(fade * SR); r = np.linspace(0, 1, k)[:, None]; x[:k] *= r; x[-k:] *= r[::-1]
    with wave.open(f"s069_{name}.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes())
f_ = lambda x, a, kind, o=2: sosfilt(butter(o, a, kind, fs=SR, output="sos"), x)
def verb(x, g=0.5, n=12, d0=0.031):
    y = x.copy()
    for i in range(1, n): d = int(SR * d0 * i * (1 + 0.17 * (i % 3))); y[d:] += g ** (i * 0.75) * x[:-d]
    return y
def put(x, s, y, g=1.0): i = int(s * SR); e = min(len(x), i + len(y)); x[i:e] += g * y[:e - i]
# leak: a violent jet that thins out as the pressure falls (3.8 to 0.1 psi in ten seconds)
t = T(15); p = np.exp(-t / 3.6) + 0.02 * (1 - t / 15); fl = 1 + 0.18 * f_(N(15), 9, "low") / 0.02; L, R = (f_(N(15), [900, 9500], "band") * 0.8 + f_(N(15), [2600, 5200], "band") + 0.7 * f_(N(15), 160, "low") for _ in range(2)); save("leak", np.stack([L, R], 1) * (p * np.clip(fl, .5, 1.6))[:, None], .85, .004)
# first burst of the tear (frame one)
t = T(.6); save("burst", (f_(N(.6), [300, 7000], "band") * np.exp(-t / .09) + 1.2 * np.sin(2 * np.pi * (70 * t + 25 * np.exp(-t / .05))) * np.exp(-t / .16)), .9, .002)
# heart: starts under the hiss, ends up all you hear; 95 to 168 beats a minute, slipping at the end
x = np.zeros(int(15 * SR)); s = 1.0
while s < 14.75:
    k = s / 15; tt = T(.34); th = lambda f, d: np.sin(2 * np.pi * (f * tt + 14 * (1 - np.exp(-tt / .03)))) * np.exp(-tt / d); g = .22 + .95 * k; put(x, s, th(46, .075), g); put(x, s + .15, th(58, .055), g * .62); s += 60 / (95 + 73 * k) * (1 + (.25 if k > .92 else 0))
save("heart", f_(x, 420, "low"), .95)
# suit caution tone
t = T(1.7); save("alarm", f_(sum(np.sin(2 * np.pi * f * t) for f in (1480, 1973)) * ((t % .42) < .21), [700, 4200], "band"), .7)
# gasp held, then the tear
t = T(.75); save("gasp", f_(N(.75), [500, 3800], "band") * np.interp(t, [0, .10, .5, .62, .75], [0, .5, 1, .15, 0]) ** 1.4)
x = np.zeros(int(.9 * SR)); s = 0
while s < .55: put(x, s, f_(N(.03), [900, 8000], "band") * np.exp(-T(.03) / .004), rng.uniform(.3, 1) * np.exp(-s / .3)); s += rng.exponential(.014)
save("tear", verb(x + .5 * f_(N(.9), [2500, 9000], "band") * np.exp(-T(.9) / .22), .3, 6))
# boiling spit: soft fizz made of thousands of small pops, wetter ones on top
def boil(d, a, b, slow=1.0):
    x = np.zeros(int(d * SR)); s = 0
    while s < d - .05:
        k = s / d; q = rng.uniform(.5, 1.0) ** 2; f = rng.uniform(500, 2600) / slow; tt = T(.05 * slow); put(x, s, np.sin(2 * np.pi * (f * tt + f * 9 / slow * tt * tt)) * np.exp(-tt / (.008 * slow)), q); s += rng.exponential(1 / (a + (b - a) * k))
    return x
save("boil", np.stack([boil(5.15, 14, 170), boil(5.15, 14, 170)], 1) + .08 * f_(N(5.15), [3000, 9000], "band")[:, None] * np.linspace(0, 1, int(5.15 * SR))[:, None])
save("boilslow", verb(np.stack([boil(3.6, 10, 46, 2.4), boil(3.6, 10, 46, 2.4)], 1), .4, 8), .85)
t = T(.5); save("pop", verb(np.sin(2 * np.pi * (240 * t + 900 * t * t)) * np.exp(-t / .022) + .8 * f_(N(.5), [1500, 7000], "band") * np.exp(-t / .012), .3, 5))
# swelling: rubber and skin pulled tight, stopping dead
t = T(1.75); fr = 70 + 150 * (t / 1.75) ** 1.6; st = np.sign(np.sin(2 * np.pi * np.cumsum(fr * (1 + .12 * f_(N(1.75), 14, "low") / .03)) / SR)); save("swell", f_(st, [260, 1700], "band") * np.interp(t, [0, .3, 1.55, 1.66, 1.75], [.15, .5, 1, .05, 0]) + .35 * f_(N(1.75), 300, "low") * (t / 1.75))
# eyesight going: ears ring, everything closes, cut
t = T(1.8); save("ring", (np.sin(2 * np.pi * 5200 * t) * .5 + np.sin(2 * np.pi * 5290 * t) * .35) * (t / 1.8) ** 2 + 1.3 * np.sin(2 * np.pi * np.cumsum(120 - 85 * t / 1.8) / SR) * (t / 1.8) ** 1.5, .8, .003)
# 1966: pumps and mains hum in a steel room
t = T(8.4); hum = sum(np.sin(2 * np.pi * 60 * k * t + k) / k ** 1.2 for k in (1, 2, 3, 4, 7)); pump = f_(N(8.4), 240, "low") * (.5 + .5 * np.sin(2 * np.pi * 3.1 * t) ** 6) * 5; save("room", np.stack([hum + pump + .5 * f_(N(8.4), [400, 1400], "band"), hum + np.roll(pump, 900) + .5 * f_(N(8.4), [400, 1400], "band")], 1), .6, .08)
t = T(1.2); save("clunk", verb(sum(g * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, g, d in ((86, 1, .14), (213, .8, .18), (540, .5, .22), (1270, .35, .12), (2310, .2, .06))) + .5 * f_(N(1.2), 2500, "low") * np.exp(-t / .02), .5, 14))
# the hose: latch, bang, roar
t = T(2.6); x = 1.5 * f_(N(2.6), [250, 8000], "band") * np.exp(-t / .75) * np.minimum(1, t / .004) + 1.4 * np.sin(2 * np.pi * (58 * t + 20 * np.exp(-t / .03))) * np.exp(-t / .13); put(x, 0, sum(np.sin(2 * np.pi * f * T(.3)) * np.exp(-T(.3) / d) for f, d in ((1850, .05), (3320, .03), (5100, .02))), 1.0); save("hose", verb(x, .35, 8), .95, .001)
t = T(1.6); save("fall", verb(1.4 * np.sin(2 * np.pi * (48 * t + 9 * np.exp(-t / .04))) * np.exp(-t / .16) + sum(g * np.sin(2 * np.pi * f * t + 3 * np.sin(2 * np.pi * 7 * t) * np.exp(-t / .2)) * np.exp(-t / d) for f, g, d in ((187, .5, .5), (463, .4, .45), (911, .3, .3), (1730, .2, .2))) + .6 * f_(N(1.6), 1800, "low") * np.exp(-t / .03), .5, 14))
# air back on: buzzer, then a rush that rises and settles
t = T(2.4); bz = np.sign(np.sin(2 * np.pi * 112 * t)) * ((t < .22) | ((t > .32) & (t < .54))); save("airon", .22 * f_(bz, [200, 2400], "band") + f_(N(2.4), [180, 5200], "band") * np.interp(t, [0, .25, .9, 1.7, 2.4], [0, .35, 1, .45, 0]) + .6 * f_(N(2.4), 170, "low") * np.interp(t, [0, .9, 2.4], [0, 2, 0]))
# lunch: one honest crunch
x = np.zeros(int(.8 * SR))
for s, g in ((.02, 1), (.09, .7), (.31, .45), (.52, .35)):
    q = s
    for _ in range(26): put(x, q, f_(N(.02), [700, 6500], "band") * np.exp(-T(.02) / .003), g * rng.uniform(.3, 1)); q += rng.exponential(.0035)
save("crunch", x, .8)
# the hiss that starts it all over again
t = T(1.9); save("hiss", f_(N(1.9), [2800, 9500], "band") * (t / 1.9) ** 2.2 + .25 * f_(N(1.9), [5200, 5900], "band", 4) * (t / 1.9), .8, .003)
t = T(.8); save("whoosh", f_(N(.8), [200, 1600], "band") * np.sin(np.pi * t / .8) ** 2); t = T(.05); save("tick", np.sin(2 * np.pi * 2600 * t) * np.exp(-t / .004) + .4 * f_(N(.05), 5000, "high") * np.exp(-t / .002), .6, .001)
