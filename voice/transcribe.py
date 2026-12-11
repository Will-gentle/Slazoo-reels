"""Word timestamps for every reel that has voice.wav but no words.json (runs on CPU)."""
import glob, json, os, sys
from faster_whisper import WhisperModel
import soundfile as sf
from scipy.signal import resample_poly
from math import gcd

def load16k(path):
    a, sr = sf.read(path, dtype="float32")
    if a.ndim > 1: a = a.mean(axis=1)
    g = gcd(16000, sr)
    return resample_poly(a, 16000 // g, sr // g).astype("float32")

todo = [d for d in sorted(glob.glob("reels/*")) if os.path.exists(f"{d}/voice.wav") and (not os.path.exists(f"{d}/words.json") or "--force" in sys.argv)]
print("to transcribe:", todo)
if not todo: sys.exit(0)
m = WhisperModel("large-v3", device="cpu", compute_type="int8", cpu_threads=4)
rep = json.load(open("voice/last_report.json")) if os.path.exists("voice/last_report.json") else {}
for d in todo:
    segs, _ = m.transcribe(load16k(f"{d}/voice.wav"), language="en", word_timestamps=True, vad_filter=False)
    wd = [{"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3)} for s in segs for w in s.words]
    json.dump(wd, open(f"{d}/words.json", "w"))
    rid = os.path.basename(d); rep.setdefault(rid, {}).update(heard=" ".join(x["w"] for x in wd), transcribed=True)
    print(rid, len(wd), "words")
json.dump(rep, open("voice/last_report.json", "w"), indent=2)
