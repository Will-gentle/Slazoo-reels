"""Upload ONE earlier Instagram reel to YouTube Shorts per run (William, 14 Dec 2026: put the previous reels on
YouTube too, but not all at once). Oldest first. Skips if YouTube isn't set up or if today's uploads would eat the
API quota (10,000 units/day, 1,600 per upload) that new posts need."""
import datetime, json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
import crosspost as cp
if not os.environ.get("YT_REFRESH_TOKEN"):
    print("YouTube not set up"); sys.exit(0)
log = json.load(open("queue/crossposted.json")) if os.path.exists("queue/crossposted.json") else []
posted = json.load(open("queue/posted.json"))
approved = {a["reel"]: a for a in json.load(open("queue/approved.json"))}
today = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
done_today = sum(1 for x in log if x.get("at", "").startswith(today) and str(x.get("youtube", "")).startswith("https://"))
if done_today >= int(os.environ.get("YT_DAILY_MAX", "5")):
    print(f"{done_today} YouTube uploads already today; leaving quota for new posts"); sys.exit(0)
on_yt = {x["reel"] for x in log if str(x.get("youtube", "")).startswith("https://")}
# the version that went to the Instagram grid (the hook-test winner, or A)
cands = [{"when": p.get("posted_at", ""), "kind": "repo", "p": p} for p in posted
         if p.get("kind") in ("main", "winner") and p["reel"] not in on_yt]
# Reels on the account from before this pipeline (before the Sun reel): fetched from Instagram itself
# (William, 14 Dec 2026: put those on YouTube too).
first = min((p.get("posted_at", "") for p in posted), default="")
ours = {p.get("media_id") for p in posted}
if os.environ.get("IG_ACCESS_TOKEN"):
    import urllib.parse, urllib.request
    url = (f"https://graph.facebook.com/v21.0/{os.environ.get('IG_USER_ID', '17841475692331389')}/media?"
           + urllib.parse.urlencode({"fields": "id,media_type,media_product_type,media_url,caption,timestamp,permalink",
                                     "limit": 50, "access_token": os.environ["IG_ACCESS_TOKEN"]}))
    try:
        while url:
            page = json.load(urllib.request.urlopen(url, timeout=60))
            for m in page.get("data", []):
                ts = m.get("timestamp", "")[:19] + "Z"
                if (m.get("media_type") == "VIDEO" and m["id"] not in ours and f"ig-{m['id']}" not in on_yt
                        and (not first or ts < first)):
                    cands.append({"when": ts, "kind": "ig", "m": m})
            url = page.get("paging", {}).get("next")
    except Exception as e:
        body = e.read().decode()[:300] if hasattr(e, "read") else ""
        print(f"::warning::Could not list older Instagram reels: {e} {body}")
cands.sort(key=lambda c: c["when"])
print("YouTube backlog:", len(cands), "reels:", [c["p"]["reel"] if c["kind"] == "repo" else c["m"].get("permalink") for c in cands])
if not cands:
    print("Backlog empty: every Instagram reel is on YouTube."); sys.exit(0)
c = cands[0]
if c["kind"] == "ig":
    import urllib.request
    m = c["m"]; cap = (m.get("caption") or "").strip()
    first_line = next((l.strip() for l in cap.splitlines() if l.strip() and not l.strip().startswith("#")), "slazoo")
    item = {"reel": f"ig-{m['id']}", "title": first_line, "caption": cap}
    path = f"/tmp/ig-{m['id']}.mp4"
    urllib.request.urlretrieve(m["media_url"], path)
    v = "ig"
else:
    p = c["p"]
    item = {**approved.get(p["reel"], {}), "reel": p["reel"]}
    v = p.get("variant", "A")
    path = f"reels/{p['reel']}/render{'' if v == 'A' else '_' + v}.mp4"
try:
    res = cp.youtube(item, path)
except Exception as e:
    body = e.read().decode()[:400] if hasattr(e, "read") else ""
    print(f"::error::YouTube upload failed for {item['reel']}: {e} {body}"); sys.exit(1)
entry = {"reel": item["reel"], "variant": v, "at": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"), "backfill": True, **res}
if c["kind"] == "ig": entry["instagram"] = c["m"].get("permalink")
log.append(entry)
json.dump(log, open("queue/crossposted.json", "w"), indent=2)
json.dump(entry, open("/tmp/yt_entry.json", "w"))  # re-applied by the workflow if the push races another commit
print("Uploaded", item["reel"], res)
if res.get("youtube_privacy") != "public":
    print(f"::warning::YouTube set {item['reel']} to {res.get('youtube_privacy')} (unverified API project?)")
