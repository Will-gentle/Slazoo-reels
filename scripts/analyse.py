"""Join platform numbers with each reel's measured features -> stats/deep/factors.csv, then test every factor.
Honest by design: rank correlations with exact-style permutation p-values, a false-discovery correction across all tests,
and the group sizes next to every claim. Reels under 24 h old are kept in the table but left out of the tests."""
import csv, datetime as D, json, random, re, statistics as st
random.seed(43)
raw = json.load(open("stats/deep/raw.json")); F = json.load(open("stats/features.json"))
posted = {p["media_id"]: p for p in json.load(open("queue/posted.json")) if p["kind"] == "main"}
cross = {x["reel"]: x for x in json.load(open("queue/crossposted.json")) if "shorts/" in str(x.get("youtube", ""))}
now = D.datetime.strptime(raw["taken_at"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=D.timezone.utc)
T = lambda s: D.datetime.strptime(s.replace("+0000", "+00:00").replace("Z", "+00:00"), "%Y-%m-%dT%H:%M:%S%z")
NAME = {"ig-18086840033765287": "Deck shuffle (first)", "ig-17895511062457089": "Deck shuffle (second)", "ig-18437311546150126": "Shared birthday", "ig-18196326376409426": "Chess games",
        "001-sun-vanished": "Sun vanished", "048-immortal-jellyfish": "Immortal jellyfish", "023-shorter-tonight": "Shorter by bedtime", "033-hot-water-freezes": "Hot water freezes", "053-mammoths-pyramids": "Mammoths",
        "029-head-in-beam": "Proton beam", "036-brain-decides-first": "Brain decides first", "015-paper-12-folds": "Paper folds", "056-space-flask": "Space fridge", "012-leidenfrost": "Hot pan", "044-rope-round-earth": "Rope round Earth", "019-three-doors": "Three doors", "043-first-digit": "First digit"}
# things only a person can label; new reels are read from reel.json
TOPIC = {"ig-18086840033765287": "Maths", "ig-17895511062457089": "Maths", "ig-18437311546150126": "Maths", "ig-18196326376409426": "Maths"}
RATE = json.load(open("stats/deep/ratings.json"))["ratings"]; RK = ["everyday", "personal", "tryable", "surprise", "hook_clarity", "early_payoff", "density", "story"]  # blind script ratings
media = sorted([m for m in raw["instagram"]["media"]], key=lambda m: m["timestamp"])
yt = {v["id"]: v for v in raw["youtube"]["videos"]}; bv = raw["youtube"]["reports"]["by_video"]; YV = {r[0]: dict(zip(bv["cols"], r)) for r in bv["rows"]}
yorder = {}
for v in sorted(yt.values(), key=lambda v: v["published"]): d = v["published"][:10]; yorder[v["id"]] = 1 + sum(1 for w in yt.values() if w["published"][:10] == d and w["published"] < v["published"])
rows, prev, day = [], None, {}
for m in media:
    p = posted.get(m["id"]); k = p["reel"] if p else "ig-" + m["id"]; f, i, t = F.get(k, {}), m["insights"], T(m["timestamp"]); day[t.date()] = day.get(t.date(), 0) + 1
    try: spec = json.load(open(f"reels/{k}/reel.json"))
    except FileNotFoundError: spec = {}
    vid = str(cross.get(k, {}).get("youtube", "")).rsplit("/", 1)[-1]; a = YV.get(vid, {}); v = yt.get(vid)
    mus = (p or {}).get("audio_title"); bed = (spec.get("music") or "").replace("assets/music_", "").replace(".mp3", "").replace("_", " ")
    r = {"reel": k, "name": NAME.get(k, spec.get("title", k)), "posted_utc": m["timestamp"][:16], "age_h": round((now - t).total_seconds() / 3600, 1),
         "ig_views": i.get("views"), "ig_reach": i.get("reach"), "ig_skip_rate": i.get("reels_skip_rate"), "ig_avg_watch_s": round(i.get("ig_reels_avg_watch_time", 0) / 1000, 1), "ig_likes": i.get("likes"), "ig_comments": i.get("comments"), "ig_shares": i.get("shares"), "ig_saves": i.get("saved"),
         "yt_views": int(v["stats"]["viewCount"]) if v else None, "yt_age_h": round((now - T(v["published"])).total_seconds() / 3600, 1) if v else None, "yt_posted_utc": v["published"][:16] if v else None, "yt_nth_upload_of_day": yorder.get(vid),
         "yt_kept_watching_pct": round(100 * a["engagedViews"] / a["views"], 1) if a.get("views", 0) >= 100 else None, "yt_avg_view_pct": round(a["averageViewPercentage"], 1) if a.get("views", 0) >= 100 else None, "yt_avg_view_s": a.get("averageViewDuration") if a.get("views", 0) >= 100 else None,
         "hour_utc": round(t.hour + t.minute / 60, 1), "weekday": t.strftime("%a"), "nth_post_of_day": day[t.date()], "hours_since_last_post": round((t - prev).total_seconds() / 3600, 1) if prev else None,
         "topic": spec.get("topic") or TOPIC.get(k, "?"), **{"rated_" + c: RATE.get(k, spec.get("ratings", {})).get(c) for c in RK}, "style": spec.get("style_family", "before system"), "voice": spec.get("voice", "before system"),
         "ig_music": f"Instagram: {mus}" if mus else (bed or "unknown"), "music_kind": ("Instagram song" if mus and "Angel" in mus else "Instagram instrumental" if mus else "Baked-in bed" if bed else "unknown"),
         **{c: f.get(c) for c in ("seconds", "pitch_hz", "pitch_range_semitones", "brightness_voice_hz", "wpm", "words_first_3s", "words_first_10s", "pause_share", "longest_pause", "longest_pause_first_10s", "hook_text", "hook_s", "hook_words", "hook_question", "hook_number", "hook_you", "first_number_s", "numbers", "you_count",
                                  "cuts", "sec_per_shot", "cuts_first_5s", "motion", "motion_first_3s", "brightness", "brightness_first_s", "contrast", "saturation", "warmth", "caption_chars", "caption_question", "hashtags", "caption_emoji")}}
    r["higher_voice"] = None if not r["pitch_hz"] else int(r["pitch_hz"] >= 165); r["title_chars"] = len(spec.get("title", "")) or None
    r["ig_watch_share_pct"] = round(100 * r["ig_avg_watch_s"] / r["seconds"], 1) if r.get("seconds") else None
    prev = t; rows.append(r)
with open("stats/deep/factors.csv", "w", newline="") as fh: w = csv.DictWriter(fh, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)

def rank(x):
    s = sorted(x); return [(s.index(v) + len(s) - 1 - s[::-1].index(v)) / 2 for v in x]
def corr(a, b):
    ma, mb = st.mean(a), st.mean(b); sa, sb = sum((x - ma) ** 2 for x in a) ** .5, sum((x - mb) ** 2 for x in b) ** .5
    return sum((x - ma) * (y - mb) for x, y in zip(a, b)) / (sa * sb) if sa and sb else 0
def test(xs, ys, n=20000):
    a, b = rank(xs), rank(ys); r = corr(a, b); hit = 0; c = b[:]
    for _ in range(n): random.shuffle(c); hit += abs(corr(a, c)) >= abs(r) - 1e-12
    return r, (hit + 1) / (n + 1)
FACT = ["hour_utc", "nth_post_of_day", "hours_since_last_post", "seconds", "pitch_hz", "pitch_range_semitones", "brightness_voice_hz", "wpm", "words_first_3s", "words_first_10s", "pause_share", "longest_pause", "longest_pause_first_10s", "hook_s", "hook_words", "hook_question", "hook_number", "hook_you", "first_number_s", "numbers", "you_count",
        "cuts", "sec_per_shot", "cuts_first_5s", "motion", "motion_first_3s", "brightness", "brightness_first_s", "contrast", "saturation", "warmth", "caption_chars", "caption_question", "hashtags"] + ["rated_" + c for c in RK]
old = [r for r in rows if r["age_h"] >= 24]; yold = [r for r in rows if (r["yt_age_h"] or 0) >= 18 and (r["yt_nth_upload_of_day"] or 9) <= 3]
res = []
for out, pool, facts in (("ig_views", old, FACT + ["ig_skip_rate", "ig_avg_watch_s", "ig_watch_share_pct"]), ("ig_skip_rate", old, FACT), ("ig_watch_share_pct", old, FACT), ("yt_views", yold, [f for f in FACT if f not in ("nth_post_of_day", "hours_since_last_post", "hour_utc", "hashtags")] + ["yt_nth_upload_of_day"])):
    for f in facts:
        z = [(float(r[f]), float(r[out])) for r in pool if r.get(f) is not None and r.get(out) is not None]
        if len(z) < 8 or len({a for a, _ in z}) < 2: continue
        rr, p = test([a for a, _ in z], [b for _, b in z]); res.append({"outcome": out, "factor": f, "n": len(z), "rho": round(rr, 2), "p": round(p, 4)})
res.sort(key=lambda r: r["p"]); m = len(res); q = 1
for i in range(m - 1, -1, -1): q = min(q, res[i]["p"] * m / (i + 1)); res[i]["q"] = round(q, 3)
json.dump({"taken_at": raw["taken_at"], "tests": m, "results": res}, open("stats/deep/tests.json", "w"), indent=1)
for r in res[:32]: print(r)

# where viewers leave (YouTube publishes a curve once a Short has enough views)
out = {}
for vid, p in raw["youtube"]["per_video"].items():
    rr = p["retention"]["rows"]; k = next((x["reel"] for x in cross.values() if str(x["youtube"]).endswith(vid)), None)
    if not rr or k not in F: continue
    d, W = F[k]["seconds"], json.load(open(f"stats/deep/words/{k}.json")); pts = [(x[0] * d, x[1], x[2]) for x in rr]
    at = lambda t, c=1: min(pts, key=lambda q: abs(q[0] - t))[c]
    base = at(1.5); L, t = [], 1.5
    while t < d - 4: L.append([round(100 * (at(t) - at(t + 2.5)) / base, 1), round(t, 2)]); t += 0.5
    L.sort(reverse=True)
    out[k] = {"name": NAME.get(k, k), "seconds": d, "curve": [[round(a, 2), round(100 * b / base, 1), round(c, 2)] for a, b, c in pts], "still_watching": {s: round(100 * at(s) / base) for s in (3, 5, 8, 10, 15, 20, 30) if s < d},
              "worst_window": {"lost_pct": L[0][0], "from_s": L[0][1], "to_s": L[0][1] + 2.5, "words": " ".join(w["w"] for w in W if L[0][1] - .2 <= w["s"] < L[0][1] + 2.5)}, "vs_similar_videos": {s: round(at(s, 2), 2) for s in (3, 5, 8, 10, 15, 20, 30) if s < d}}
json.dump(out, open("stats/deep/retention.json", "w"), indent=1)
for k, o in out.items(): print(o["name"], o["still_watching"], o["worst_window"], o["vs_similar_videos"])
