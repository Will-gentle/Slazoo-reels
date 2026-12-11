"""Tiny GitHub REST helper for the workflows (uses GITHUB_TOKEN)."""
import json, os, urllib.request
REPO = os.environ.get("GITHUB_REPOSITORY", "Will-gentle/Slazoo-reels")
def api(method, path, body=None):
    req = urllib.request.Request(f"https://api.github.com/repos/{REPO}{path}", method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": f"Bearer {os.environ['GITHUB_TOKEN']}", "Accept": "application/vnd.github+json",
                                          "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        txt = r.read().decode()
        return json.loads(txt) if txt else {}
