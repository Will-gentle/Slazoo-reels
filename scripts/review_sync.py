"""Apply William's review decisions (issue checkboxes and `change` comments) to the queue.
Only acts on edits/comments made by the repository owner."""
import datetime, json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from gh import api

ev = json.load(open(os.environ["GITHUB_EVENT_PATH"]))
owner = ev["repository"]["owner"]["login"]
if ev["sender"]["login"] != owner:
    print("ignored: not the owner"); sys.exit(0)
issue = ev["issue"]
labels = [l["name"] for l in issue.get("labels", [])]
if "review" not in labels and "look" not in labels:
    print("not a review or look issue"); sys.exit(0)

def load(p, d):
    return json.load(open(p)) if os.path.exists(p) else d
decisions = load("queue/decisions.json", {}); approved = load("queue/approved.json", []); changes = load("queue/changes.json", [])
now = datetime.datetime.utcnow().isoformat(timespec="seconds") + "Z"
done = []

if "look" in labels:
    # style-frame approval (Method 2): unlocks the full build and render for that reel
    looks = load("queue/looks.json", {})
    for rid in re.findall(r"- \[[xX]\] Approve look ([\w-]+)", issue["body"] or ""):
        if looks.get(rid, {}).get("decision") == "approve": continue
        looks[rid] = {"decision": "approve", "at": now, "issue": issue["number"]}
        spec = json.load(open(f"reels/{rid}/reel.json")); spec["look_approved"] = True
        json.dump(spec, open(f"reels/{rid}/reel.json", "w"), indent=2, ensure_ascii=False)
        done.append(f"look approved for {rid}")
    if ev.get("comment"):
        for rid, note in re.findall(r"change ([\w-]+)\s*:\s*(.+)", ev["comment"]["body"], flags=re.I):
            looks[rid] = {"decision": "change", "at": now, "issue": issue["number"], "note": note.strip()}
            changes.append({"reel": rid, "note": note.strip(), "at": now, "issue": issue["number"], "stage": "look"})
            done.append(f"noted look changes for {rid}")
    json.dump(looks, open("queue/looks.json", "w"), indent=2)
    json.dump(changes, open("queue/changes.json", "w"), indent=2)
    if done: api("POST", f"/issues/{issue['number']}/comments", {"body": "Got it: " + ", ".join(done) + "."})
    if all(looks.get(r, {}).get("decision") == "approve" for r in re.findall(r"- \[[ xX]\] Approve look ([\w-]+)", issue["body"] or "")):
        api("PATCH", f"/issues/{issue['number']}", {"state": "closed"})
    print(done); sys.exit(0)

for verb, rid in re.findall(r"- \[[xX]\] (Approve|Cut) ([\w-]+)", issue["body"] or ""):
    if decisions.get(rid, {}).get("decision") in ("approve", "cut"): continue
    if verb == "Approve" and re.search(rf"- \[[xX]\] Cut {re.escape(rid)}\b", issue["body"]):
        continue  # both ticked: wait for William to untick one
    decisions[rid] = {"decision": verb.lower(), "at": now, "issue": issue["number"]}
    if verb == "Approve":
        spec = json.load(open(f"reels/{rid}/reel.json"))
        qa = json.load(open(f"reels/{rid}/qa.json"))
        approved.append({"reel": rid, "title": spec.get("title", ""), "caption": spec.get("caption", ""), "credits": spec.get("credits", ""),
                         "variants": list(qa["variants"].keys()), "cover_s": spec.get("cover_s"), "voice": spec.get("voice", ""),
                         "method": spec.get("method", ""), "topic": spec.get("topic", ""), "ai_label": spec.get("ai_label", True),
                         "style_family": spec.get("style_family", ""), "idea": spec.get("idea"), "ig_audio": spec.get("ig_audio", False),
                         **{k: spec[k] for k in ("audio_id", "audio_title", "audio_artist", "audio_lufs") if spec.get(k)}})
    done.append(f"{verb.lower()}d {rid}" if verb == "Cut" else f"approved {rid}")

if ev.get("comment"):
    for rid, note in re.findall(r"change ([\w-]+)\s*:\s*(.+)", ev["comment"]["body"], flags=re.I):
        decisions[rid] = {"decision": "change", "at": now, "issue": issue["number"], "note": note.strip()}
        changes.append({"reel": rid, "note": note.strip(), "at": now, "issue": issue["number"]})
        done.append(f"noted changes for {rid}")

json.dump(decisions, open("queue/decisions.json", "w"), indent=2)
json.dump(approved, open("queue/approved.json", "w"), indent=2)
json.dump(changes, open("queue/changes.json", "w"), indent=2)
if done:
    api("POST", f"/issues/{issue['number']}/comments", {"body": "Got it: " + ", ".join(done) + "."})
ids = re.findall(r"- \[[ xX]\] Approve ([\w-]+)", issue["body"] or "")
if ids and all(i in decisions for i in ids):
    api("PATCH", f"/issues/{issue['number']}", {"state": "closed"})
print(done)
