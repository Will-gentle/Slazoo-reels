"""Measure every reel itself (not its views): pace, pitch, pauses, cuts, motion, brightness, hook wording, timing.
Measured once per posted copy and cached in stats/features.json. Runs on the GitHub runner (ffmpeg, librosa, faster-whisper)."""
import json, os, re, subprocess, urllib.parse, urllib.request
import numpy as np, librosa
G, T, U = "https://graph.facebook.com/v23.0", os.environ["IG_ACCESS_TOKEN"], os.environ.get("IG_USER_ID", "17841475692331389")
def get(p, **q): return json.load(urllib.request.urlopen(f"{G}/{p}?" + urllib.parse.urlencode({**q, "access_token": T}), timeout=60))
P = "stats/features.json"; F = json.load(open(P)) if os.path.exists(P) else {}
posted = {p["media_id"]: p for p in json.load(open("queue/posted.json")) if p["kind"] == "main"}
media = [m for m in get(U + "/media", fields="id,media_product_type,media_url,caption,timestamp", limit=100)["data"] if m["media_product_type"] == "REELS"]
def pcm(path, sr): return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"], capture_output=True).stdout, np.float32)
def visual(path, dur):
    W, H, R = 72, 128, 10
    v = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vf", f"fps={R},scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout, np.uint8).reshape(-1, H, W, 3).astype(np.float32) / 255
    lum = v @ np.array([.2126, .7152, .0722], np.float32); d = np.abs(np.diff(lum, axis=0)).mean((1, 2))
    hist = np.array([np.histogram(f, 32, (0, 1), density=True)[0] / 32 for f in lum]); h = np.abs(np.diff(hist, axis=0)).sum(1)
    cut = [i for i in range(1, len(d) - 1) if d[i] > 0.045 and d[i] > 2.2 * np.median(d[max(0, i - 8):i + 9]) + 0.01 and d[i] == d[max(0, i - 2):i + 3].max()]
    cuts = [round((i + 1) / R, 1) for i in cut]; sat = v.max(3) - v.min(3)
    return {"cuts": len(cuts), "cut_times": cuts, "sec_per_shot": round(dur / (len(cuts) + 1), 2), "cuts_first_5s": sum(c <= 5 for c in cuts), "motion": round(float(d.mean() * 100), 2), "motion_first_3s": round(float(d[:3 * R].mean() * 100), 2),
            "brightness": round(float(lum.mean()), 3), "brightness_first_s": round(float(lum[:R].mean()), 3), "contrast": round(float(lum.std((1, 2)).mean()), 3), "saturation": round(float(sat.mean()), 3), "warmth": round(float((v[..., 0] - v[..., 2]).mean()), 3)}
def speech(wav, words):
    x = pcm(wav, 16000); f0, vo, _ = librosa.pyin(x, fmin=65, fmax=400, sr=16000, frame_length=1024); f = f0[vo & ~np.isnan(f0)]
    span = words[-1]["e"] - words[0]["s"]; gaps = [b["s"] - a["e"] for a, b in zip(words, words[1:])]
    sent = next((i for i, w in enumerate(words) if w["w"][-1] in ".?!"), len(words) - 1); hook = " ".join(w["w"] for w in words[:sent + 1])
    num = [w["s"] for w in words if re.search(r"\d", w["w"])]; full = " ".join(w["w"] for w in words)
    med = float(np.median(f)) if len(f) > 30 else None
    return {"pitch_hz": round(med, 1) if med else None, "pitch_range_semitones": round(float(np.subtract(*np.percentile(12 * np.log2(f / med), [90, 10]))), 1) if med else None,
            "brightness_voice_hz": round(float(np.median(librosa.feature.spectral_centroid(y=x, sr=16000)))), "words": len(words), "wpm": round(len(words) / span * 60), "words_first_3s": sum(w["s"] < 3 for w in words), "words_first_10s": sum(w["s"] < 10 for w in words),
            "pause_share": round(sum(g for g in gaps if g > .25) / span, 3), "longest_pause": round(max(gaps), 2), "longest_pause_first_10s": round(max([b["s"] - a["e"] for a, b in zip(words, words[1:]) if b["s"] < 10] or [0]), 2),
            "hook_text": hook, "hook_s": round(words[sent]["e"], 2), "hook_words": sent + 1, "hook_question": "?" in hook, "hook_number": bool(re.search(r"\d", hook)), "hook_you": bool(re.search(r"\byou", hook, re.I)), "first_number_s": num[0] if num else None, "numbers": len(num), "you_count": len(re.findall(r"\byou", full, re.I))}
whisper = None
os.makedirs("stats/deep/words", exist_ok=True)
for m in media:
    p = posted.get(m["id"]); key = p["reel"] if p else "ig-" + m["id"]
    if key in F and F[key].get("wpm") and F[key].get("v") == 1: continue
    try:
        if p:
            s = "" if p["variant"] == "A" else "_" + p["variant"]; d = f"reels/{key}"
            vid, wav, words = f"{d}/render{s}.mp4", f"{d}/voice{s}.wav", json.load(open(f"{d}/words{s}.json"))
            if key.startswith("001"): vid = f"{d}/render.mp4"
        else:
            vid = wav = "/tmp/r.mp4"; urllib.request.urlretrieve(m["media_url"], vid)
            if whisper is None:
                from faster_whisper import WhisperModel; whisper = WhisperModel("small.en", compute_type="int8")
            words = [{"w": w.word.strip(), "s": round(w.start, 2), "e": round(w.end, 2)} for g in whisper.transcribe(pcm(vid, 16000), word_timestamps=True)[0] for w in g.words]
        json.dump(words, open(f"stats/deep/words/{key}.json", "w"), default=lambda o: o.item())
        dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", vid], capture_output=True, text=True).stdout)
        cap = m.get("caption") or ""
        F[key] = {"v": 1, "media_id": m["id"], "posted": m["timestamp"], "seconds": round(dur, 1), **speech(wav, words), **visual(vid, dur),
                  "caption_chars": len(cap), "caption_question": "?" in cap, "hashtags": cap.count("#"), "caption_emoji": bool(re.search(r"[\U0001F000-\U0001FAFF\u2600-\u27BF]", cap))}
        print(key, {k: F[key][k] for k in ("seconds", "pitch_hz", "wpm", "cuts", "motion_first_3s", "hook_s")}, flush=True)
    except Exception as e: print("FAILED", key, repr(e)[:300], flush=True)
    json.dump(F, open(P, "w"), indent=1, default=lambda o: o.item())
