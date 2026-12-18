"""Shared switches for running the accounts without William's reel reviews (William, 18 Dec 2026)."""
import json, os, urllib.request

def settings():
    return json.load(open("queue/autonomy.json")) if os.path.exists("queue/autonomy.json") else {}

def auto():
    return bool(settings().get("auto"))

def paused():
    """True if autonomy.json says paused, or the repo owner has an open issue titled 'pause'."""
    if settings().get("paused"): return True
    repo, tok = os.environ.get("GITHUB_REPOSITORY", "Will-gentle/Slazoo-reels"), os.environ.get("GITHUB_TOKEN")
    try:
        r = urllib.request.Request(f"https://api.github.com/repos/{repo}/issues?state=open&per_page=50",
                                   headers={"Authorization": f"Bearer {tok}"} if tok else {})
        owner = repo.split("/")[0].lower()
        return any(i["title"].strip().lower().startswith("pause") and i["user"]["login"].lower() == owner
                   for i in json.load(urllib.request.urlopen(r, timeout=30)) if "pull_request" not in i)
    except Exception as e:
        print("pause check failed (carrying on):", e); return False
