"""Hourly, read-only: views of each reel on both platforms, so we can see how fast each one takes off and at what hours
people watch (neither platform reports views by hour). Appends to stats/hourly.csv only when a number has changed."""
import csv, datetime, json, os, re, urllib.parse, urllib.request
now = datetime.datetime.now(datetime.timezone.utc); stamp = now.strftime("%Y-%m-%dT%H:%MZ"); P = "stats/hourly.csv"
def J(url, data=None, tok=None): return json.load(urllib.request.urlopen(urllib.request.Request(url, data=urllib.parse.urlencode(data).encode() if data else None, headers={"Authorization": f"Bearer {tok}"} if tok else {}), timeout=60))
last = {}
if os.path.exists(P):
    for r in csv.DictReader(open(P)): last[(r["platform"], r["id"])] = (r["views"], r["likes"])
rows = []
def add(pl, i, reel, pub, views, likes):
    if last.get((pl, i)) != (str(views), str(likes)): rows.append([stamp, pl, i, reel, round((now - pub).total_seconds() / 3600, 2), views, likes])
try:
    G, T, U = "https://graph.facebook.com/v23.0", os.environ["IG_ACCESS_TOKEN"], "17841475692331389"
    reel = {p["media_id"]: p["reel"] for p in json.load(open("queue/posted.json"))}
    for m in J(f"{G}/{U}/media?" + urllib.parse.urlencode({"fields": "id,media_product_type,timestamp,like_count", "limit": 100, "access_token": T}))["data"]:
        if m["media_product_type"] != "REELS": continue
        v = J(f"{G}/{m['id']}/insights?" + urllib.parse.urlencode({"metric": "views", "access_token": T}))["data"][0]["values"][0]["value"]
        add("instagram", m["id"], reel.get(m["id"], "ig-" + m["id"]), datetime.datetime.strptime(m["timestamp"], "%Y-%m-%dT%H:%M:%S%z"), v, m.get("like_count", ""))
except Exception as e: print("::warning::Instagram hourly failed:", type(e).__name__, getattr(e, "code", ""))
try:
    t = J("https://oauth2.googleapis.com/token", {"client_id": os.environ["YT_CLIENT_ID"], "client_secret": os.environ["YT_CLIENT_SECRET"], "refresh_token": os.environ["YT_REFRESH_TOKEN"], "grant_type": "refresh_token"})["access_token"]
    ids = {m.group(1): x["reel"] for x in json.load(open("queue/crossposted.json")) if (m := re.search(r"shorts/([\w-]+)", str(x.get("youtube", ""))))}; L = list(ids)
    for i in range(0, len(L), 50):
        for v in J("https://www.googleapis.com/youtube/v3/videos?" + urllib.parse.urlencode({"part": "snippet,statistics", "id": ",".join(L[i:i + 50])}), tok=t)["items"]:
            add("youtube", v["id"], ids[v["id"]], datetime.datetime.fromisoformat(v["snippet"]["publishedAt"].replace("Z", "+00:00")), v["statistics"].get("viewCount"), v["statistics"].get("likeCount"))
except Exception as e: print("::warning::YouTube hourly failed:", type(e).__name__, getattr(e, "code", ""))
new = not os.path.exists(P)
with open(P, "a", newline="") as f:
    w = csv.writer(f)
    if new: w.writerow("taken_at,platform,id,reel,hours_live,views,likes".split(","))
    w.writerows(rows)
print(len(rows), "changed")
