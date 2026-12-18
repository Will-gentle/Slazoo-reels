"""Read-only weekly viral research (Claude runs the accounts, 18 Dec 2026).
YouTube: most-viewed Shorts of the last N days for niche queries, with each channel's size for an outlier score.
Instagram: recent reels of watch-list accounts via Business Discovery, scored against that account's own median,
plus hashtag top media if Meta allows our app. Writes research/viral_<date>.csv and prints the top hits."""
import csv, datetime, json, os, statistics, sys, urllib.error, urllib.parse, urllib.request
DAYS = int(os.environ.get("DAYS", "30"))
now = datetime.datetime.now(datetime.timezone.utc)
since = (now - datetime.timedelta(days=DAYS)).strftime("%Y-%m-%dT%H:%M:%SZ")
rows = []
def get(url, data=None, tok=None):
    r = urllib.request.Request(url, data=urllib.parse.urlencode(data).encode() if data else None, headers={"Authorization": f"Bearer {tok}"} if tok else {})
    return json.load(urllib.request.urlopen(r, timeout=60))
cfg = json.load(open("research/watchlist.json"))

# ---- YouTube
try:
    t = get("https://oauth2.googleapis.com/token", {"client_id": os.environ["YT_CLIENT_ID"], "client_secret": os.environ["YT_CLIENT_SECRET"],
                                                    "refresh_token": os.environ["YT_REFRESH_TOKEN"], "grant_type": "refresh_token"})["access_token"]
    ids = {}
    for q in cfg["youtube_queries"]:
        p = {"part": "id", "type": "video", "videoDuration": "short", "order": "viewCount", "publishedAfter": since, "maxResults": 15, "q": q, "relevanceLanguage": "en", "regionCode": os.environ.get("REGION", "US")}
        for it in get("https://www.googleapis.com/youtube/v3/search?" + urllib.parse.urlencode(p), tok=t).get("items", []):
            ids.setdefault(it["id"]["videoId"], q)
    vids = []
    L = list(ids)
    for i in range(0, len(L), 50):
        vids += get("https://www.googleapis.com/youtube/v3/videos?" + urllib.parse.urlencode({"part": "snippet,statistics,contentDetails", "id": ",".join(L[i:i+50])}), tok=t)["items"]
    chans = {}
    C = list({v["snippet"]["channelId"] for v in vids})
    for i in range(0, len(C), 50):
        for c in get("https://www.googleapis.com/youtube/v3/channels?" + urllib.parse.urlencode({"part": "statistics", "id": ",".join(C[i:i+50])}), tok=t)["items"]:
            s = c["statistics"]; chans[c["id"]] = (int(s.get("subscriberCount") or 0), int(s.get("viewCount") or 0), int(s.get("videoCount") or 1))
    for v in vids:
        s, sn = v["statistics"], v["snippet"]; views = int(s.get("viewCount") or 0)
        subs, cviews, cvids = chans.get(sn["channelId"], (0, 0, 1))
        avg = cviews / max(1, cvids)
        rows.append({"platform": "youtube", "query": ids[v["id"]], "account": sn["channelTitle"], "followers": subs, "title": sn["title"][:120],
                     "views": views, "likes": s.get("likeCount", ""), "comments": s.get("commentCount", ""), "duration": v["contentDetails"]["duration"],
                     "posted": sn["publishedAt"][:10], "outlier": round(views / avg, 1) if avg else "", "url": f"https://youtube.com/shorts/{v['id']}"})
    print("YouTube:", len(vids), "Shorts")
except Exception as e:
    print("YouTube search failed:", e)

# ---- Instagram
G, TOK, ME = "https://graph.facebook.com/v21.0", os.environ.get("IG_ACCESS_TOKEN"), os.environ.get("IG_USER_ID", "17841475692331389")
def ig(path, **q):
    q["access_token"] = TOK
    try: return get(f"{G}/{path}?{urllib.parse.urlencode(q)}")
    except urllib.error.HTTPError as e: return {"error": json.loads(e.read() or b"{}").get("error", {}).get("message", str(e))}
for user in cfg["instagram_accounts"]:
    r = ig(ME, fields=f"business_discovery.username({user}){{followers_count,media.limit(40){{caption,like_count,comments_count,media_type,media_product_type,permalink,timestamp,view_count}}}}")
    if "error" in r: print("IG", user, "->", r["error"][:140]); continue
    bd = r["business_discovery"]; media = [m for m in bd.get("media", {}).get("data", []) if m.get("media_product_type") == "REELS" or m.get("media_type") == "VIDEO"]
    likes = [m.get("like_count") or 0 for m in media]
    med = statistics.median(likes) if likes else 0
    for m in media:
        if m["timestamp"][:19] < since[:19]: continue
        rows.append({"platform": "instagram", "query": "watchlist", "account": user, "followers": bd.get("followers_count"), "title": (m.get("caption") or "")[:120].replace("\n", " "),
                     "views": m.get("view_count", ""), "likes": m.get("like_count"), "comments": m.get("comments_count"), "duration": "", "posted": m["timestamp"][:10],
                     "outlier": round((m.get("like_count") or 0) / med, 1) if med else "", "url": m["permalink"]})
    print("IG", user, len(media), "reels, median likes", med)
for tag in cfg.get("hashtags", []):
    h = ig("ig_hashtag_search", user_id=ME, q=tag)
    if "error" in h: print("hashtag search not allowed:", h["error"][:160]); break
    hid = h["data"][0]["id"]
    tm = ig(f"{hid}/top_media", user_id=ME, fields="caption,like_count,comments_count,media_type,permalink,timestamp", limit=25)
    if "error" in tm: print("hashtag top media not allowed:", tm["error"][:160]); break
    for m in tm.get("data", []):
        if m.get("media_type") != "VIDEO": continue
        rows.append({"platform": "instagram", "query": "#" + tag, "account": "", "followers": "", "title": (m.get("caption") or "")[:120].replace("\n", " "),
                     "views": "", "likes": m.get("like_count"), "comments": m.get("comments_count"), "duration": "", "posted": m["timestamp"][:10], "outlier": "", "url": m["permalink"]})

out = f"research/viral_{now:%Y-%m-%d}.csv"
cols = ["platform", "query", "account", "followers", "title", "views", "likes", "comments", "duration", "posted", "outlier", "url"]
with open(out, "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=cols); w.writeheader(); w.writerows(rows)
print("wrote", out, len(rows), "rows")
