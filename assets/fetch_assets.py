"""Download the free assets the reels use (NASA = public domain; Kevin MacLeod = CC BY 4.0),
resize them for the renderer, and record where every file came from in remotion/public/assets/SOURCES.md."""
import os, subprocess, urllib.request, json
OUT = "remotion/public/assets"; os.makedirs(OUT, exist_ok=True)
UA = {"User-Agent": "Mozilla/5.0 (slazoo-reels asset fetch)"}
N = "https://eoimages.gsfc.nasa.gov/images/imagerecords/"
S = "https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/"
T = "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/"
SSS = "https://www.solarsystemscope.com/textures/download/"  # CC BY 4.0, based on NASA imagery
WANT = {
  "earth_day.jpg": [SSS + "8k_earth_daymap.jpg", N + "74000/74393/world.topo.200407.3x5400x2700.jpg", N + "73000/73909/world.topo.bathy.200412.3x5400x2700.jpg"],
  "earth_night.jpg": [SSS + "8k_earth_nightmap.jpg", N + "144000/144898/BlackMarble_2016_3km.jpg", N + "79000/79765/dnb_land_ocean_ice.2012.3600x1800.jpg"],
  "earth_clouds.jpg": [SSS + "8k_earth_clouds.jpg", N + "57000/57747/cloud_combined_2048.jpg", N + "57000/57747/cloud_combined_8192.tif"],
  "moon.jpg": [S + "lroc_color_poles_4k.tif", S + "lroc_color_poles_2k.tif", S + "lroc_color_poles_4k.tif", T + "moon_1024.jpg"],
  "earth_normal.jpg": [T + "earth_normal_2048.jpg"],
}
MUSIC = []  # fetched in the first run
log = {}
def get(url, path):
    # hard cap per file so one slow server can't stall the job
    subprocess.run(["curl", "-fsSL", "--retry", "2", "--connect-timeout", "20", "--max-time", "150",
                    "-A", UA["User-Agent"], "-o", path, url.replace(" ", "%20")], check=True)
    print("got", url, os.path.getsize(path), flush=True)
for name, urls in WANT.items():
    for u in urls:
        try:
            tmp = f"/tmp/{os.path.basename(u)}"; get(u, tmp)
            # 4096 px wide max, high-quality JPEG
            subprocess.run(["convert", tmp, "-resize", "4096x4096>", "-quality", "92", f"{OUT}/{name}"], check=True)
            log[name] = u; break
        except Exception as e:
            print("failed", u, e, flush=True)
for t in MUSIC:
    u = f"https://incompetech.com/music/royalty-free/mp3-royaltyfree/{t}.mp3"
    fn = "music_" + t.lower().replace(" ", "_").replace("-", "").replace("__", "_") + ".mp3"
    try: get(u, f"{OUT}/{fn}"); log[fn] = u
    except Exception as e: print("failed", u, e)
with open(f"{OUT}/SOURCES.md", "w") as f:
    old = open(f"{OUT}/SOURCES.md").read().split("\n\n", 2)[-1] if os.path.exists(f"{OUT}/SOURCES.md") else ""
    f.write("# Asset sources\n\nNASA imagery: public domain (NASA Earth Observatory / Scientific Visualization Studio). "
            "Music: Kevin MacLeod (incompetech.com), Creative Commons Attribution 4.0; credit in the caption of any reel that uses it. "
            "three.js textures: from the three.js repository (MIT). Solar System Scope textures: CC BY 4.0 (solarsystemscope.com), credit in the caption.\n\n")
    f.write(old)
    for k, v in log.items(): f.write(f"- {k}: {v}\n")
print(json.dumps(log, indent=2))
