"""Research: does the narrator's voice (female vs male) go with more views on slazoo.official?
Lists every reel on the account (including ones made before the pipeline), pulls its insights,
downloads the video, estimates the narrator's pitch (median F0 of voiced speech) and writes
stats/voice_research.csv. Female narration typically sits above ~165 Hz, male below."""
import csv, datetime, json, os, subprocess, urllib.error, urllib.parse, urllib.request
import numpy as np
LABELS = json.load(open("stats/voice_labels.json"))  # known voices, not guessed (William, 14 Dec 2026)
G = "https://graph.facebook.com/v21.0"; TOK = os.environ["IG_ACCESS_TOKEN"]; UID = os.environ.get("IG_USER_ID", "17841475692331389")
def get(path, **q):
    q["access_token"] = TOK
    try:
        return json.load(urllib.request.urlopen(f"{G}/{path}?{urllib.parse.urlencode(q)}", timeout=60))
    except urllib.error.HTTPError as e:
        print(path, e.code, e.read().decode()[:400]); raise
media, url = [], None
d = get(f"{UID}/media", fields="id,media_type,media_product_type,media_url,caption,timestamp,permalink", limit=50)
while True:
    media += [m for m in d.get("data", []) if m.get("media_product_type") == "REELS"]
    nxt = d.get("paging", {}).get("next")
    if not nxt: break
    d = json.load(urllib.request.urlopen(nxt, timeout=60))
ours = {p["media_id"]: p for p in json.load(open("queue/posted.json"))}
def pitch(path):
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", path, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True).stdout
    x = np.frombuffer(raw, dtype=np.float32)
    if len(x) < 16000: return None, None
    import librosa
    f0, voiced, _ = librosa.pyin(x[: 16000 * 60], fmin=60, fmax=400, sr=16000, frame_length=1024)
    f = f0[voiced & ~np.isnan(f0)]
    return (float(np.median(f)) if len(f) > 50 else None), round(len(x) / 16000, 1)
now = datetime.datetime.now(datetime.timezone.utc)
rows = []
for m in media:
    ins = {}
    try:
        for it in get(f"{m['id']}/insights", metric="views,reach,likes,comments,shares,saved,total_interactions,ig_reels_avg_watch_time")["data"]:
            ins[it["name"]] = it["values"][0]["value"]
    except Exception as e: print("insights failed", m["id"], e)
    f0 = dur = None
    try:
        urllib.request.urlretrieve(m["media_url"], "/tmp/r.mp4"); f0, dur = pitch("/tmp/r.mp4")
    except Exception as e: print("audio failed", m["id"], e)
    age = (now - datetime.datetime.strptime(m["timestamp"], "%Y-%m-%dT%H:%M:%S%z")).total_seconds() / 3600
    o = ours.get(m["id"], {})
    rows.append({"media_id": m["id"], "posted": m["timestamp"], "hours_live": round(age, 1), "pipeline": bool(o), "reel": o.get("reel", ""),
                 "voice_id": o.get("voice", ""), "median_f0_hz": round(f0, 1) if f0 else "", "voice_gender": LABELS["by_media_id"].get(m["id"]) or LABELS["by_voice_id"].get(o.get("voice", ""), "unknown"),
                 "seconds": dur or "", **{k: ins.get(k, "") for k in ("views", "reach", "likes", "comments", "shares", "saved", "total_interactions", "ig_reels_avg_watch_time")},
                 "caption": (m.get("caption") or "")[:80].replace("\n", " "), "permalink": m.get("permalink", "")})
    print(rows[-1]["posted"][:10], rows[-1]["voice_gender"], rows[-1]["median_f0_hz"], rows[-1]["views"], rows[-1]["caption"][:40])
os.makedirs("stats", exist_ok=True)
with open("stats/voice_research.csv", "w", newline="") as fh:
    w = csv.DictWriter(fh, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
print(len(rows), "reels")
