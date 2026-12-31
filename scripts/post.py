"""Post to @slazoo.official via the official Instagram Graph API. One action per run (5 slots a day).

Only reels in queue/approved.json are ever posted (since 18 Dec 2026 reels that pass QA are queued automatically; William approves ideas).
  1. If a reel's hook-test trial reels have been live 24 h+, pick the variant that held viewers best
     and post it to the main grid, then cross-post it to YouTube Shorts / TikTok.
  2. Otherwise take the next approved reel: with several hook variants, post each as a trial reel
     (shown to non-followers only); with one variant, post it straight to the grid and cross-post.
If trial reels are refused for the account, it falls back to posting the main hook normally."""
import datetime, json, os, sys, time, urllib.parse, urllib.request

G = "https://graph.facebook.com/v21.0"
TOKEN = os.environ["IG_ACCESS_TOKEN"]
IG_ID = os.environ.get("IG_USER_ID", "17841475692331389")
REPO = os.environ.get("GITHUB_REPOSITORY", "Will-gentle/Slazoo-reels")
TRIAL_HOURS = float(os.environ.get("TRIAL_HOURS", "24"))
now = lambda: datetime.datetime.utcnow()

class ApiError(Exception): pass

def call(method, path, **params):
    params["access_token"] = TOKEN
    data = urllib.parse.urlencode(params).encode()
    url = f"{G}/{path}"
    req = urllib.request.Request(url, data=data, method="POST") if method == "POST" else urllib.request.Request(url + "?" + data.decode())
    try:
        return json.load(urllib.request.urlopen(req, timeout=60))
    except urllib.error.HTTPError as e:
        raise ApiError(f"{path}: {e.read().decode()[:500]}")

def load(p, d):
    return json.load(open(p)) if os.path.exists(p) else d

def video_url(reel, v):
    return f"https://raw.githubusercontent.com/{REPO}/main/reels/{reel}/render{'' if v == 'A' else '_' + v}.mp4"

def caption(item):
    # with no Instagram track, the posted copy carries the royalty-free bed, whose CC BY licence needs its credit
    bed = item.get("yt_credits", "").strip() if (item.get("ig_audio") and not item.get("audio_id")) else ""
    return "\n\n".join(x for x in [item.get("caption", "").strip(), item.get("credits", "").strip(), bed] if x)

LAST_AUDIO = {}
def pick_audio(item):
    """The track chosen for this reel (reel.json audio_id, picked with the find-audio workflow and shown to William
    in the review). No choice means no Instagram track: the copy with the quiet bed is posted instead.
    William, 16 Dec 2026: a random trending pop song was far too loud and didn't match the reel."""
    if item.get("audio_id"):
        return {"audio_id": item["audio_id"], "title": item.get("audio_title", ""), "display_artist": item.get("audio_artist", "")}
    print("No track chosen for this reel: using the copy with the quiet bed"); return None

def audio_volume(item):
    """1-100. Sits the music about 20 dB under the -14 LUFS voice, assuming Instagram's slider is linear (it isn't documented)."""
    lufs = float(item.get("audio_lufs") or -8)  # unknown: assume a loud modern master
    return max(2, min(12, round(100 * 10 ** ((-34 - lufs) / 20))))

def publish(item, v, trial=False):
    params = dict(media_type="REELS", video_url=video_url(item["reel"], v), caption=caption(item), share_to_feed="true")
    LAST_AUDIO.clear()
    if item.get("ig_audio"):
        a = pick_audio(item)
        if a:
            params["audio_configuration"] = json.dumps({"audio_id": a["audio_id"], "audio_volume": audio_volume(item), "video_volume": 100, "should_loop_audio": True})
            LAST_AUDIO.update({"audio_id": a["audio_id"], "audio_title": a.get("title", ""), "audio_artist": a.get("display_artist", "")})
        else:  # no track available: post the copy that already has a music bed
            yt = f"reels/{item['reel']}/render_yt{'' if v == 'A' else '_' + v}.mp4"
            if os.path.exists(yt): params["video_url"] = f"https://raw.githubusercontent.com/{REPO}/main/{yt}"
    if item.get("cover_s") is not None: params["thumb_offset"] = str(int(float(item["cover_s"]) * 1000))
    if item.get("ai_label", True): params["is_ai_generated"] = "true"
    if trial: params["trial_params"] = json.dumps({"graduation_strategy": "MANUAL"})
    try:
        cid = call("POST", f"{IG_ID}/media", **params)["id"]
    except ApiError as e:
        if "is_ai_generated" in str(e):  # older API version: drop the label field rather than fail
            params.pop("is_ai_generated"); cid = call("POST", f"{IG_ID}/media", **params)["id"]
        elif "audio" in str(e).lower() and "audio_configuration" in params:  # track refused: post the copy with a bed instead
            print("Audio attach refused:", e); params.pop("audio_configuration"); LAST_AUDIO.clear()
            yt = f"reels/{item['reel']}/render_yt{'' if v == 'A' else '_' + v}.mp4"
            if os.path.exists(yt): params["video_url"] = f"https://raw.githubusercontent.com/{REPO}/main/{yt}"
            cid = call("POST", f"{IG_ID}/media", **params)["id"]
        else: raise
    for _ in range(90):
        st = call("GET", cid, fields="status_code,status")
        if st.get("status_code") == "FINISHED": break
        if st.get("status_code") == "ERROR": raise ApiError(f"upload failed: {st}")
        time.sleep(10)
    else:
        raise ApiError("timed out waiting for Instagram to process the video")
    mid = call("POST", f"{IG_ID}/media_publish", creation_id=cid)["id"]
    link = call("GET", mid, fields="permalink").get("permalink")
    return mid, link

def record(posted, item, v, kind, mid, link):
    posted.append({"reel": item["reel"], "variant": v, "kind": kind, "media_id": mid, "permalink": link,
                   "posted_at": now().isoformat(timespec="seconds") + "Z", "voice": item.get("voice", ""), **LAST_AUDIO,
                   "method": item.get("method", ""), "topic": item.get("topic", ""), "hook": v,
                   "style": item.get("style_family") or (item.get("style") if isinstance(item.get("style"), str) else item.get("style", {}).get("family", "")),
                   "idea": item.get("idea")})

def question_comment(item, mid):
    """Optional (Claude's choice per reel, 18 Dec 2026): the account posts one question as the first comment on its own reel
    to start the conversation. reel.json "first_comment". The API can't pin comments; it's simply the first one."""
    try:
        text = json.load(open(f"reels/{item['reel']}/reel.json")).get("first_comment")
        if not text: return
        call("POST", f"{mid}/comments", message=text); print("First comment posted:", text)
    except Exception as e:
        print("First comment skipped:", e)  # never blocks posting

def retention(mid, seconds):
    try:
        d = call("GET", f"{mid}/insights", metric="views,ig_reels_avg_watch_time,reach")
        vals = {m["name"]: m["values"][0]["value"] for m in d.get("data", [])}
        avg = vals.get("ig_reels_avg_watch_time", 0) / 1000.0
        return (avg / max(seconds, 1), vals.get("views", 0))
    except ApiError as e:
        print("insights unavailable:", e); return (0, 0)

def main():
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import autonomy
    if autonomy.paused():
        print("Posting paused (queue/autonomy.json or an open 'pause' issue). Nothing posted."); return
    queue, posted = load("queue/approved.json", []), load("queue/posted.json", [])
    by_reel = {}
    for p in posted: by_reel.setdefault(p["reel"], []).append(p)
    # 1) finish hook tests whose trials have had long enough
    for item in queue:
        ps = by_reel.get(item["reel"], [])
        trials = [p for p in ps if p["kind"] == "trial"]
        if trials and not any(p["kind"] == "main" for p in ps):
            age = min((now() - datetime.datetime.fromisoformat(p["posted_at"].rstrip("Z"))).total_seconds() / 3600 for p in trials)
            if age < TRIAL_HOURS: continue
            qa = load(f"reels/{item['reel']}/qa.json", {})
            scores = {p["variant"]: retention(p["media_id"], qa.get("variants", {}).get(p["variant"], {}).get("seconds", 45)) for p in trials}
            winner = max(scores, key=lambda v: scores[v])
            print("hook test", item["reel"], scores, "->", winner)
            mid, link = publish(item, winner)
            record(posted, item, winner, "main", mid, link); question_comment(item, mid)
            posted[-1]["hook_test"] = {v: {"retention": round(s[0], 3), "views": s[1]} for v, s in scores.items()}
            json.dump(posted, open("queue/posted.json", "w"), indent=2)
            print("Posted winner:", link); crosspost(item, winner); return
    # One new reel a day (William, 14 Dec 2026). GitHub's 18:37 cron can fire hours late, after a manual run has already
    # posted that day's reel: on 23 Dec 2026 that posted 002 four hours after 047. So skip if anything went out recently.
    # GitHub's timer has been starting 4 to 5 hours late. If it slips past midnight it would use up the new day's slot and
    # block that evening's 18:30 post, every day (30 Dec 2026). So a timer run before noon posts nothing new.
    if os.environ.get("GITHUB_EVENT_NAME") == "schedule" and now().hour < 12:
        print("Late timer run (after midnight). Leaving today's slot for the evening post."); return
    gap = float(os.environ.get("MIN_GAP_HOURS", "16"))
    recent = [p for p in posted if p.get("posted_at") and (now() - datetime.datetime.fromisoformat(p["posted_at"].rstrip("Z"))).total_seconds() / 3600 < gap]
    # Also at most one new reel per UTC day: a reel posted by hand early in the day means the 18:37 slot skips
    # (William, 24 Dec 2026, asked for 002 at ~01:00 UTC; without this the 18:37 run would post 009 the same day).
    recent += [p for p in posted if p.get("posted_at", "").startswith(now().date().isoformat()) and p not in recent]
    if recent and os.environ.get("FORCE") != "1":
        print(f"Already posted {recent[-1]['reel']} at {recent[-1]['posted_at']} (under {gap:.0f} h ago). One reel a day: nothing new posted."); return
    # 2) next approved reel not yet posted
    for item in queue:
        if item["reel"] in by_reel: continue
        variants = item.get("variants") or ["A"]
        # William, 14 Dec 2026: get several out today on Instagram and YouTube, so no 24 h hook test today
        direct = os.environ.get("DIRECT") == "1" or now().date().isoformat() <= os.environ.get("DIRECT_UNTIL", "2026-12-14")
        if len(variants) > 1 and not direct:  # direct: skip the hook test, post hook A to the grid now
            try:
                for v in variants:
                    mid, link = publish(item, v, trial=True)
                    record(posted, item, v, "trial", mid, link); print("Trial reel", v, link)
                json.dump(posted, open("queue/posted.json", "w"), indent=2); return
            except ApiError as e:
                print("Trial reels refused, posting the main hook instead:", e)
                if any(p["reel"] == item["reel"] for p in posted):
                    json.dump(posted, open("queue/posted.json", "w"), indent=2); return
        v0 = "A" if "A" in variants else variants[0]  # a reel may exist only as hook B (e.g. its A voice was late)
        mid, link = publish(item, v0)
        record(posted, item, v0, "main", mid, link); question_comment(item, mid)
        json.dump(posted, open("queue/posted.json", "w"), indent=2)
        print("Posted:", link); crosspost(item, v0); return
    print("Nothing approved and unposted.")

def crosspost(item, v):
    sys.path.insert(0, os.path.dirname(__file__))
    import crosspost as cp
    path = f"reels/{item['reel']}/render{'' if v == 'A' else '_' + v}.mp4"
    yt = f"reels/{item['reel']}/render_yt{'' if v == 'A' else '_' + v}.mp4"
    res = cp.all_platforms(item, yt if os.path.exists(yt) else path)
    log = load("queue/crossposted.json", [])
    log.append({"reel": item["reel"], "variant": v, "at": now().isoformat(timespec="seconds") + "Z", **res})
    json.dump(log, open("queue/crossposted.json", "w"), indent=2)

if __name__ == "__main__":
    main()
