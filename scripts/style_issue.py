"""Open a 'look' issue showing a reel's hero frames for William to approve before the full build.
python scripts/style_issue.py reels/<id> "intended look note"."""
import glob, json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from gh import api, REPO
d = sys.argv[1].rstrip("/"); rid = os.path.basename(d); note = sys.argv[2] if len(sys.argv) > 2 else ""
spec = json.load(open(f"{d}/reel.json"))
RAW = f"https://raw.githubusercontent.com/{REPO}/main"
frames = sorted(glob.glob(f"{d}/style/frame_*.jpg"))
imgs = "".join(f'<img src="{RAW}/{f}" width="32%"> ' for f in frames)
critic = open(f"{d}/critic.md").read().strip() if os.path.exists(f"{d}/critic.md") else ""
body = f"""## Look check · {rid} · {spec.get('title', '')}

{imgs}

**Style family:** {spec.get('style_family', '?')} · **Method:** {spec.get('method', 'remotion-3d')}
{('**Intended look:** ' + note) if note else ''}

{('<details><summary>Independent design critic</summary>' + chr(10) + chr(10) + critic + chr(10) + '</details>') if critic else ''}

These are finished-quality frames from the real scene, not mock-ups. Nothing else gets built or rendered until you approve the look.

- [ ] Approve look {rid}

To ask for changes, comment `change {rid}: what to change`.
"""
old = [i for i in api("GET", "/issues?labels=look&state=open&per_page=50") if rid in i["title"]]
for i in old: api("PATCH", f"/issues/{i['number']}", {"state": "closed"})
issue = api("POST", "/issues", {"title": f"Look check: {rid}", "body": body, "labels": ["look"]})
print("opened", issue["html_url"])
