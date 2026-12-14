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
mains = [p for p in posted if p.get("kind") in ("main", "winner") and p["reel"] not in on_yt]
mains.sort(key=lambda p: p.get("posted_at", ""))
if not mains:
    print("Backlog empty: every Instagram reel is on YouTube."); sys.exit(0)
p = mains[0]
item = {**approved.get(p["reel"], {}), "reel": p["reel"]}
v = p.get("variant", "A")
path = f"reels/{p['reel']}/render{'' if v == 'A' else '_' + v}.mp4"
try:
    res = cp.youtube(item, path)
except Exception as e:
    body = e.read().decode()[:400] if hasattr(e, "read") else ""
    print(f"::error::YouTube upload failed for {p['reel']}: {e} {body}"); sys.exit(1)
log.append({"reel": p["reel"], "variant": v, "at": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"), "backfill": True, **res})
json.dump(log, open("queue/crossposted.json", "w"), indent=2)
print("Uploaded", p["reel"], res)
if res.get("youtube_privacy") != "public":
    print(f"::warning::YouTube set {p['reel']} to {res.get('youtube_privacy')} (unverified API project?)")
