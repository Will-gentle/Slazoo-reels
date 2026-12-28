"""Sound effects for reel 028 (Starfish Prime), synthesised, no third-party audio. There is no explosion on purpose: space carried no bang."""
import numpy as np, wave, os
from scipy.signal import butter, sosfilt
os.chdir(os.path.dirname(os.path.abspath(__file__)))
SR = 48000; rng = np.random.default_rng(28); T = lambda d: np.arange(int(d * SR)) / SR; N = lambda d: rng.standard_normal(int(d * SR))
def save(name, x, pk=0.89, fade=0.02):
    x = np.stack([x, x], 1) if x.ndim == 1 else x; x = x / (np.abs(x).max() + 1e-9) * pk; k = int(fade * SR); r = np.linspace(0, 1, k)[:, None]; x[:k] *= r; x[-k:] *= r[::-1]
    with wave.open(f"s028_{name}.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes())
f_ = lambda x, a, kind, o=2: sosfilt(butter(o, a, kind, fs=SR, output="sos"), x)
def verb(x, g=0.5, n=9):
    y = x.copy()
    for i in range(1, n): d = int(SR * 0.037 * i * (1 + 0.13 * (i % 3))); y[d:] += g ** (i * 0.8) * x[:-d]
    return y
# night: surf breathing + crickets
t = T(6); surf = f_(N(6), 900, "low") * (0.45 + 0.55 * np.sin(2 * np.pi * t / 5.2 - 1) ** 2); cr = sum(np.sin(2 * np.pi * f * t) * (np.sin(2 * np.pi * r * t + p) > 0.2) * (np.sin(2 * np.pi * 1.1 * t + p) > -0.1) for f, r, p in ((4300, 27, 0), (4750, 31, 2)))
save("night", np.stack([surf + 0.035 * f_(cr, 6000, "low"), np.roll(surf, 4000) + 0.03 * f_(cr, 6000, "low")], 1), 0.7, 0.05)
# flash: an eerie bright swell, no impact
t = T(3.2); sw = sum(np.sin(2 * np.pi * f * t + 2 * np.sin(2 * np.pi * 0.7 * t + k)) / (k + 1) for k, f in enumerate((110, 165, 277, 440, 659))); a = np.minimum(1, t / 0.12) * np.exp(-t / 1.1)
save("flash", verb((sw + 0.5 * f_(N(3.2), [2500, 9000], "band") * np.exp(-t / 0.5)) * a))
# fuses: street lamps failing one after another (23 frames), relay clunk + spark + dying hum
L, R = np.zeros(int(2.2 * SR)), np.zeros(int(2.2 * SR))
for i in range(22):
    s = int((0.02 + i * 0.035) * SR); tt = T(0.16); g = 0.35 + 0.65 * i / 21; p = (np.sin(2 * np.pi * 120 * tt) * np.exp(-tt / 0.03) + 0.7 * f_(N(0.16), [1800, 7000], "band") * np.exp(-tt / 0.009)) * g
    pan = 0.3 + 0.4 * (i % 2); L[s:s + len(p)] += p * (1 - pan); R[s:s + len(p)] += p * pan
tt = T(1.3); h = np.sin(2 * np.pi * np.cumsum(120 * np.exp(-tt / 0.9)) / SR) * np.exp(-tt / 0.4) * 0.5; s = int(0.8 * SR); L[s:s + len(h)] += h; R[s:s + len(h)] += h
save("fuses", np.stack([L, R], 1))
# one lamp: mains hum, surge, spark, nothing
t = T(2.1); hum = sum(np.sin(2 * np.pi * 120 * k * t) / k for k in (1, 2, 3, 5)); on = np.where(t < 1.35, 0.22, 0.0) + np.where((t > 1.35) & (t < 1.42), 1.0, 0) + np.where((t > 1.5) & (t < 1.55), 0.6, 0); sp = np.zeros_like(t); i = int(1.42 * SR); q = f_(N(0.3), [1500, 9000], "band") * np.exp(-T(0.3) / 0.03); sp[i:i + len(q)] = q
save("lamp", hum * on + 1.6 * sp)
# party: glasses and a far-off radio hiss
t = T(3.2); x = 0.10 * f_(N(3.2), [400, 2600], "band")
for s, f in ((0.35, 2100), (0.52, 2790), (1.6, 2430), (2.35, 3050)): tt = T(0.7); g = sum(np.sin(2 * np.pi * f * m * tt) * np.exp(-tt / (0.25 / m)) / m for m in (1, 2.76, 5.4)); i = int(s * SR); g = g[:len(x) - i]; x[i:i + len(g)] += 0.6 * g
mel = sum(np.sin(2 * np.pi * f * t) * ((t > s) & (t < s + 0.42)) * np.exp(-np.clip(t - s, 0, 9) / 0.3) for s, f in ((0.1, 392), (0.5, 494), (0.9, 587), (1.3, 494), (1.8, 440), (2.2, 523), (2.6, 659))); x += 0.35 * f_(np.tanh(2 * mel), [500, 2200], "band")
save("party", verb(x, 0.35, 5))
# noon: the sky opening
t = T(2.6); save("noon", verb(sum(np.sin(2 * np.pi * f * (1 + 0.02 * t) * t) for f in (220, 330, 440, 554, 880)) * np.minimum(1, t / 0.08) * np.exp(-t / 0.9) + 0.8 * f_(N(2.6), 3000, "high") * np.exp(-t / 0.35)))
# pulse: a low sweep that arrives
t = T(2.4); k = np.clip(t / 2.0, 0, 1); a = k ** 2.5 * np.where(t < 2.0, 1, np.exp(-(t - 2.0) / 0.08)); save("pulse", (np.sin(2 * np.pi * np.cumsum(45 + 160 * k ** 3) / SR) + 0.5 * f_(N(2.4), [300, 1800], "band")) * a)
# alarm: clapper bell, 10 strikes a second
x = np.zeros(int(2.4 * SR)); tt = T(0.5); hit = sum(g * np.sin(2 * np.pi * f * tt) * np.exp(-tt / d) for f, g, d in ((1180, 1, 0.3), (2360, 0.6, 0.2), (3290, 0.55, 0.14), (4870, 0.4, 0.08), (6400, 0.25, 0.05)))
for i in range(int(2.0 * 10)): s = int(i / 10 * SR); e = min(len(x), s + len(hit)); x[s:e] += hit[:e - s] * rng.uniform(0.8, 1)
save("alarm", verb(x, 0.3, 5))
# aurora: slow glassy drone
t = T(3.4); save("aurora", verb(sum(np.sin(2 * np.pi * f * t + 3 * np.sin(2 * np.pi * r * t)) for f, r in ((146.8, 0.3), (220, 0.23), (293.7, 0.41), (440.5, 0.17))) * np.sin(np.pi * t / t[-1]) ** 0.6))
# geiger: clicks that crowd in as the belt closes
x = np.zeros(int(4.0 * SR)); c = f_(N(0.012), [1500, 8000], "band") * np.exp(-T(0.012) / 0.002); s = 0.1
while s < 3.9: i = int(s * SR); x[i:i + len(c)] += c[:len(x) - i] * rng.uniform(0.5, 1); s += rng.exponential(0.16 * (1 - 0.88 * s / 4.0))
save("geiger", x)
# telstar: telemetry blips that go flat
t = T(3.6); x = np.zeros_like(t)
for i in range(12): s = i * 0.28; f = 1320 if i < 5 else 1320 - 70 * (i - 4); g = 1 if i < 5 else max(0, 1 - (i - 4) * 0.12); m = (t > s) & (t < s + 0.09); x += g * np.sin(2 * np.pi * f * t) * m
save("telstar", verb(f_(x, 4000, "low"), 0.3, 4) + 0.02 * f_(N(3.6), 5000, "low"))
# whoosh and warhead hiss
t = T(0.8); save("whoosh", f_(N(0.8), [200, 1600], "band") * np.sin(np.pi * t / 0.8) ** 2)
t = T(2.5); save("coast", (np.sin(2 * np.pi * 52 * t) + 0.5 * np.sin(2 * np.pi * 78.3 * t) + 0.15 * f_(N(2.5), 500, "low")) * np.sin(np.pi * t / t[-1]) ** 0.5)
