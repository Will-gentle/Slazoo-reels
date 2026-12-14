"""Collect voice jobs and write the Kaggle kernel.

Each reels/<id>/voice.json ({"voice", "text", "hook"}) gives job <id> -> voice.wav. If the reel's
reel.json lists hook variants ({"hooks": {"A": ..., "B": ...}}), each extra variant V becomes job
<id>__V -> voice_V.wav, with the hook line swapped. Jobs whose wav already exists are skipped."""
import glob, json, os, sys
jobs = []
for p in sorted(glob.glob("reels/*/voice.json")):
    d = os.path.dirname(p); rid = os.path.basename(d)
    j = json.load(open(p))
    spec = json.load(open(f"{d}/reel.json")) if os.path.exists(f"{d}/reel.json") else {}
    want = [("A", j["text"])]
    for v, line in spec.get("hooks", {}).items():
        if v != "A" and "hook" in j:
            want.append((v, j["text"].replace(j["hook"], spec.get("spoken_hooks", {}).get(v, line), 1)))
    for v, text in want:
        wav = f"{d}/voice.wav" if v == "A" else f"{d}/voice_{v}.wav"
        if os.path.exists(wav) and "--force" not in sys.argv: continue
        jobs.append({**j, "text": text, "id": rid if v == "A" else f"{rid}__{v}"})
os.makedirs("voice/kernel", exist_ok=True)
open("voice/kernel/voice_job.py", "w").write("JOBS = " + json.dumps(jobs) + "\n" + open("voice/engine.py").read())
user = os.environ["KAGGLE_USERNAME"]
json.dump({"id": f"{user}/slazoo-voice", "title": "slazoo-voice", "code_file": "voice_job.py", "language": "python",
           "kernel_type": "script", "is_private": True, "enable_gpu": True, "machine_shape": "NvidiaTeslaT4", "enable_internet": True,
           "dataset_sources": [], "competition_sources": [], "kernel_sources": []},
          open("voice/kernel/kernel-metadata.json", "w"))
print(len(jobs), "jobs:", [j["id"] for j in jobs])
open(os.environ.get("GITHUB_OUTPUT", "/dev/null"), "a").write(f"jobs={len(jobs)}\n")
