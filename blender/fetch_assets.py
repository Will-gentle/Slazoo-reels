"""Fetch the assets for a Blender reel into blender/assets/ (run on GitHub Actions; sources logged in SOURCES.md)."""
import json, os, sys, urllib.request as U
UA = "slazoo-reels/1.0 (github.com/Will-gentle/Slazoo-reels)"
OUT = "blender/assets"; os.makedirs(OUT, exist_ok=True)
def J(u): return json.load(U.urlopen(U.Request(u, headers={"User-Agent": UA}), timeout=60))
def get(url, path):
    if os.path.exists(path): return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with U.urlopen(U.Request(url, headers={"User-Agent": UA}), timeout=300) as r, open(path, "wb") as f: f.write(r.read())
    print("got", path, os.path.getsize(path) // 1024, "KB")
log = []
spec = json.load(open(sys.argv[1]))
for kind in spec.get("list", []):  # print the catalogue (names and tags) in the run log
    for k, v in J(f"https://api.polyhaven.com/assets?type={kind}").items(): print("CAT", kind, k, ",".join(v.get("categories", []))[:90])
for h in spec.get("hdris", []):
    f = J(f"https://api.polyhaven.com/files/{h}")["hdri"]["2k"]["hdr"]["url"]
    get(f, f"{OUT}/hdri/{h}.hdr"); log.append(f"hdri/{h}.hdr: https://polyhaven.com/a/{h} (Poly Haven, CC0)")
def files(slug):
    try: return J(f"https://api.polyhaven.com/files/{slug}")
    except Exception as e: print("skip", slug, e); return None
for t in spec.get("textures", []):
    f = files(t)
    if not f: continue
    for kind, key in (("diff", "Diffuse"), ("nor", "nor_gl"), ("rough", "Rough"), ("disp", "Displacement"), ("ao", "AO")):
        if key in f and "2k" in f[key]:
            e = f[key]["2k"].get("jpg") or f[key]["2k"].get("png")
            get(e["url"], f"{OUT}/tex/{t}_{kind}.{e['url'].rsplit('.', 1)[1]}")
    log.append(f"tex/{t}_*: https://polyhaven.com/a/{t} (Poly Haven, CC0)")
for m in spec.get("models", []):
    f = files(m)
    if not f or "gltf" not in f: continue
    g = f["gltf"]["2k"]["gltf"]
    get(g["url"], f"{OUT}/models/{m}/{m}.gltf")
    for rel, inc in g.get("include", {}).items(): get(inc["url"], f"{OUT}/models/{m}/{rel}")
    log.append(f"models/{m}: https://polyhaven.com/a/{m} (Poly Haven, CC0)")
for u in spec.get("urls", []):
    try: get(u["url"], f"{OUT}/{u['name']}")
    except Exception as e: print("FAILED", u["name"], e); continue
    if u.get("max_w"):  # big science maps: shrink and store as JPEG
        from PIL import Image; Image.MAX_IMAGE_PIXELS = None
        src = f"{OUT}/{u['name']}"
        try: im = Image.open(src).convert("RGB"); print("size", im.size)
        except Exception as e: print("FAILED", u["name"], e); os.remove(src); continue
        if im.width > u["max_w"]: im = im.resize((u["max_w"], round(im.height * u["max_w"] / im.width)), Image.LANCZOS)
        im.save(u.get("out") and f"{OUT}/{u['out']}" or src, quality=93)
        if u.get("out"): os.remove(src)
    log.append(f"{u['name']}: {u['url']} ({u['license']})")
old = open(f"{OUT}/SOURCES.md").read() if os.path.exists(f"{OUT}/SOURCES.md") else "# Blender asset sources\n"
open(f"{OUT}/SOURCES.md", "w").write(old + "".join(f"- {l}\n" for l in log if l not in old))
