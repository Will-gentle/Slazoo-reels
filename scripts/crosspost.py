"""Cross-post a finished reel to YouTube Shorts and TikTok. Each platform runs only if its secrets exist.

YouTube (official Data API v3, resumable upload): YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN.
TikTok (official Content Posting API): TT_CLIENT_KEY, TT_CLIENT_SECRET, TT_REFRESH_TOKEN.
  TT_MODE=inbox (default): the video lands in the TikTok app's inbox as a draft; William taps Post
  (TikTok only allows public auto-posting for audited apps). TT_MODE=direct once the app is audited."""
import json, os, urllib.parse, urllib.request

def _post(url, data=None, headers=None, raw=None, method="POST"):
    body = raw if raw is not None else (json.dumps(data).encode() if isinstance(data, dict) and headers and "json" in headers.get("Content-Type", "") else urllib.parse.urlencode(data or {}).encode())
    req = urllib.request.Request(url, data=body, method=method, headers=headers or {})
    with urllib.request.urlopen(req, timeout=300) as r:
        return r, r.read()

def youtube(item, path):
    tok = json.loads(_post("https://oauth2.googleapis.com/token", {"client_id": os.environ["YT_CLIENT_ID"], "client_secret": os.environ["YT_CLIENT_SECRET"],
                                                                   "refresh_token": os.environ["YT_REFRESH_TOKEN"], "grant_type": "refresh_token"})[1])["access_token"]
    title = (item.get("title") or item["reel"])[:90] + " #Shorts"
    meta = {"snippet": {"title": title, "description": "\n\n".join(x for x in [item.get("caption", ""), item.get("credits", ""), item.get("yt_credits", ""), "More: slazoo.com"] if x),
                        "categoryId": "28", "tags": [t.strip("#") for t in item.get("caption", "").split() if t.startswith("#")][:10]},
            "status": {"privacyStatus": "public", "selfDeclaredMadeForKids": False, "containsSyntheticMedia": True}}
    size = os.path.getsize(path)
    r, _ = _post("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
                 raw=json.dumps(meta).encode(), headers={"Authorization": f"Bearer {tok}", "Content-Type": "application/json; charset=UTF-8",
                                                         "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": str(size)})
    loc = r.headers["Location"]
    _, body = _post(loc, raw=open(path, "rb").read(), headers={"Content-Type": "video/mp4", "Content-Length": str(size)}, method="PUT")
    v = json.loads(body)
    return {"youtube": f"https://youtube.com/shorts/{v['id']}", "youtube_privacy": v.get("status", {}).get("privacyStatus")}

def tiktok(item, path):
    tok = json.loads(_post("https://open.tiktokapis.com/v2/oauth/token/", {"client_key": os.environ["TT_CLIENT_KEY"], "client_secret": os.environ["TT_CLIENT_SECRET"],
                                                                         "grant_type": "refresh_token", "refresh_token": os.environ["TT_REFRESH_TOKEN"]},
                           headers={"Content-Type": "application/x-www-form-urlencoded"})[1])
    access = tok["access_token"]
    if tok.get("refresh_token") and tok["refresh_token"] != os.environ["TT_REFRESH_TOKEN"]:
        print("::warning::TikTok issued a new refresh token; update the TT_REFRESH_TOKEN secret within a year")
    size = os.path.getsize(path)
    src = {"source": "FILE_UPLOAD", "video_size": size, "chunk_size": size, "total_chunk_count": 1}
    H = {"Authorization": f"Bearer {access}", "Content-Type": "application/json; charset=UTF-8"}
    if os.environ.get("TT_MODE", "inbox") == "direct":
        body = {"post_info": {"title": (item.get("caption", "") + "\n" + item.get("credits", ""))[:2000], "privacy_level": "PUBLIC_TO_EVERYONE", "is_aigc": True}, "source_info": src}
        url = "https://open.tiktokapis.com/v2/post/publish/video/init/"
    else:
        body = {"source_info": src}; url = "https://open.tiktokapis.com/v2/post/publish/inbox/video/init/"
    init = json.loads(_post(url, body, headers=H)[1])["data"]
    _post(init["upload_url"], raw=open(path, "rb").read(), method="PUT",
          headers={"Content-Type": "video/mp4", "Content-Length": str(size), "Content-Range": f"bytes 0-{size - 1}/{size}"})
    return {"tiktok_publish_id": init["publish_id"], "tiktok_mode": os.environ.get("TT_MODE", "inbox")}

def manual_tiktok(item, path):
    """Until a TikTok app is approved, list each posted reel (download link + caption) for posting by hand."""
    repo = os.environ.get("GITHUB_REPOSITORY", "Will-gentle/Slazoo-reels")
    line = (f"## {item['reel']} · {item.get('title', '')}\n\n[Download video](https://raw.githubusercontent.com/{repo}/main/{path})\n\n"
            f"Caption:\n\n```\n{item.get('caption', '')}\n{item.get('credits', '')}\n```\n\nTip: add a trending sound at low volume in the TikTok editor.\n\n---\n\n")
    p = "queue/tiktok_manual.md"
    old = open(p).read().split("\n", 2)[2] if os.path.exists(p) else ""
    open(p, "w").write("# Ready for TikTok (newest first)\n\n" + line + old)
    return {"tiktok": "added to queue/tiktok_manual.md"}

def all_platforms(item, path):
    out = {}
    if not os.environ.get("TT_REFRESH_TOKEN"): out.update(manual_tiktok(item, path))
    for name, fn, need in (("youtube", youtube, "YT_REFRESH_TOKEN"), ("tiktok", tiktok, "TT_REFRESH_TOKEN")):
        if not os.environ.get(need):
            out.setdefault(name, "not set up"); continue
        try:
            out.update(fn(item, path))
        except Exception as e:
            body = e.read().decode()[:300] if hasattr(e, "read") else ""
            out[name] = f"error: {e} {body}"; print(f"::warning::{name} cross-post failed: {e} {body}")
    print("cross-post:", out)
    return out
