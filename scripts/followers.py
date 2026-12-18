"""Read-only: follower/subscriber counts and channel totals for both accounts -> stats/followers.csv.
The goal William set on 18 Dec 2026: 1,000,000 total views and 1,000 followers on each account by 18 Jan 2027."""
import csv, datetime, json, os, urllib.parse, urllib.request
now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
row = {"taken_at": now}
def get(url, data=None, tok=None):
    r = urllib.request.Request(url, data=urllib.parse.urlencode(data).encode() if data else None, headers={"Authorization": f"Bearer {tok}"} if tok else {})
    return json.load(urllib.request.urlopen(r, timeout=60))
try:
    ig = get("https://graph.facebook.com/v21.0/" + os.environ.get("IG_USER_ID", "17841475692331389") + "?" +
             urllib.parse.urlencode({"fields": "followers_count,media_count", "access_token": os.environ["IG_ACCESS_TOKEN"]}))
    row.update(ig_followers=ig.get("followers_count"), ig_posts=ig.get("media_count"))
except Exception as e: print("Instagram followers unavailable:", e)
try:
    t = get("https://oauth2.googleapis.com/token", {"client_id": os.environ["YT_CLIENT_ID"], "client_secret": os.environ["YT_CLIENT_SECRET"],
                                                    "refresh_token": os.environ["YT_REFRESH_TOKEN"], "grant_type": "refresh_token"})
    ch = get("https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true", tok=t["access_token"])["items"][0]["statistics"]
    row.update(yt_subscribers=ch.get("subscriberCount"), yt_total_views=ch.get("viewCount"), yt_videos=ch.get("videoCount"))
except Exception as e: print("YouTube channel stats unavailable:", e)
# Instagram total views: sum of the latest snapshot per reel
try:
    last = {}
    for r in csv.DictReader(open("stats/snapshots.csv")): last[r["reel"]] = r
    row["ig_total_views"] = sum(int(r.get("views") or 0) for r in last.values())
except Exception as e: print("no Instagram snapshot yet:", e)
cols = ["taken_at", "ig_followers", "ig_total_views", "ig_posts", "yt_subscribers", "yt_total_views", "yt_videos"]
new = not os.path.exists("stats/followers.csv")
with open("stats/followers.csv", "a", newline="") as f:
    w = csv.DictWriter(f, fieldnames=cols)
    if new: w.writeheader()
    w.writerow({c: row.get(c, "") for c in cols})
print(row)
