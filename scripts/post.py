"""Post the next approved reel to @slazoo.official via the official Instagram Graph API.

Only reels listed in queue/approved.json are ever posted. William approves a reel by
having it added there; nothing else in the repo can trigger a post.
"""
import json, os, sys, time, urllib.parse, urllib.request, datetime

G = "https://graph.facebook.com/v21.0"
TOKEN = os.environ["IG_ACCESS_TOKEN"]
IG_ID = os.environ.get("IG_USER_ID", "17841475692331389")
REPO = os.environ.get("GITHUB_REPOSITORY", "Will-gentle/Slazoo-reels")
Q = "queue/approved.json"
POSTED = "queue/posted.json"

def call(method, path, **params):
    params["access_token"] = TOKEN
    data = urllib.parse.urlencode(params).encode()
    url = f"{G}/{path}"
    req = urllib.request.Request(url, data=data, method="POST") if method == "POST" else urllib.request.Request(url + "?" + data.decode())
    try:
        return json.load(urllib.request.urlopen(req, timeout=60))
    except urllib.error.HTTPError as e:
        sys.exit(f"Graph API error on {path}: {e.read().decode()[:500]}")

def load(p, default):
    return json.load(open(p)) if os.path.exists(p) else default

def main():
    queue, posted = load(Q, []), load(POSTED, [])
    done = {p["reel"] for p in posted}
    todo = [q for q in queue if q["reel"] not in done]
    if not todo:
        print("Nothing approved and unposted."); return
    item = todo[0]
    video = f"https://raw.githubusercontent.com/{REPO}/main/reels/{item['reel']}/render.mp4"
    print("Posting", item["reel"], video)
    c = call("POST", f"{IG_ID}/media", media_type="REELS", video_url=video, caption=item["caption"], share_to_feed="true")
    cid = c["id"]
    for _ in range(60):
        st = call("GET", cid, fields="status_code,status")
        if st.get("status_code") == "FINISHED": break
        if st.get("status_code") == "ERROR": sys.exit(f"Upload failed: {st}")
        time.sleep(10)
    else:
        sys.exit("Timed out waiting for Instagram to process the video")
    pub = call("POST", f"{IG_ID}/media_publish", creation_id=cid)
    link = call("GET", pub["id"], fields="permalink").get("permalink")
    posted.append({"reel": item["reel"], "media_id": pub["id"], "permalink": link,
                   "posted_at": datetime.datetime.utcnow().isoformat(timespec="seconds") + "Z",
                   **{k: v for k, v in item.items() if k not in ("reel", "caption")}})
    json.dump(posted, open(POSTED, "w"), indent=2)
    print("Posted:", link)

if __name__ == "__main__":
    main()
