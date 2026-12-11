"""Comment mining: read comments on our posted reels and keep the ones that ask a question or request
a topic, as idea candidates in ideas/comment_inbox.md (newest first, de-duplicated).
Needs the instagram_manage_comments permission on the token."""
import json, os, re, urllib.parse, urllib.request
G = "https://graph.facebook.com/v21.0"; TOKEN = os.environ["IG_ACCESS_TOKEN"]
posted = json.load(open("queue/posted.json")) if os.path.exists("queue/posted.json") else []
os.makedirs("ideas", exist_ok=True)
seen_path = "ideas/comments_seen.json"
seen = set(json.load(open(seen_path))) if os.path.exists(seen_path) else set()
ASK = re.compile(r"\?|\b(do|make|explain|next|what about|how about|can you|part 2|more on|why does|why do|how does|is it true)\b", re.I)
new, error = [], None
for p in posted:
    url = f"{G}/{p['media_id']}/comments?" + urllib.parse.urlencode({"fields": "id,text,timestamp,like_count", "limit": 100, "access_token": TOKEN})
    try:
        data = json.load(urllib.request.urlopen(url, timeout=60)).get("data", [])
    except urllib.error.HTTPError as e:
        error = e.read().decode()[:300]; break
    for c in data:
        if c["id"] in seen: continue
        seen.add(c["id"])
        if ASK.search(c.get("text", "")):
            new.append(f"- {c['timestamp'][:10]} on {p['reel']} ({c.get('like_count', 0)} likes): {c['text'].strip()}")
path = "ideas/comment_inbox.md"
old = open(path).read().split("\n", 2)[2] if os.path.exists(path) else ""
note = f"\n> Could not read comments: {error}\n> Add the instagram_manage_comments permission and regenerate the token.\n" if error else ""
open(path, "w").write("# Comment inbox: idea suggestions only. Nothing here is made unless William approves it on the slate.\n" + note + "\n" + "\n".join(new) + ("\n" if new else "") + old)
json.dump(sorted(seen), open(seen_path, "w"))
print(len(new), "new idea comments", "| error: " + error if error else "")
