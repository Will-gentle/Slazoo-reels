"""Outlier research via Instagram's Business Discovery API.
Ranks each reel by views / that account's own median reel views (the outlier multiple)."""
import csv, json, os, statistics, urllib.parse, urllib.request, urllib.error, datetime

API = "https://graph.facebook.com/v27.0"
TOKEN = os.environ["IG_ACCESS_TOKEN"]

def get(path, **params):
    params["access_token"] = TOKEN
    with urllib.request.urlopen(f"{API}/{path}?{urllib.parse.urlencode(params)}", timeout=60) as r:
        return json.load(r)

me = None
for p in get("me/accounts", fields="instagram_business_account")["data"]:
    if p.get("instagram_business_account"):
        me = p["instagram_business_account"]["id"]
assert me, "no linked Instagram account"

handles = [l.strip() for l in open("research/accounts.txt") if l.strip() and not l.startswith("#")]
fields = ("business_discovery.username({u}){{username,name,followers_count,media_count,"
          "media.limit(50){{id,caption,media_product_type,like_count,comments_count,view_count,timestamp,permalink}}}}")
rows, accounts, missing = [], [], []
for u in handles:
    try:
        bd = get(me, fields=fields.format(u=u))["business_discovery"]
    except urllib.error.HTTPError as e:
        missing.append((u, json.loads(e.read().decode()).get("error", {}).get("message", "")[:120]))
        continue
    reels = [m for m in bd.get("media", {}).get("data", []) if m.get("media_product_type") == "REELS" and m.get("view_count")]
    if len(reels) < 5:
        missing.append((u, f"only {len(reels)} reels with view counts"))
        continue
    med = statistics.median(m["view_count"] for m in reels)
    accounts.append({"username": u, "followers": bd.get("followers_count"), "reels": len(reels), "median_views": med})
    for m in reels:
        cap = (m.get("caption") or "").replace("\n", " ").strip()
        rows.append({"account": u, "followers": bd.get("followers_count"), "median": med, "views": m["view_count"],
                     "multiple": round(m["view_count"] / med, 2) if med else 0, "likes": m.get("like_count"),
                     "comments": m.get("comments_count"), "date": m["timestamp"][:10], "url": m.get("permalink"),
                     "hook": cap[:160]})

rows.sort(key=lambda r: r["multiple"], reverse=True)
with open("research/reels.csv", "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
json.dump({"run": datetime.datetime.utcnow().isoformat(timespec="minutes"), "accounts": accounts, "missing": missing},
          open("research/accounts.json", "w"), indent=2)
out = rows[:60]
print(f"{len(accounts)} accounts, {len(rows)} reels; {sum(r['multiple'] >= 3 for r in rows)} outliers at 3x+")
for r in out[:25]:
    print(f"{r['multiple']:>6}x  {r['views']:>10,}  @{r['account']:<22} {r['hook'][:90]}")
print("missing:", missing)
