"""Read-only: snapshot views, likes and comments of every Short we uploaded into stats/youtube.csv.
Needs a YouTube token with the youtube.readonly scope (an upload-only token gets a clear message). Never changes anything."""
import csv, datetime, json, os, re, sys, urllib.error, urllib.parse, urllib.request
def req(url, data=None, tok=None):
    r = urllib.request.Request(url, data=urllib.parse.urlencode(data).encode() if data else None, headers={"Authorization": f"Bearer {tok}"} if tok else {})
    return json.load(urllib.request.urlopen(r, timeout=60))
t = req("https://oauth2.googleapis.com/token", {"client_id": os.environ["YT_CLIENT_ID"], "client_secret": os.environ["YT_CLIENT_SECRET"],
                                                "refresh_token": os.environ["YT_REFRESH_TOKEN"], "grant_type": "refresh_token"})
print("Granted YouTube scopes:", t.get("scope"))
ids = {}
for x in json.load(open("queue/crossposted.json")):
    m = re.search(r"shorts/([\w-]+)", str(x.get("youtube", "")))
    if m: ids[m.group(1)] = x["reel"]
now, rows, L = datetime.datetime.now(datetime.timezone.utc), [], list(ids)
try:
    for i in range(0, len(L), 50):
        q = urllib.parse.urlencode({"part": "snippet,statistics", "id": ",".join(L[i:i + 50])})
        for v in req(f"https://www.googleapis.com/youtube/v3/videos?{q}", tok=t["access_token"])["items"]:
            s = v["statistics"]; pub = datetime.datetime.fromisoformat(v["snippet"]["publishedAt"].replace("Z", "+00:00"))
            rows.append([now.strftime("%Y-%m-%dT%H:%MZ"), ids[v["id"]], v["id"], round((now - pub).total_seconds() / 3600, 1), s.get("viewCount"), s.get("likeCount"), s.get("commentCount"), v["snippet"]["title"]])
except urllib.error.HTTPError as e:
    print("YouTube refused to read stats:", e.code, json.loads(e.read()).get("error", {}).get("message", "")[:300]); sys.exit(1)
p = "stats/youtube.csv"; new = not os.path.exists(p)
with open(p, "a", newline="") as f:
    w = csv.writer(f)
    if new: w.writerow("taken_at,reel,video_id,hours_live,views,likes,comments,title".split(","))
    w.writerows(rows)
for r in sorted(rows, key=lambda r: -int(r[4] or 0)): print("ROW", *r[1:], sep=" | ")
