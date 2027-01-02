"""Open the daily review issue: every reel that passed QA and has no decision yet.

William ticks Approve or Cut under each reel (or comments `change <reel>: ...`).
review_sync.py turns those into queue/approved.json and queue/decisions.json."""
import datetime, glob, json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from gh import api, REPO

def load(p, d):
    return json.load(open(p)) if os.path.exists(p) else d

def passed(qa, d):
    """QA passed, or the script-style score is the only miss and William approved this reel's script himself (script_approved in reel.json)."""
    miss = [k for k, c in qa.get("checks", {}).items() if not c.get("ok")]
    return bool(qa.get("ok")) or (miss == ["human"] and bool(qa.get("variants")) and all(v.get("ok") for v in qa["variants"].values()) and bool(json.load(open(f"{d}/reel.json")).get("script_approved")))

decisions = load("queue/decisions.json", {})
state = load("queue/review_state.json", {})
todo = []
for q in sorted(glob.glob("reels/*/qa.json")):
    d = os.path.dirname(q); rid = os.path.basename(d)
    qa = json.load(open(q))
    dec = decisions.get(rid, {})
    redo = dec.get("decision") == "change" and qa.get("at", "") > dec.get("at", "")  # re-made after William asked for changes
    if not passed(qa, d) or ((rid in decisions or rid in state) and not redo): continue
    if json.load(open(f"{d}/reel.json")).get("test"): continue  # pipeline tests never go to review
    todo.append((rid, d, qa))
import autonomy
if autonomy.auto():
    # William, 18 Dec 2026: no more reel reviews. A reel that passes QA goes straight to the posting queue,
    # and any reel still waiting in an old review issue is queued too (that issue is closed).
    approved = load("queue/approved.json", [])
    now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    pending = [(rid, f"reels/{rid}") for rid in state if rid not in decisions and os.path.exists(f"reels/{rid}/qa.json")]
    for rid, d in [(r, d) for r, d, _ in todo] + pending:
        qa = json.load(open(f"{d}/qa.json")); spec = json.load(open(f"{d}/reel.json"))
        if not passed(qa, d) or any(a["reel"] == rid for a in approved): continue
        # William, 27 Dec 2026: he watches every Blender reel before it's queued. Switch off with "blender_needs_ok": false in autonomy.json
        if spec.get("method") == "blender" and autonomy.settings().get("blender_needs_ok", True) and not spec.get("william_approved"):
            print("Blender reel, waiting for William to watch it:", rid); continue
        if spec.get("hold"): print("held for William:", rid); continue  # e.g. the Method 3 test (William, 23 Dec 2026: let me watch it first)
        approved.append({"reel": rid, "title": spec.get("title", ""), "caption": spec.get("caption", ""), "credits": spec.get("credits", ""),
                         "variants": list(qa["variants"].keys()), "cover_s": spec.get("cover_s"), "voice": spec.get("voice", ""),
                         "method": spec.get("method", ""), "topic": spec.get("topic", ""), "ai_label": spec.get("ai_label", True),
                         "style_family": spec.get("style_family", ""), "idea": spec.get("idea"), "ig_audio": spec.get("ig_audio", False),
                         "loop": spec.get("loop", False),
                         # the Instagram track and YouTube credits travel with the reel (the 19 Dec post lost its track without them)
                         **{k: spec[k] for k in ("audio_id", "audio_title", "audio_artist", "audio_lufs", "yt_credits", "first_comment", "hook_choice") if k in spec}})
        decisions[rid] = {"decision": "approve", "at": now, "by": "claude-auto"}
        print("auto-queued", rid)
    for n in sorted({state[r] for r, _ in pending}):
        try: api("PATCH", f"/issues/{n}", {"state": "closed"})
        except Exception as e: print("could not close issue", n, e)
    json.dump(approved, open("queue/approved.json", "w"), indent=2)
    json.dump(decisions, open("queue/decisions.json", "w"), indent=2)
    sys.exit(0)
if not todo:
    print("nothing new to review"); sys.exit(0)

RAW = f"https://raw.githubusercontent.com/{REPO}/main"
BLOB = f"https://github.com/{REPO}/blob/main"
parts = [f"{len(todo)} reel(s) ready. Watch each one, then tick **Approve** or **Cut**. "
         "To ask for changes, comment `change <reel>: what to change`.\n"]
for rid, d, qa in todo:
    spec = json.load(open(f"{d}/reel.json"))
    variants = list(qa["variants"].keys())
    watch = " · ".join(f"[{'Main hook' if v == 'A' else 'Hook ' + v}]({BLOB}/{d}/render{'' if v == 'A' else '_' + v}.mp4)" for v in variants)
    hooks = "\n".join(f"> **{v}:** {spec.get('hooks', {}).get(v, '')}" for v in variants) if len(variants) > 1 else ""
    secs = qa["variants"][variants[0]].get("seconds", "?")
    parts.append(f"""---
## {rid} · {spec.get('title', '')}

<img src="{RAW}/{d}/sheet.jpg" width="100%">

▶️ **Watch:** {watch}

{('**Hook test** (each goes out as a trial reel to non-followers; the best one then posts to the main grid):' + chr(10) + hooks + chr(10)) if hooks else ''}
**Voice:** {spec.get('voice', '?')} · **Length:** {secs} s · **QA:** all checks passed ([details]({BLOB}/{d}/qa.md))

{('**Instagram music (quiet, under the voice):** [' + spec.get('audio_title', 'track') + ' · ' + spec.get('audio_artist', '') + '](' + (spec.get('audio_link') or '') + ')' + chr(10)) if spec.get('audio_id') else ''}
**Caption:**
> {spec.get('caption', '').replace(chr(10), chr(10) + '> ')}

- [ ] Approve {rid}
- [ ] Cut {rid}
""")
today = datetime.date.today().isoformat()
issue = api("POST", "/issues", {"title": f"Review {today}: {len(todo)} reel(s)", "body": "\n".join(parts), "labels": ["review"]})
for rid, _, _ in todo: state[rid] = issue["number"]
json.dump(state, open("queue/review_state.json", "w"), indent=2)
print("opened issue", issue["html_url"])
