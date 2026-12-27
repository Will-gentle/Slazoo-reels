"""Turn finished shot zips from a computer's 'finished' folder into the repo's plates (or stills).
python blender/farm/collect.py <zip> [<zip> ...]      run from the repo root, then commit reels/<id>/plates and push"""
import json, os, re, subprocess, sys, tempfile, zipfile
Q = {(r["reel"], r["dest"] if r.get("kind") == "stills" else "plates"): r for r in json.load(open("blender/farm/queue.json"))["reels"]}
bad = 0
for z in sys.argv[1:]:
    reel, dest, shot = os.path.basename(z)[:-4].split("__")[:3]   # a redo adds __r<rev>
    q = Q[reel, dest]["shots"][shot]; out = f"reels/{reel}/{dest}"; os.makedirs(out, exist_ok=True)
    rev = q.get("rev"); got = os.path.basename(z)[:-4].split("__")[3:]
    if got != ([f"r{rev}"] if rev else []): print("OLD VERSION, skipped", z); continue
    want = [f"{shot}_{f:04d}.jpg" for f in (q["stills"] if "stills" in q else range(q["frames"][0], q["frames"][1] + 1))]
    zf = zipfile.ZipFile(z); have = set(zf.namelist())
    if zf.testzip() or not set(want) <= have: print("INCOMPLETE", z, sorted(set(want) - have)[:5]); bad = 1; continue
    if "stills" in q:
        for n in want: open(f"{out}/{n}", "wb").write(zf.read(n))
        print("ok", shot, len(want), "stills"); continue
    with tempfile.TemporaryDirectory() as d:
        for n in want: open(f"{d}/{n}", "wb").write(zf.read(n))
        # same settings as the Kaggle kernel, so plates from anywhere match
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-start_number", str(q["frames"][0]), "-i", f"{d}/{shot}_%04d.jpg",
                        "-c:v", "libx264", "-preset", "slow", "-crf", "12", "-pix_fmt", "yuv420p", "-movflags", "+faststart", f"{out}/{shot}.mp4"], check=True)
    n = int(subprocess.check_output(["ffprobe", "-v", "error", "-count_packets", "-select_streams", "v", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", f"{out}/{shot}.mp4"]).decode().strip().strip(","))
    print("ok" if n == len(want) else "WRONG LENGTH", shot, n, "frames"); bad |= n != len(want)
sys.exit(bad)
