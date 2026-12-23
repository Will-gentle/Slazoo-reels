"""Kaggle GPU job: install Blender (official Linux build), render the benchmark scene with Cycles (GPU) and Eevee,
write timings.json and the stills to /kaggle/working."""
import json, os, re, subprocess, time, urllib.request
W = "/kaggle/working"; os.chdir(W)
def sh(c, check=True): print("+", c, flush=True); return subprocess.run(c, shell=True, check=check, capture_output=False)
# newest 4.x LTS-ish release from the official index
idx = urllib.request.urlopen("https://download.blender.org/release/").read().decode()
vers = sorted({tuple(map(int, v.split("."))) for v in re.findall(r"Blender(\d+\.\d+)/", idx)}, reverse=True)
url = None
for v in vers:
    page = urllib.request.urlopen(f"https://download.blender.org/release/Blender{v[0]}.{v[1]}/").read().decode()
    files = sorted(set(re.findall(r"blender-[\d.]+-linux-x64\.tar\.xz", page)), key=lambda f: tuple(map(int, re.findall(r"\d+", f)[:3])))
    if files: url = f"https://download.blender.org/release/Blender{v[0]}.{v[1]}/{files[-1]}"; break
print("Blender:", url, flush=True)
t0 = time.time()
sh(f"wget -q {url} -O b.tar.xz && tar -xf b.tar.xz && rm b.tar.xz")
B = [os.path.join(W, d, "blender") for d in os.listdir(W) if d.startswith("blender-")][0]
sh("apt-get -qq update >/dev/null 2>&1; apt-get -qq install -y libxi6 libxxf86vm1 libxfixes3 libxrender1 libxkbcommon0 libsm6 libgl1 libegl1 >/dev/null 2>&1", check=False)
setup = time.time() - t0
sh("nvidia-smi --query-gpu=name,memory.total --format=csv", check=False)
hdri = os.path.join(W, "studio.hdr")
urllib.request.urlretrieve("https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/studio_small_09_2k.hdr", hdri)
results = {"blender": url, "setup_seconds": round(setup)}
sh("ls /usr/share/glvnd/egl_vendor.d/ /etc/vulkan/icd.d/ /usr/share/vulkan/icd.d/ 2>&1; ldconfig -p | grep -iE 'libEGL_nvidia|libGLX_nvidia|vulkan' | head", check=False)
nv_egl = {"__EGL_VENDOR_LIBRARY_FILENAMES": "/usr/share/glvnd/egl_vendor.d/10_nvidia.json"}
runs = [("CYCLES", 32, [], {}), ("CYCLES", 128, [], {}), ("EEVEE", 64, [], nv_egl), ("EEVEE", 64, ["--gpu-backend", "vulkan"], {})]
for eng, s, extra, env in runs:
    tag = f"{eng.lower()}_{s}" + ("_vulkan" if extra else "")
    out = f"{W}/bench_{tag}.png"
    p = subprocess.run([B, "-b", *extra, "-P", "bench_scene.py", "--", eng, str(s), out, hdri],
                       capture_output=True, text=True, timeout=1500, env={**os.environ, **env})
    log = p.stdout + p.stderr
    m = re.findall(r"RENDER_SECONDS \S+ \d+ ([\d.]+)", log)
    dev = re.findall(r"DEVICES .*", log)
    results[tag] = {"seconds": float(m[-1]) if m else None, "ok": os.path.exists(out), "devices": dev[:1], "gpu": re.findall(r"GPU_RENDERER .*", log)[:1], "tail": log[-900:] if not m else ""}
    print(tag, results[tag], flush=True)
json.dump(results, open(f"{W}/timings.json", "w"), indent=2)
sh(f"rm -rf {os.path.dirname(B)}", check=False)
