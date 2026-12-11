"""Find beats in every music track: remotion/public/assets/music_*.mp3 -> <name>.beats.json
{"tempo": bpm or null, "beats": [s...], "onsets": [s...]}. Pure numpy (spectral flux + autocorrelation)."""
import glob, json, subprocess, numpy as np
SR, HOP, N = 22050, 512, 2048
for f in sorted(glob.glob("remotion/public/assets/music_*.mp3")):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
    a = np.frombuffer(raw, dtype=np.float32)
    win = np.hanning(N).astype(np.float32)
    frames = np.lib.stride_tricks.sliding_window_view(a, N)[::HOP] * win
    mag = np.log1p(np.abs(np.fft.rfft(frames, axis=1)) * 10)
    flux = np.maximum(np.diff(mag, axis=0), 0).sum(axis=1)
    flux = (flux - flux.mean()) / (flux.std() + 1e-9)
    fps = SR / HOP
    # onsets: local maxima above a moving threshold
    k = int(fps * 0.25)
    thr = np.convolve(flux, np.ones(2 * k + 1) / (2 * k + 1), mode="same") + 0.8
    on = [i for i in range(1, len(flux) - 1) if flux[i] > thr[i] and flux[i] >= flux[i - 1] and flux[i] >= flux[i + 1]]
    onsets = [round(i / fps, 3) for i in on]
    # tempo from autocorrelation of the flux (60-180 bpm)
    ac = np.correlate(flux, flux, mode="full")[len(flux) - 1:]
    lo, hi = int(fps * 60 / 180), int(fps * 60 / 60)
    peaks = [i for i in range(lo + 1, hi - 1) if ac[i] > ac[i - 1] and ac[i] >= ac[i + 1]]
    lag = max(peaks, key=lambda i: ac[i]) if peaks else lo
    # how much the peak stands above the surrounding valley
    strength = (ac[lag] - ac[max(lo, lag // 2):lag].min()) / ac[0] if peaks else 0.0
    tempo = round(60 * fps / lag, 1) if strength > 0.12 else None
    beats = []
    if tempo:
        period = lag
        phase = max(range(period), key=lambda p: flux[p::period].sum())
        beats = [round((phase + j * period) / fps, 3) for j in range((len(flux) - phase) // period)]
    out = f[:-4] + ".beats.json"
    json.dump({"tempo": tempo, "pulse_strength": round(float(strength), 3), "beats": beats, "onsets": onsets}, open(out, "w"))
    print(out, "tempo", tempo, "strength", round(float(strength), 3), "onsets", len(onsets))
