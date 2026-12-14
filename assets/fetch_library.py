"""Fetch the CC0 asset library (assets/library.json) into remotion/public/assets.

HDRIs   -> assets/<name>.hdr (true 2k HDR from Poly Haven, for real image-based lighting)
models  -> assets/models/<name>/<name>.gltf (+ .bin + textures, Poly Haven 1k glTF)
materials -> assets/<name>_diff.jpg / _nor.jpg / _rough.jpg (/_metal.jpg) (ambientCG 2K)
urls    -> assets/models/<name>/<file> (NASA / Smithsonian CC0 GLBs)
Already-downloaded items are skipped. Every source is appended to SOURCES.md."""
import json, os, subprocess, urllib.request as U, zipfile, io, shutil
OUT = "remotion/public/assets"; M = f"{OUT}/models"
os.makedirs(M, exist_ok=True)
UA = "Mozilla/5.0 (slazoo-reels asset fetch)"
L = json.load(open("assets/library.json")); log = {}; missing = []
def J(u): return json.load(U.urlopen(U.Request(u, headers={"User-Agent": UA}), timeout=60))
def get(url, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    subprocess.run(["curl", "-fsSL", "--retry", "2", "--connect-timeout", "20", "--max-time", "240", "-A", UA, "-o", path, url.replace(" ", "%20")], check=True)
    print("got", path, os.path.getsize(path), flush=True)
def pick(ids, pool, kw=None):
    return next((i for i in ids if i in pool), None) or (next((i for i in sorted(pool) if kw and kw in i.lower()), None))

try: ph_h = J("https://api.polyhaven.com/assets?t=hdris")
except Exception as e: print("hdri list failed", e); ph_h = {}
try: ph_m = J("https://api.polyhaven.com/assets?t=models")
except Exception as e: print("model list failed", e); ph_m = {}

# searchable index of everything Poly Haven offers, so reels can pick real assets by name/tag
try:
    idx = {"models": {k: {"name": v.get("name"), "tags": v.get("tags", []), "categories": v.get("categories", [])} for k, v in ph_m.items()},
           "hdris": {k: {"name": v.get("name"), "tags": v.get("tags", []), "categories": v.get("categories", [])} for k, v in ph_h.items()}}
    try:
        ph_t = J("https://api.polyhaven.com/assets?t=textures")
        idx["textures"] = {k: {"name": v.get("name"), "tags": v.get("tags", []), "categories": v.get("categories", [])} for k, v in ph_t.items()}
    except Exception as e: print("texture list failed", e)
    json.dump(idx, open("assets/polyhaven_index.json", "w"), indent=0)
except Exception as e: print("index failed", e)

for h in L.get("hdris", []):
    dst = f"{OUT}/{h['name']}.hdr"
    if os.path.exists(dst): continue
    pid = pick(h["polyhaven"], ph_h)
    if not pid: missing.append(h["name"]); continue
    try:
        src = J(f"https://api.polyhaven.com/files/{pid}")["hdri"]["2k"]["hdr"]["url"]
        get(src, dst); log[os.path.basename(dst)] = f"{src} (Poly Haven, CC0)"
    except Exception as e: print("failed", pid, e); missing.append(h["name"])

for m in L.get("models", []):
    d = f"{M}/{m['name']}"
    if os.path.exists(f"{d}/{m['name']}.gltf"): continue
    pid = pick(m["polyhaven"], ph_m, m.get("kw"))
    if not pid: missing.append(m["name"]); continue
    try:
        g = J(f"https://api.polyhaven.com/files/{pid}")["gltf"]["1k"]["gltf"]
        get(g["url"], f"{d}/{m['name']}.gltf")
        for rel, info in g.get("include", {}).items(): get(info["url"], f"{d}/{rel}")
        json.dump({"polyhaven_id": pid, "license": "CC0"}, open(f"{d}/source.json", "w"))
        log[f"models/{m['name']}"] = f"https://polyhaven.com/a/{pid} (Poly Haven, CC0)"
    except Exception as e: print("failed", pid, e); shutil.rmtree(d, ignore_errors=True); missing.append(m["name"])

MAPS = {"diff": ["_Color."], "nor": ["_NormalGL."], "rough": ["_Roughness."], "metal": ["_Metalness."], "ao": ["_AmbientOcclusion."], "disp": ["_Displacement."]}
for m in L.get("materials", []):
    if os.path.exists(f"{OUT}/{m['name']}_diff.jpg"): continue
    got = False
    for aid in m["ambientcg"] + ([None] if m.get("kw") else []):
        try:
            if aid is None:
                res = J(f"https://ambientcg.com/api/v2/full_json?type=Material&q={m['kw']}&limit=1&sort=Popular")["foundAssets"]
                if not res: break
                aid = res[0]["assetId"]
            url = f"https://ambientcg.com/get?file={aid}_2K-JPG.zip"
            tmp = f"/tmp/{aid}.zip"; get(url, tmp)
            z = zipfile.ZipFile(tmp)
            for key, pats in MAPS.items():
                for n in z.namelist():
                    if any(p in n for p in pats) and n.lower().endswith((".jpg", ".png")):
                        out = f"{OUT}/{m['name']}_{key}.jpg"
                        if n.lower().endswith(".png"):
                            open("/tmp/_m.png", "wb").write(z.read(n)); subprocess.run(["convert", "/tmp/_m.png", "-quality", "92", out], check=True)
                        else: open(out, "wb").write(z.read(n))
                        break
            if os.path.exists(f"{OUT}/{m['name']}_diff.jpg"):
                log[f"{m['name']}_*.jpg"] = f"https://ambientcg.com/view?id={aid} (ambientCG, CC0)"; got = True; break
        except Exception as e: print("failed", aid, e)
    if not got: missing.append(m["name"])

for u in L.get("urls", []):
    d = f"{M}/{u['name']}"; fn = os.path.basename(U.unquote(u["url"]).split("?")[0])
    if os.path.exists(f"{d}/{fn}"): continue
    if not any(k in u.get("license", "") for k in ("CC0", "public domain", "NASA")): print("skipped (licence)", u["name"]); continue
    try: get(u["url"], f"{d}/{fn}"); log[f"models/{u['name']}/{fn}"] = f"{u.get('page', u['url'])} ({u['license']})"
    except Exception as e: print("failed", u["name"], e); missing.append(u["name"])

with open(f"{OUT}/SOURCES.md", "a") as f:
    for k, v in log.items(): f.write(f"- {k}: {v}\n")
# inventory the renderer and the scheduled run can read
inv = {"hdris": sorted(x[:-4] for x in os.listdir(OUT) if x.endswith(".hdr")),
       "models": {n: sorted(os.listdir(f"{M}/{n}")) for n in sorted(os.listdir(M))},
       "materials": sorted({x.rsplit("_", 1)[0] for x in os.listdir(OUT) if x.endswith("_diff.jpg")})}
json.dump(inv, open("assets/inventory.json", "w"), indent=1)
print("fetched", json.dumps(log, indent=1)); print("missing", missing)
