# --- runs on Kaggle (SHA, FILES, SPEC, REPO are injected above) ---
import json, os, re, subprocess, time, urllib.request
W = "/kaggle/working"; os.chdir(W)
def sh(c, check=True): print("+", c, flush=True); return subprocess.run(c, shell=True, check=check)
t0 = time.time()
# Blender: newest official Linux build (same family as the bench)
idx = urllib.request.urlopen("https://download.blender.org/release/").read().decode()
vers = sorted({tuple(map(int, v.split("."))) for v in re.findall(r"Blender(\d+\.\d+)/", idx)}, reverse=True)
want = SPEC.get("blender", "5.3")
for v in vers:
    if f"{v[0]}.{v[1]}" != want: continue
    page = urllib.request.urlopen(f"https://download.blender.org/release/Blender{v[0]}.{v[1]}/").read().decode()
    fs = sorted(set(re.findall(r"blender-[\d.]+-linux-x64\.tar\.xz", page)), key=lambda f: tuple(map(int, re.findall(r"\d+", f)[:3])))
    url = f"https://download.blender.org/release/Blender{v[0]}.{v[1]}/{fs[-1]}"; break
sh(f"wget -q {url} -O /tmp/b.tar.xz && tar -xf /tmp/b.tar.xz -C /tmp && rm /tmp/b.tar.xz")
B = [os.path.join("/tmp", d, "blender") for d in os.listdir("/tmp") if d.startswith("blender-") and os.path.isdir(os.path.join("/tmp", d))][0]
sh("apt-get -qq install -y libxi6 libxxf86vm1 libxfixes3 libxrender1 libxkbcommon0 libsm6 libgl1 >/dev/null 2>&1", check=False)
# this commit's blender/ folder
for f in FILES:
    p = os.path.join("/tmp/src", f); os.makedirs(os.path.dirname(p), exist_ok=True)
    urllib.request.urlretrieve(f"https://raw.githubusercontent.com/{REPO}/{SHA}/{f}", p)
print("setup", round(time.time() - t0), "s", flush=True)
os.makedirs(f"{W}/out", exist_ok=True)
log = {"setup_s": round(time.time() - t0), "jobs": []}
for j in SPEC["jobs"]:
    t = time.time()
    args = [a if not a.startswith("out/") else f"{W}/{a}" for a in j.get("args", [])]
    p = subprocess.run([B, "-b", "--python-exit-code", "1", "-P", f"/tmp/src/blender/{j['script']}", "--", *args],
                       capture_output=True, text=True, env={**os.environ, "SLAZOO_ASSETS": "/tmp/src/blender/assets"})
    tail = (p.stdout + p.stderr)[-1500:]
    ok = p.returncode == 0
    log["jobs"].append({"script": j["script"], "args": j.get("args", []), "ok": ok, "seconds": round(time.time() - t), "tail": "" if ok else tail})
    print(j["script"], j.get("args"), "ok" if ok else "FAILED", round(time.time() - t), "s", flush=True)
    if not ok: print(tail, flush=True)
    json.dump(log, open(f"{W}/out/log.json", "w"), indent=1)
for e in SPEC.get("encode", []):
    sh(f"ffmpeg -v error -y -framerate 30 -start_number {e.get('start', 1)} -i {W}/{e['pattern']} -c:v libx264 -preset slow -crf 12 -pix_fmt yuv420p -movflags +faststart {W}/{e['out']}", check=False)
    if e.get("drop_frames", True): sh(f"rm -f {W}/{e['pattern'].replace('%04d', '*')}", check=False)
log["total_s"] = round(time.time() - t0)
json.dump(log, open(f"{W}/out/log.json", "w"), indent=1)
