"""Checks the Instagram token and Kaggle credentials without printing any secret."""
import json, os, sys, urllib.request, urllib.parse

API = "https://graph.facebook.com/v27.0"
ok = True

def get(path, **params):
    params["access_token"] = os.environ["IG_ACCESS_TOKEN"]
    url = f"{API}/{path}?{urllib.parse.urlencode(params)}"
    with urllib.request.urlopen(url, timeout=30) as r:
        return json.load(r)

# Instagram / Facebook
try:
    tok = os.environ.get("IG_ACCESS_TOKEN", "")
    if not tok:
        raise RuntimeError("IG_ACCESS_TOKEN secret is missing")
    pages = get("me/accounts", fields="name,instagram_business_account{id,username,followers_count,media_count}")
    found = False
    for p in pages.get("data", []):
        ig = p.get("instagram_business_account")
        print(f"Facebook Page: {p['name']}")
        if ig:
            found = True
            print(f"  Instagram: @{ig.get('username')}  id={ig['id']}  followers={ig.get('followers_count')}  posts={ig.get('media_count')}")
            lim = get(f"{ig['id']}/content_publishing_limit", fields="quota_usage,config")
            print(f"  Publishing quota: {json.dumps(lim.get('data'))}")
    perms = get("me/permissions")
    granted = sorted(x["permission"] for x in perms.get("data", []) if x.get("status") == "granted")
    print("Granted permissions:", ", ".join(granted))
    if not found:
        ok = False
        print("PROBLEM: no Instagram account linked to any Page this token can see")
except urllib.error.HTTPError as e:
    ok = False
    body = e.read().decode()
    print("PROBLEM (Instagram):", e.code, json.loads(body).get("error", {}).get("message", "")[:300])
except Exception as e:
    ok = False
    print("PROBLEM (Instagram):", str(e)[:300])

# Kaggle
try:
    import subprocess
    r = subprocess.run(["kaggle", "kernels", "list", "--mine", "--page-size", "1"], capture_output=True, text=True, timeout=120)
    print("Kaggle:", "OK" if r.returncode == 0 else "PROBLEM: " + (r.stderr or r.stdout)[-300:])
    ok = ok and r.returncode == 0
except Exception as e:
    ok = False
    print("PROBLEM (Kaggle):", str(e)[:300])

sys.exit(0 if ok else 1)
