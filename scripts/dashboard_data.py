"""Small clean CSVs for the analytics dashboard, from the files analyse.py wrote. Output: stats/deep/dash/*.csv"""
import csv, json, os
os.makedirs("stats/deep/dash", exist_ok=True)
R = list(csv.DictReader(open("stats/deep/factors.csv"))); raw = json.load(open("stats/deep/raw.json")); ret = json.load(open("stats/deep/retention.json")); tests = json.load(open("stats/deep/tests.json"))
LABEL = {"hour_utc": "Hour posted (UTC)", "nth_post_of_day": "Which post of the day it was", "hours_since_last_post": "Hours since the previous post", "seconds": "Length (seconds)", "pitch_hz": "Voice pitch (Hz)", "pitch_range_semitones": "How much the voice varies (semitones)", "brightness_voice_hz": "Voice brightness (Hz)", "wpm": "Speaking speed (words a minute)",
 "words_first_3s": "Words in first 3 seconds", "words_first_10s": "Words in first 10 seconds", "pause_share": "Share of time in pauses", "longest_pause": "Longest pause (seconds)", "longest_pause_first_10s": "Longest pause in first 10 seconds", "hook_s": "First sentence ends at (seconds)", "hook_words": "Words in first sentence", "hook_question": "Opens with a question (1 = yes)", "hook_number": "Number in first sentence (1 = yes)", "hook_you": "Says 'you' in first sentence (1 = yes)",
 "first_number_s": "First number heard at (seconds)", "numbers": "Numbers spoken", "you_count": "Times it says 'you'", "cuts": "Scene cuts", "sec_per_shot": "Seconds per shot", "cuts_first_5s": "Cuts in first 5 seconds", "motion": "Movement on screen", "motion_first_3s": "Movement in first 3 seconds", "brightness": "Picture brightness", "brightness_first_s": "Brightness in first second", "contrast": "Picture contrast", "saturation": "Colour strength", "warmth": "Colour warmth",
 "caption_chars": "Caption length (characters)", "caption_question": "Question in caption (1 = yes)", "hashtags": "Hashtags", "rated_everyday": "Everyday subject (rated 1-5)", "rated_personal": "About the viewer (rated 1-5)", "rated_tryable": "Can try it yourself (rated 1-5)", "rated_surprise": "Surprising claim (rated 1-5)", "rated_hook_clarity": "Clear first line (rated 1-5)", "rated_early_payoff": "Gives the answer early (rated 1-5)", "rated_density": "Amount of information (rated 1-5)", "rated_story": "Follows a story (rated 1-5)",
 "ig_skip_rate": "Skip rate (%)", "ig_avg_watch_s": "Average watch time (seconds)", "ig_watch_share_pct": "Average share watched (%)", "yt_nth_upload_of_day": "Which YouTube upload of the day"}
OUT = {"ig_views": "Instagram views", "ig_skip_rate": "Instagram skip rate", "ig_watch_share_pct": "Instagram share watched", "yt_views": "YouTube views"}
def write(n, rows):
    with open(f"stats/deep/dash/{n}.csv", "w", newline="") as f: w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
num = lambda v: {"True": 1, "False": 0}.get(v, v)
write("reels", [{**{k: num(v) for k, v in r.items()}, "ig_result": "too new" if float(r["age_h"]) < 24 else "hit" if int(r["ig_views"]) >= 1000 else "not a hit", "ig_post": "first of the day" if r["nth_post_of_day"] == "1" else "later that day", "yt_upload": "1st to 3rd of the day" if int(r["yt_nth_upload_of_day"] or 9) <= 3 else "4th or later"} for r in R])
write("labels", [{"factor": k, "label": v} for k, v in LABEL.items()])
write("curves", [{"reel": o["name"], "second": a, "watching_pct": b, "vs_similar": c} for o in ret.values() for a, b, c in o["curve"] if a >= 1.5])
write("drops", [{"reel": o["name"], "lost_pct": o["worst_window"]["lost_pct"], "from_s": o["worst_window"]["from_s"], "to_s": o["worst_window"]["to_s"], "words": o["worst_window"]["words"], "at_3s": o["still_watching"]["3"], "at_10s": o["still_watching"]["10"], "at_20s": o["still_watching"]["20"]} for o in ret.values()])
write("tests", [{"id": f"{r['outcome']}|{r['factor']}", "factor": LABEL[r["factor"]], "outcome": OUT[r["outcome"]], "reels": r["n"], "link": r["rho"], "chance_alone_pct": round(100 * r["p"], 1), "after_correction_pct": round(100 * r["q"], 1), "verdict": "solid" if r["q"] < .05 else "lead worth testing" if r["p"] < .05 else "no clear link"} for r in tests["results"]])
y = raw["youtube"]["reports"]; tv = sum(r[1] for r in y["by_country"]["rows"]); allv = sum(r[1] for r in y["by_video"]["rows"])
write("countries", [{"country": r[0], "views": r[1], "share_pct": round(100 * r[1] / allv, 1)} for r in y["by_country"]["rows"][:8]])
ag = {}
for a, g, p in y["by_age_gender"]["rows"]: ag.setdefault(a.replace("age", "").replace("-", "–") if a != "age65-" else "65+", {"male": 0, "female": 0})[g] = p
write("ages", [{"age": a, **v, "total": round(v["male"] + v["female"], 1)} for a, v in ag.items()])
print(open("stats/deep/dash/countries.csv").read(), open("stats/deep/dash/ages.csv").read(), open("stats/deep/dash/drops.csv").read())
