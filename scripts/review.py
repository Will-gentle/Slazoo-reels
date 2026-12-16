"""Open the daily review issue: every reel that passed QA and has no decision yet.

William ticks Approve or Cut under each reel (or comments `change <reel>: ...`).
review_sync.py turns those into queue/approved.json and queue/decisions.json."""
import datetime, glob, json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from gh import api, REPO

def load(p, d):
    return json.load(open(p)) if os.path.exists(p) else d

decisions = load("queue/decisions.json", {})
state = load("queue/review_state.json", {})
todo = []
for q in sorted(glob.glob("reels/*/qa.json")):
    d = os.path.dirname(q); rid = os.path.basename(d)
    qa = json.load(open(q))
    dec = decisions.get(rid, {})
    redo = dec.get("decision") == "change" and qa.get("at", "") > dec.get("at", "")  # re-made after William asked for changes
    if not qa.get("ok") or ((rid in decisions or rid in state) and not redo): continue
    if json.load(open(f"{d}/reel.json")).get("test"): continue  # pipeline tests never go to review
    todo.append((rid, d, qa))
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
