"""Write the Kaggle kernel for a Blender render job.
jobs file: {"name": "...", "jobs": [{"script": "r011/hero_bath.py", "args": ["out/hero_bath.jpg"]}, ...],
            "encode": [{"pattern": "out/S02_%04d.jpg", "start": 1, "out": "out/S02.mp4"}]}
The kernel downloads Blender and this commit's blender/ files from GitHub, runs each job, encodes plates."""
import json, os, subprocess, sys
spec = json.load(open(sys.argv[1]))
sha = subprocess.check_output(["git", "rev-parse", "HEAD"]).decode().strip()
files = subprocess.check_output(["git", "ls-files", "blender"]).decode().split()
files = [f for f in files if not f.startswith("blender/kernel") and not f.startswith("blender/research")]
src = open("blender/kernel_runner.py").read()
os.makedirs("blender/kernel", exist_ok=True)
open("blender/kernel/run.py", "w").write(
    f"SHA = {sha!r}\nFILES = {json.dumps(files)}\nSPEC = {json.dumps(spec)}\nREPO = 'Will-gentle/Slazoo-reels'\n" + src)
slug = spec.get("kernel", "slazoo-blender")
json.dump({"id": f"{os.environ['KAGGLE_USERNAME']}/{slug}", "title": slug, "code_file": "run.py", "language": "python",
           "kernel_type": "script", "is_private": True, "enable_gpu": True, "machine_shape": spec.get("machine", "NvidiaTeslaT4"),
           "enable_internet": True, "dataset_sources": [], "competition_sources": [], "kernel_sources": []},
          open("blender/kernel/kernel-metadata.json", "w"))
print(slug, len(files), "files at", sha[:8], "jobs:", len(spec["jobs"]))
open(os.environ.get("GITHUB_OUTPUT", "/dev/null"), "a").write(f"slug={slug}\n")
