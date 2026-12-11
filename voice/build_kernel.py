"""Collect reels/*/voice.json that have no voice.wav yet and write the Kaggle kernel."""
import glob, json, os, sys
jobs = []
for p in sorted(glob.glob("reels/*/voice.json")):
    d = os.path.dirname(p)
    if os.path.exists(f"{d}/voice.wav") and "--force" not in sys.argv: continue
    j = json.load(open(p)); j["id"] = os.path.basename(d); jobs.append(j)
os.makedirs("voice/kernel", exist_ok=True)
open("voice/kernel/voice_job.py", "w").write("JOBS = " + json.dumps(jobs) + "\n" + open("voice/engine.py").read())
user = os.environ["KAGGLE_USERNAME"]
json.dump({"id": f"{user}/slazoo-voice", "title": "slazoo-voice", "code_file": "voice_job.py", "language": "python",
           "kernel_type": "script", "is_private": True, "enable_gpu": True, "enable_internet": True,
           "dataset_sources": [], "competition_sources": [], "kernel_sources": []},
          open("voice/kernel/kernel-metadata.json", "w"))
print(len(jobs), "jobs:", [j["id"] for j in jobs])
open(os.environ.get("GITHUB_OUTPUT", "/dev/null"), "a").write(f"jobs={len(jobs)}\n")
