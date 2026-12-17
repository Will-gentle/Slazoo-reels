"""Deep analytics, read-only: everything Instagram and YouTube will give us about each reel and the account.
Writes stats/deep/raw.json (latest full pull) and appends daily history where the platforms only give "now".
Metrics a platform refuses are listed under "refused" instead of failing the run."""
import datetime, json, os, sys, time, urllib.error, urllib.parse, urllib.request
NOW = datetime.datetime.now(datetime.timezone.utc); STAMP = NOW.strftime("%Y-%m-%dT%H:%MZ")
def fetch(url, data=None, tok=None):
    r = urllib.request.Request(url, data=urllib.parse.urlencode(data).encode() if data else None, headers={"Authorization": f"Bearer {tok}"} if tok else {})
    try: return json.load(urllib.request.urlopen(r, timeout=60))
    except urllib.error.HTTPError as e:
        try: m = json.loads(e.read()).get("error", {}); m = m.get("message", str(m)) if isinstance(m, dict) else str(m)
        except Exception: m = str(e)
        return {"_error": f"{e.code} {m[:220]}"}
    except Exception as e: return {"_error": str(e)[:200]}
out = {"taken_at": STAMP, "instagram": {"refused": {}}, "youtube": {"refused": {}}}

# ---------- Instagram ----------
def instagram():
    I, G = out["instagram"], "https://graph.facebook.com/v23.0"; T, U = os.environ["IG_ACCESS_TOKEN"], os.environ.get("IG_USER_ID", "17841475692331389")
    g = lambda p, **q: fetch(f"{G}/{p}?" + urllib.parse.urlencode({**q, "access_token": T}))
    I["account"] = g(U, fields="username,followers_count,follows_count,media_count")
    media, d = [], g(U + "/media", fields="id,media_product_type,caption,timestamp,permalink,like_count,comments_count", limit=100)
    while True:
        media += d.get("data", []); n = d.get("paging", {}).get("next")
        if not n: break
        d = fetch(n)
    media = [m for m in media if m.get("media_product_type") == "REELS"]
    cand = ["views", "reach", "likes", "comments", "shares", "saved", "total_interactions", "ig_reels_avg_watch_time", "ig_reels_video_view_total_time",
            "reels_skip_rate", "reposts", "follows", "profile_visits", "profile_activity", "facebook_views", "crossposted_views", "clips_replays_count", "ig_reels_aggregated_all_plays_count", "plays"]
    ok = []
    for c in cand:
        r = g(media[0]["id"] + "/insights", metric=c)
        if "_error" in r: I["refused"]["media:" + c] = r["_error"]
        else: ok.append(c)
    I["media_metrics"] = ok
    for m in media:
        r = g(m["id"] + "/insights", metric=",".join(ok))
        if "_error" in r:  # one metric can be missing on older reels: fall back to one at a time
            r = {"data": [x for c in ok for x in g(m["id"] + "/insights", metric=c).get("data", [])]}
        m["insights"] = {x["name"]: (x.get("values") or [{}])[0].get("value", x.get("total_value", {}).get("value")) for x in r.get("data", [])}
    I["media"] = media
    since, until = int(time.time()) - 29 * 86400, int(time.time())
    A = I["account_insights"] = {}
    def acc(key, **q):
        r = g(U + "/insights", **q)
        if "_error" in r: I["refused"]["account:" + key] = r["_error"]
        else: A[key] = r.get("data")
    acc("online_followers", metric="online_followers", period="lifetime")
    acc("reach_by_day", metric="reach", period="day", since=since, until=until)
    acc("follower_count_by_day", metric="follower_count", period="day", since=since, until=until)
    for m in ("views", "reach"):
        for b in ("follow_type", "media_product_type", "follower_type"):
            acc(f"{m}_by_{b}", metric=m, period="day", metric_type="total_value", breakdown=b, since=since, until=until)
    for m in ("profile_views", "website_clicks", "accounts_engaged", "total_interactions", "follows_and_unfollows", "profile_links_taps"):
        acc(m, metric=m, period="day", metric_type="total_value", since=since, until=until, **({"breakdown": "follow_type"} if m == "follows_and_unfollows" else {}))
    for m in ("follower_demographics", "engaged_audience_demographics", "reached_audience_demographics"):
        for b in ("country", "age", "gender", "city"):
            acc(f"{m}_{b}", metric=m, period="lifetime", timeframe="this_month", metric_type="total_value", breakdown=b)

# ---------- YouTube ----------
def youtube():
    Y = out["youtube"]
    t = fetch("https://oauth2.googleapis.com/token", {"client_id": os.environ["YT_CLIENT_ID"], "client_secret": os.environ["YT_CLIENT_SECRET"], "refresh_token": os.environ["YT_REFRESH_TOKEN"], "grant_type": "refresh_token"})
    if "_error" in t: Y["refused"]["token"] = t["_error"]; return
    tok = t["access_token"]
    api = lambda p, **q: fetch(f"https://www.googleapis.com/youtube/v3/{p}?" + urllib.parse.urlencode(q), tok=tok)
    ch = api("channels", part="snippet,statistics,contentDetails", mine="true")["items"][0]
    Y["channel"] = {"title": ch["snippet"]["title"], **ch["statistics"]}
    ids, page = [], None
    while True:
        r = api("playlistItems", part="contentDetails", playlistId=ch["contentDetails"]["relatedPlaylists"]["uploads"], maxResults=50, **({"pageToken": page} if page else {}))
        ids += [x["contentDetails"]["videoId"] for x in r.get("items", [])]; page = r.get("nextPageToken")
        if not page: break
    vids = []
    for i in range(0, len(ids), 50): vids += api("videos", part="snippet,statistics,contentDetails,status", id=",".join(ids[i:i + 50])).get("items", [])
    Y["videos"] = [{"id": v["id"], "title": v["snippet"]["title"], "published": v["snippet"]["publishedAt"], "duration": v["contentDetails"]["duration"], "privacy": v["status"]["privacyStatus"], "stats": v["statistics"]} for v in vids]
    def rep(key, store=None, **q):
        r = fetch("https://youtubeanalytics.googleapis.com/v2/reports?" + urllib.parse.urlencode({"ids": "channel==MINE", "startDate": "2026-12-01", "endDate": NOW.strftime("%Y-%m-%d"), **q}), tok=tok)
        if "_error" in r: Y["refused"][key] = r["_error"]; return None
        v = {"cols": [c["name"] for c in r.get("columnHeaders", [])], "rows": r.get("rows", [])}
        (Y.setdefault("reports", {}) if store is None else store)[key] = v; return v
    base = "views,engagedViews,likes,comments,shares,subscribersGained,estimatedMinutesWatched,averageViewDuration,averageViewPercentage"
    for k in ("day", "country", "deviceType", "operatingSystem", "subscribedStatus", "insightTrafficSourceType", "insightPlaybackLocationType", "creatorContentType"):
        m = "views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage" if k in ("country", "subscribedStatus") else "views,estimatedMinutesWatched"
        rep("by_" + k, dimensions=k, metrics=m, **({"sort": "day"} if k == "day" else {"sort": "-views"} if k != "creatorContentType" else {}))
    rep("by_age_gender", dimensions="ageGroup,gender", metrics="viewerPercentage")
    rep("by_video", dimensions="video", metrics=base, maxResults=200, sort="-views")
    P = Y["per_video"] = {}
    for v in ids:
        s = P[v] = {}; f = f"video=={v}"
        rep("retention", s, dimensions="elapsedVideoTimeRatio", metrics="audienceWatchRatio,relativeRetentionPerformance", filters=f)
        rep("day", s, dimensions="day", metrics="views,engagedViews,estimatedMinutesWatched,averageViewPercentage", filters=f, sort="day")
        rep("traffic", s, dimensions="insightTrafficSourceType", metrics="views,estimatedMinutesWatched", filters=f, sort="-views")
        rep("country", s, dimensions="country", metrics="views,averageViewPercentage", filters=f, sort="-views", maxResults=25)
        rep("subscribed", s, dimensions="subscribedStatus", metrics="views", filters=f)

for fn in (instagram, youtube):
    try: fn()
    except Exception as e: out[fn.__name__]["refused"]["_crash"] = repr(e)[:300]
os.makedirs("stats/deep", exist_ok=True); json.dump(out, open("stats/deep/raw.json", "w"), indent=1)
for p in ("instagram", "youtube"):
    print(p, "refused:", json.dumps(out[p]["refused"], indent=1))

# one row per reel per pull, so skip rate, watch time and "kept watching" can be followed as a reel ages
import csv
H, new = "stats/deep/history.csv", not os.path.exists("stats/deep/history.csv")
reel = {p["media_id"]: p["reel"] for p in json.load(open("queue/posted.json"))}
ytid = {str(x["youtube"]).rsplit("/", 1)[-1]: x["reel"] for x in json.load(open("queue/crossposted.json")) if "shorts/" in str(x.get("youtube", ""))}
with open(H, "a", newline="") as f:
    w = csv.writer(f)
    if new: w.writerow("taken_at,platform,id,reel,views,reach,likes,comments,shares,saved,skip_rate,avg_watch_s,engaged_views,avg_view_pct,followers_gained".split(","))
    for m in out["instagram"].get("media", []):
        i = m["insights"]; w.writerow([STAMP, "instagram", m["id"], reel.get(m["id"], "ig-" + m["id"]), i.get("views"), i.get("reach"), i.get("likes"), i.get("comments"), i.get("shares"), i.get("saved"), i.get("reels_skip_rate"), round((i.get("ig_reels_avg_watch_time") or 0) / 1000, 1), "", "", ""])
    bv = out["youtube"].get("reports", {}).get("by_video", {"cols": [], "rows": []})
    for r in bv["rows"]:
        d = dict(zip(bv["cols"], r)); w.writerow([STAMP, "youtube", d["video"], ytid.get(d["video"], ""), d["views"], "", d["likes"], d["comments"], d["shares"], "", "", d["averageViewDuration"], d["engagedViews"], round(d["averageViewPercentage"], 1), d["subscribersGained"]])
