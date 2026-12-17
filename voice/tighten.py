"""Tighten a finished voiceover without a new GPU run: cap long pauses and drop whole sentences at their pauses.
python voice/tighten.py reels/<id> "Oops, that's a bit obvious."   (extra args = sentences to drop, as heard)
Rewrites voice*.wav and words*.json together, so captions stay in sync. The originals stay in git history."""
import glob, json, re, sys
import numpy as np, soundfile as sf
d, drops = sys.argv[1].rstrip("/"), sys.argv[2:]
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
for wav in sorted(glob.glob(f"{d}/voice*.wav")):
    wp = f"{d}/words{wav[len(d) + 6:-4]}.json"
    x, sr = sf.read(wav); words = json.load(open(wp))
    win = int(sr * 0.02)
    db = 20 * np.log10(np.sqrt(np.convolve(x ** 2, np.ones(win) / win, "same")) + 1e-9)
    quiet = db < -40
    edges = np.flatnonzero(np.diff(np.r_[0, quiet.astype(int), 0]))
    sil = [(a / sr, b / sr) for a, b in zip(edges[::2], edges[1::2]) if (b - a) / sr >= 0.3]
    cuts = []
    for a, b in sil:  # keep part of each pause: longer between sentences than inside one
        L = b - a; before = [w for w in words if w["s"] < (a + b) / 2]
        end = bool(before) and before[-1]["w"][-1] in ".?!"
        keep = 0.12 if not before else min(L, 0.62 if L > 1.9 else 0.5 if end else 0.3)
        if b >= len(x) / sr - 0.05: keep = min(L, 0.25)
        if L - keep > 0.03: cuts.append((a + keep * 0.5, b - keep * 0.5) if before else (0, b - keep))
    for s in drops:
        toks = [norm(t) for t in s.split()]
        i = next(i for i in range(len(words)) if [norm(w["w"]) for w in words[i:i + len(toks)]] == toks)
        j = i + len(toks)
        mid = lambda t: next((a + b) / 2 for a, b in reversed(sil) if a < t)  # middle of the pause before time t
        cuts.append((mid(words[i]["s"] + 0.4), mid(words[j]["s"] + 0.4)))
        del words[i:j]
    merged = []
    for a, b in sorted(cuts):
        if merged and a <= merged[-1][1]: merged[-1][1] = max(b, merged[-1][1])
        else: merged.append([a, b])
    out, t, f = np.zeros(0), 0.0, int(sr * 0.012)
    for a, b in merged + [[len(x) / sr, None]]:
        seg = x[int(t * sr):int(a * sr)].copy()
        if len(seg) > 2 * f: seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
        out = np.r_[out, seg]; t = b
    new = lambda q: q - sum(max(0, min(q, b) - a) for a, b in merged)
    for w in words: w["s"], w["e"] = round(new(w["s"]), 3), round(new(w["e"]), 3)
    sf.write(wav, out, sr, subtype="PCM_16"); json.dump(words, open(wp, "w"))
    print(wav, f"{len(x) / sr:.1f} s -> {len(out) / sr:.1f} s")
