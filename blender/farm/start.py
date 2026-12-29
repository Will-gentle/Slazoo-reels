"""Slazoo render pack bootstrap. Runs inside Blender's own Python, so nothing else needs installing.
Downloads (or updates) the repo's blender/ folder from GitHub, then hands over to blender/farm/run.py.
Only this file and the launchers live on the computer; everything else updates itself."""
import hashlib, json, os, ssl, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
REPO = "Will-gentle/slazoo-reels"
ROOT = os.path.dirname(os.path.abspath(__file__))
CODE = os.path.join(ROOT, "code")
INDEX = os.path.join(CODE, "tree.json")


def _ctx():
    c = ssl.create_default_context()      # the computer's own certificates (school and antivirus proxies add theirs here)
    try:
        import certifi                    # ships with Blender; needed on Macs, whose store Python can't read
        c.load_verify_locations(certifi.where())
    except Exception:
        pass
    return c


def get(url, timeout=120):
    r = urllib.request.Request(url, headers={"User-Agent": "slazoo-render-pack"})
    with urllib.request.urlopen(r, timeout=timeout, context=_ctx()) as f:
        return f.read()


def tree():
    """{path: git blob sha} of the whole repo right now, plus the commit it belongs to."""
    c = json.loads(get(f"https://api.github.com/repos/{REPO}/commits/main"))
    t = json.loads(get(f"https://api.github.com/repos/{REPO}/git/trees/{c['commit']['tree']['sha']}?recursive=1"))
    if t.get("truncated"): raise RuntimeError("GitHub returned a partial file list")
    return {"commit": c["sha"], "files": {e["path"]: e["sha"] for e in t["tree"] if e["type"] == "blob"}}


def no_click_freeze():
    """Windows pauses a console program when someone clicks in its window (QuickEdit). Turn that off for this window."""
    if sys.platform != "win32": return
    try:
        import ctypes
        from ctypes import wintypes
        k = ctypes.WinDLL("kernel32"); k.GetStdHandle.restype = wintypes.HANDLE
        k.GetConsoleMode.argtypes = [wintypes.HANDLE, ctypes.POINTER(wintypes.DWORD)]; k.SetConsoleMode.argtypes = [wintypes.HANDLE, wintypes.DWORD]
        h = k.GetStdHandle(wintypes.DWORD(-10)); m = wintypes.DWORD()
        if k.GetConsoleMode(h, ctypes.byref(m)): k.SetConsoleMode(h, (m.value & ~0x0040) | 0x0080)
    except Exception as e:
        print("(couldn't change the window setting:", e, ")")


def blob_sha(path):
    d = open(path, "rb").read()
    return hashlib.sha1(b"blob %d\0" % len(d) + d).hexdigest()


def sync():
    os.makedirs(CODE, exist_ok=True)
    t = tree()
    want = {p: s for p, s in t["files"].items() if p.startswith("blender/") and not p.startswith(("blender/kernel/", "blender/research"))}
    todo = [p for p, s in want.items()
            if not os.path.exists(os.path.join(CODE, *p.split("/"))) or blob_sha(os.path.join(CODE, *p.split("/"))) != s]

    def fetch(p):
        dst = os.path.join(CODE, *p.split("/")); os.makedirs(os.path.dirname(dst), exist_ok=True)
        for k in range(4):
            try:
                d = get(f"https://raw.githubusercontent.com/{REPO}/{t['commit']}/" + urllib.request.quote(p))
                if hashlib.sha1(b"blob %d\0" % len(d) + d).hexdigest() != want[p]: raise RuntimeError("bad download")
                open(dst + ".part", "wb").write(d); return
            except Exception:
                if k == 3: raise
    if todo:
        print(f"Downloading {len(todo)} scene files (first time is about 220 MB)...", flush=True)
        with ThreadPoolExecutor(8) as ex:
            for i, _ in enumerate(ex.map(fetch, todo), 1):
                if i % 20 == 0 or i == len(todo): print(f"  {i}/{len(todo)}", flush=True)
        for p in todo:      # swapped in only once everything has arrived, so scenes never mix old and new files
            dst = os.path.join(CODE, *p.split("/")); os.replace(dst + ".part", dst)
    json.dump(t, open(INDEX, "w"))
    new = os.path.join(CODE, "blender", "farm", "start.py"); me = os.path.join(ROOT, "start.py")
    if os.path.exists(new) and blob_sha(new) != blob_sha(me):      # this file updates itself too (used from the next start)
        import shutil; shutil.copyfile(new, me)
    print("Scene files are up to date.", flush=True)


if __name__ == "__main__":
    no_click_freeze()
    try:
        sync()
    except Exception as e:
        print("Could not check GitHub:", e, flush=True)
        if not os.path.exists(INDEX): print("Connect to the internet and start again."); sys.exit(1)
        print("Carrying on with the files already on this computer.", flush=True)
    sys.path.insert(0, os.path.join(CODE, "blender", "farm")); sys.path.insert(0, ROOT)
    import run
    run.main(ROOT, sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
