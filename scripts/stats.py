"""Pull insights for every posted reel and append a dated snapshot to stats/snapshots.csv."""
import csv, json, os, datetime, urllib.parse, urllib.request

G = "https://graph.facebook.com/v21.0"
TOKEN = os.environ["IG_ACCESS_TOKEN"]
METRICS = ["views", "reach", "likes", "comments", "shares", "saved", "total_interactions", "ig_reels_avg_watch_time"]

def get(path, **p):
    p["access_token"] = TOKEN
    try:
        return json.load(urllib.request.urlopen(f"{G}/{path}?{urllib.parse.urlencode(p)}", timeout=60))
    except urllib.error.HTTPError as e:
        return {"error": e.read().decode()[:300]}

posted = json.load(open("queue/posted.json")) if os.path.exists("queue/posted.json") else []
os.makedirs("stats", exist_ok=True)
path = "stats/snapshots.csv"
new = not os.path.exists(path)
now = datetime.datetime.utcnow().isoformat(timespec="minutes") + "Z"
with open(path, "a", newline="") as f:
    w = csv.writer(f)
    if new: w.writerow(["taken_at", "reel", "media_id", "hours_live", *METRICS, "method", "voice", "topic", "kind", "hook", "style"])
    for p in posted:
        r = get(f"{p['media_id']}/insights", metric=",".join(METRICS))
        vals = {m["name"]: m["values"][0]["value"] for m in r.get("data", [])}
        if "error" in r: print(p["reel"], r["error"])
        hrs = (datetime.datetime.utcnow() - datetime.datetime.fromisoformat(p["posted_at"].rstrip("Z"))).total_seconds() / 3600
        w.writerow([now, p["reel"], p["media_id"], round(hrs, 1), *[vals.get(m, "") for m in METRICS], p.get("method", ""), p.get("voice", ""), p.get("topic", ""), p.get("kind", "main"), p.get("hook", "A"), p.get("style", "")])
print(f"Snapshot of {len(posted)} reels written")
