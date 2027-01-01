"""Film pacing for a finished voiceover: change the speed a little and leave room for the picture after chosen words.
python voice/pace.py <raw dir with voice.wav + words.json> reels/<id> 1.06 "race.:.5" "water.:.6" ...   (word as heard, its last letters are enough; seconds of extra silence after it)
Words whose start Whisper put inside a silence are moved to the sound."""
import json, subprocess, sys, tempfile
import numpy as np, soundfile as sf
raw, out, sp = sys.argv[1], sys.argv[2], float(sys.argv[3]); gaps = [(g.rsplit(":", 1)[0], float(g.rsplit(":", 1)[1])) for g in sys.argv[4:]]; words = json.load(open(f"{raw}/words.json")); t = tempfile.mktemp(".wav"); subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", f"{raw}/voice.wav", "-af", f"rubberband=tempo={sp}:pitchq=quality" if "rubberband" in subprocess.run(["ffmpeg", "-hide_banner", "-filters"], capture_output=True, text=True).stdout else f"atempo={sp}", t], check=True); x, sr = sf.read(t)
for w in words: w["s"] /= sp; w["e"] = w.get("e", w["s"] + .2) / sp
def sil(x): win = int(sr * .02); db = 20 * np.log10(np.sqrt(np.convolve(x ** 2, np.ones(win) / win, "same")) + 1e-9); e = np.flatnonzero(np.diff(np.r_[0, (db < -40).astype(int), 0])); return [(a / sr, b / sr) for a, b in zip(e[::2], e[1::2]) if (b - a) / sr > .12]
S = sil(x); i = 0; cuts = []
for name, d in gaps:
    i = next(k for k in range(i, len(words)) if words[k]["w"].endswith(name)) + 1; s0 = words[i - 1]["s"]; a, b = next((a, b) for a, b in S if b > s0 + .1 and a > s0); cuts.append(((a + b) / 2, d))
P, last = [], 0
for c, d in cuts: P += [x[int(last * sr):int(c * sr)], np.zeros((int(d * sr),) + x.shape[1:])]; last = c
x2 = np.concatenate(P + [x[int(last * sr):]]); shift = lambda u: u + sum(d for c, d in cuts if c <= u + 1e-6)
for w in words: m = shift(w["s"]); w["e"] = round(max(shift(w["e"]), m + .05), 3); w["s"] = m
for a, b in sil(x2):
    K = [w for w in words if a - .02 <= w["s"] < b]
    if K: K[-1]["s"] = b
for w in words: w["s"] = round(w["s"], 3); w["e"] = max(w["e"], round(w["s"] + .06, 3))
sf.write(f"{out}/voice.wav", x2, sr); json.dump(words, open(f"{out}/words.json", "w")); print(round(len(x2) / sr, 2), " ".join(f"{w['w']}@{w['s']:.2f}" for w in words))
