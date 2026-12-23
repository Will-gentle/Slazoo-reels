"""Download the free assets the reels use (NASA = public domain; Kevin MacLeod = CC BY 4.0),
resize them for the renderer, and record where every file came from in remotion/public/assets/SOURCES.md."""
import os, subprocess, urllib.request, json
OUT = "remotion/public/assets"; os.makedirs(OUT, exist_ok=True)
UA = {"User-Agent": "Mozilla/5.0 (slazoo-reels asset fetch)"}
N = "https://eoimages.gsfc.nasa.gov/images/imagerecords/"
S = "https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/"
T = "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/"
SSS = "https://www.solarsystemscope.com/textures/download/"  # CC BY 4.0, based on NASA imagery
WANT = {} if os.environ.get("MUSIC_ONLY") else {
  "earth_day.jpg": [SSS + "8k_earth_daymap.jpg", N + "74000/74393/world.topo.200407.3x5400x2700.jpg", N + "73000/73909/world.topo.bathy.200412.3x5400x2700.jpg"],
  "earth_night.jpg": [SSS + "8k_earth_nightmap.jpg", N + "144000/144898/BlackMarble_2016_3km.jpg", N + "79000/79765/dnb_land_ocean_ice.2012.3600x1800.jpg"],
  "earth_clouds.jpg": [SSS + "8k_earth_clouds.jpg", N + "57000/57747/cloud_combined_2048.jpg", N + "57000/57747/cloud_combined_8192.tif"],
  "moon.jpg": [S + "lroc_color_poles_4k.tif", S + "lroc_color_poles_2k.tif", S + "lroc_color_poles_4k.tif", T + "moon_1024.jpg"],
  "earth_normal.jpg": [T + "earth_normal_2048.jpg"],
}
# Saturn for reel 011 (Solar System Scope, CC BY 4.0, based on NASA/Cassini imagery); fetched even with MUSIC_ONLY
for _n, _u in {"saturn.jpg": [SSS + "8k_saturn.jpg", SSS + "2k_saturn.jpg"], "saturn_ring.png": [SSS + "8k_saturn_ring_alpha.png", SSS + "2k_saturn_ring_alpha.png"]}.items():
    if not os.path.exists(f"{OUT}/{_n}"): WANT[_n] = _u
MUSIC = ["Ice Flow", "Interloper", "Cipher", "Volatile Reaction", "Deliberate Thought", "Clash Defiant", "Crossing the Chasm",
         "Static Motion", "Investigations", "Mining by Moonlight", "Unanswered Questions", "Truth of the Legend", "Darkest Child"]
MUSIC = [m for m in MUSIC if not os.path.exists(f"{OUT}/music_" + m.lower().replace(" ", "_").replace("-", "").replace("__", "_") + ".mp3")]
# Poly Haven (CC0) textures and HDRIs: (local prefix, wanted ids in order, search keyword if none of them exist)
PH = [
  ("snow", ["snow_02", "snow_field_aerial", "snow_03"], "snow"),
  ("tundra", ["aerial_grass_rock", "rocky_terrain_02", "forrest_ground_01"], "grass"),
  ("sandstone", ["sandstone_blocks_08", "sandstone_cracks", "red_sandstone_wall"], "sandstone"),
  ("desert", ["coast_sand_01", "aerial_beach_01", "sand_01"], "sand"),
  ("stone", ["rock_boulder_dry", "rock_06", "aerial_rocks_02"], "rock"),
  ("concrete", ["concrete_floor_worn_001", "concrete_floor_02", "concrete_wall_008"], "concrete"),
  ("metal", ["metal_plate", "blue_metal_plate", "metal_plate_02"], "metal"),
  ("rustmetal", ["rusty_metal_02", "rusty_metal", "rust_coarse_01"], "rust"),
  ("paper", ["cardboard", "corrugated_cardboard"], "cardboard"),
  ("brick", ["red_brick_03", "brick_wall_001", "castle_brick_07"], "brick"),
  ("plaster", ["painted_plaster_wall", "beige_wall_001", "white_plaster_02"], "plaster"),
  ("wood", ["wood_table_001", "dark_wood", "wood_floor_deck"], "wood"),
  ("fabric", ["denim_fabric", "fabric_pattern_07", "fabric_leather_02"], "fabric"),
]
PH_HDRI = [("hdri_overcast", ["kloofendal_overcast_puresky", "overcast_soil_puresky", "kloofendal_48d_partly_cloudy_puresky"]),
           ("hdri_studio", ["studio_small_09", "studio_small_08", "photo_studio_01"]),
           ("hdri_desert", ["goegap", "kiara_1_dawn", "syferfontein_18d_clear_puresky"]),
           ("hdri_industrial", ["industrial_sunset_puresky", "abandoned_factory_canteen_01", "warehouse"])]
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
if os.environ.get("PH", "1") == "1":
    import urllib.request as U
    def J(u): return json.load(U.urlopen(U.Request(u, headers=UA), timeout=60))
    try:
        tex = J("https://api.polyhaven.com/assets?t=textures"); hdr = J("https://api.polyhaven.com/assets?t=hdris")
    except Exception as e:
        print("polyhaven list failed", e); tex = hdr = {}
    for name, ids, kw in PH:
        if os.path.exists(f"{OUT}/{name}_diff.jpg"): continue
        pick = next((i for i in ids if i in tex), None) or next((i for i in sorted(tex) if kw in i), None)
        if not pick: print("no texture for", name); continue
        try:
            f = J(f"https://api.polyhaven.com/files/{pick}")
            for m, key in (("diff", "Diffuse"), ("nor", "nor_gl"), ("rough", "Rough")):
                src = f.get(key, {}).get("2k", {}).get("jpg", {}).get("url")
                if src: get(src, f"{OUT}/{name}_{m}.jpg"); log[f"{name}_{m}.jpg"] = src + " (Poly Haven, CC0)"
        except Exception as e: print("failed", pick, e)
    for name, ids in PH_HDRI:
        if os.path.exists(f"{OUT}/{name}.jpg"): continue
        pick = next((i for i in ids if i in hdr), None)
        if not pick: print("no hdri for", name); continue
        try:
            f = J(f"https://api.polyhaven.com/files/{pick}")
            src = f.get("tonemapped", {}).get("url") or f["hdri"]["2k"]["hdr"]["url"]
            tmp = f"/tmp/{name}" + os.path.splitext(src)[1]; get(src, tmp)
            subprocess.run(["convert", tmp, "-resize", "2048x1024", "-quality", "92", f"{OUT}/{name}.jpg"], check=True)
            log[f"{name}.jpg"] = src + " (Poly Haven, CC0)"
        except Exception as e: print("failed", pick, e)
with open(f"{OUT}/SOURCES.md", "a") as f:
    for k, v in log.items(): f.write(f"- {k}: {v}\n")
print(json.dumps(log, indent=2))
