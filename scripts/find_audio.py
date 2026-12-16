"""Find background tracks for a reel in Instagram's licensed catalogue (read-only).

python scripts/find_audio.py "curious instrumental" "playful pizzicato" ...
For trending music plus each search, downloads the preview and measures loudness (LUFS) and singing
(words Whisper hears in 45 s). Prints a table and writes audio_candidates.json. A good bed under a narrator is
instrumental (few words) and fits the reel's mood. Put the pick in reel.json: "audio_id", "audio_title", "audio_artist", "audio_link", "audio_lufs"."""
import json, os, re, subprocess, sys, urllib.request, wave
sys.path.insert(0, os.path.dirname(__file__))
from post import call, IG_ID, ApiError

def measure(url, i):
    src, wav = f"/tmp/a{i}.src", f"/tmp/a{i}.wav"
    try:
        urllib.request.urlretrieve(url, src)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-t", "45", "-ac", "1", "-ar", "16000", wav], check=True)
        out = subprocess.run(["ffmpeg", "-hide_banner", "-i", src, "-t", "60", "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
        return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", out)[-1]), wav
    except Exception as e:
        print("preview failed:", type(e).__name__); return None, None

def main():
    import numpy as np
    from faster_whisper import WhisperModel
    model = WhisperModel("base", compute_type="int8")
    found = {}
    for q in ["", *sys.argv[1:]]:
        try:
            res = call("GET", "ig_audio", audio_type="music", user_id=IG_ID, **({"search_query": q} if q else {})).get("audio", [])
        except ApiError as e:
            print("search failed:", q, str(e)[:200]); continue
        print(f"{q or 'TRENDING'}: {len(res)} tracks")
        for a in res[:10]:
            found.setdefault(a["audio_id"], {**a, "query": q or "trending"})
    rows = []
    for i, a in enumerate(found.values()):
        lufs, wav = measure(a["download_url"], i) if a.get("download_url") else (None, None)
        words = None
        if wav:
            w = wave.open(wav)  # decode ourselves: faster-whisper and the runner's PyAV don't get on
            audio = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
            segs, _ = model.transcribe(audio, vad_filter=True)
            words = sum(len(s.text.split()) for s in segs if s.no_speech_prob < 0.6)
        rows.append({"audio_id": a["audio_id"], "title": a.get("title"), "artist": a.get("display_artist"), "seconds": round((a.get("duration_in_ms") or 0) / 1000),
                     "lufs": lufs, "sung_words": words, "query": a["query"], "link": a.get("on_platform_audio_preview_link") or f"https://www.instagram.com/reels/audio/{a['audio_id']}/"})
    rows.sort(key=lambda r: (r["sung_words"] is None, r["sung_words"] or 0))
    json.dump(rows, open("audio_candidates.json", "w"), indent=1, ensure_ascii=False)
    for r in rows: print("ROW", json.dumps(r, ensure_ascii=False))

if __name__ == "__main__":
    main()
