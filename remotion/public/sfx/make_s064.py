"""Underwater SFX for reel 064, synthesised (no third-party audio)."""
import numpy as np, wave
from scipy.signal import butter, sosfilt
SR = 48000
rng = np.random.default_rng(64)
def save(name, x):
    x = x / (np.max(np.abs(x)) + 1e-9) * 0.89
    st = np.stack([x, x], 1) if x.ndim == 1 else x
    with wave.open(name, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st * 32767).astype(np.int16).tobytes())
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def lpf(x, hi, o=2): return sosfilt(butter(o, hi, 'low', fs=SR, output='sos'), x)
def env(n, att, dec):
    t = np.arange(n) / SR; return np.minimum(1, t / att) * np.exp(-t / dec)
def bubble(dur, f0, rise, amp, start, n):
    t = np.arange(int(dur * SR)) / SR; f = f0 * (1 + rise * t / dur)
    b = amp * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (dur / 4))
    out = np.zeros(n); s = int(start * SR); e = min(n, s + len(b)); out[s:e] += b[:e - s]; return out
def verb(x, taps=((0.031, 0.5), (0.057, 0.35), (0.089, 0.25), (0.131, 0.15))):
    y = x.copy()
    for d, g in taps: y[int(d * SR):] += g * x[:len(x) - int(d * SR)]
    return y
# ambience: deep muffled water bed (slowly breathing low noise) + sparse distant bubbles, 50 s
n = int(50 * SR); t = np.arange(n) / SR
bed = lpf(rng.standard_normal(n), 260, 4) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.07 * t)) + 0.4 * lpf(rng.standard_normal(n), 90, 2)
bubs = sum(bubble(rng.uniform(0.02, 0.07), rng.uniform(700, 2200), 0.4, rng.uniform(0.05, 0.18), rng.uniform(0, 49.5), n) for _ in range(90))
L = bed + bubs; R = np.roll(bed, 900) + np.roll(bubs, 300)
save('s064_ambience.wav', np.stack([L, R], 1))
# whoosh: muffled underwater swish
n = int(0.8 * SR); t = np.arange(n) / SR
x = rng.standard_normal(n); w = np.zeros(n)
for k, (lo, hi) in enumerate([(120, 400), (200, 700), (300, 1200), (250, 900)]):
    seg = slice(k * n // 4, (k + 1) * n // 4); w[seg] = bp(x, lo, hi)[seg]
w = lpf(w, 1500) * np.sin(np.pi * t / t[-1]) ** 2
save('s064_whoosh.wav', np.stack([w * np.linspace(1.2, 0.6, n), w * np.linspace(0.6, 1.2, n)], 1))
# xray: rising shimmer (detuned sines) with a soft reverb tail
n = int(1.6 * SR); t = np.arange(n) / SR
sh = sum(np.sin(2 * np.pi * f * (1 + 0.5 * t) * t + k) * (0.6 ** k) for k, f in enumerate((660, 990, 1320, 1980)))
sh = verb(sh * np.minimum(1, t / 0.5) * np.exp(-np.clip(t - 0.6, 0, None) * 2.5))
save('s064_xray.wav', sh)
# pulses: a train of soft electric ticks (neurons firing)
n = int(2.6 * SR); out = np.zeros(n)
for k in range(26):
    s = int((0.05 + k * 0.095 + rng.uniform(-0.02, 0.02)) * SR); m = int(0.03 * SR)
    tick = bp(rng.standard_normal(m), 2500, 7000) * env(m, 0.0005, 0.004) + np.sin(2 * np.pi * 1800 * np.arange(m) / SR) * env(m, 0.0005, 0.006) * 0.4
    out[s:s + m] += tick * (0.4 + 0.6 * (k / 26))
save('s064_pulses.wav', verb(out))
# taste: little sparkle chime
n = int(1.2 * SR); t = np.arange(n) / SR
ch = sum(np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, d in ((1568, 0.35), (2093, 0.25), (2637, 0.18)))
save('s064_taste.wav', verb(ch))
# reach: slow wet stretch (filtered noise swell + low creak)
n = int(1.8 * SR); t = np.arange(n) / SR
rs = bp(rng.standard_normal(n), 150, 600) * np.sin(np.pi * t / t[-1]) ** 1.5 + 0.3 * np.sin(2 * np.pi * (90 + 40 * t) * t) * np.sin(np.pi * t / t[-1])
save('s064_reach.wav', rs)
# ink: deep whump + burst of bubbles + swirling tail
n = int(3.0 * SR); t = np.arange(n) / SR
wh = np.sin(2 * np.pi * np.cumsum(55 + 60 * np.exp(-t * 6)) / SR) * env(n, 0.005, 0.35) * 1.3
burst = lpf(rng.standard_normal(n), 900) * env(n, 0.01, 0.5)
bb = sum(bubble(rng.uniform(0.03, 0.1), rng.uniform(400, 1600), 0.5, rng.uniform(0.1, 0.3), rng.uniform(0.0, 1.2), n) for _ in range(60))
save('s064_ink.wav', np.stack([wh + burst + bb, wh + 0.8 * burst + np.roll(bb, 500)], 1))
# light: airy swell for "skin can sense light"
n = int(2.0 * SR); t = np.arange(n) / SR
li = sum(np.sin(2 * np.pi * f * t) for f in (523, 784, 1046)) * np.sin(np.pi * np.clip(t / 2.0, 0, 1)) ** 2
save('s064_light.wav', verb(li))
print("ok")
