"""Renders whatever blender/farm/queue.json lists and the repo doesn't have yet. See README.md.
 - One shot = one Blender process and always one computer, so a shot never mixes two graphics cards.
 - A PC works from the start of each reel's "order" (heaviest first), a Mac from the end (lightest first).
 - Finished frames are never redone. Closing the window costs only the frame being drawn."""
import json, os, platform, re, subprocess, sys, time, zipfile
MAC = sys.platform == "darwin"
HEARTBEAT = 60
STALL = int(os.environ.get("SLAZOO_STALL", 900))   # seconds of Blender writing nothing before it counts as frozen


class Farm:
    def __init__(self, root):
        self.root = root
        self.code = os.path.join(root, "code", "blender")
        self.queue = json.load(open(os.path.join(self.code, "farm", "queue.json")))["reels"]
        self.st_path = os.path.join(root, "status.json")
        self.st = {"computer": platform.node(), "system": "Mac" if MAC else platform.system()}
        self.repo = set()
        self.refresh(first=True)

    # ---- what the repo already has -------------------------------------------------------------
    def refresh(self, first=False):
        """What's already in the repo, and who draws what. Between shots this fetches everything again, so a shot HQ has
        moved to the other computer, or that has been delivered, isn't started. Scenes come too: a new rev never uses old code."""
        import start
        try:
            if not first: start.sync()
            t = json.load(open(start.INDEX)); q = json.load(open(os.path.join(self.code, "farm", "queue.json")))["reels"]
            self.repo, self.queue = set(t["files"]), q
        except Exception as e:
            print("  (couldn't check GitHub, using the last list:", e, ")", flush=True)

    def pieces(self):
        """Everything still to do on this computer, in this computer's order."""
        out = []
        for r in self.queue:
            order = r["order"][::-1] if MAC else r["order"]
            if "mac" in r: order = [s for s in r["order"] if (s in r["mac"]) == MAC]   # Claude has split this reel between the computers
            for s in order:
                q = r["shots"][s]
                if r.get("kind") == "stills":
                    need = [f for f in q["stills"] if f"reels/{r['reel']}/{r['dest']}/{s}_{f:04d}.jpg" not in self.repo]
                else:
                    a, b = q["frames"]
                    need = [] if f"reels/{r['reel']}/plates/{s}.mp4" in self.repo else list(range(a, b + 1))
                if need: out.append((r, s, need))
        return out

    # ---- frames on disk ------------------------------------------------------------------------
    def outdir(self, r, s): return os.path.join(self.root, "renders", r["reel"] + (f"-{r['dest']}" if r.get("kind") == "stills" else ""), s + self.rev(r, s, "-r"))
    @staticmethod
    def rev(r, s, sep): v = r["shots"][s].get("rev"); return f"{sep}{v}" if v else ""   # a redo after a scene fix never reuses old frames
    def frame(self, r, s, f): return os.path.join(self.outdir(r, s), f"{s}_{f:04d}.jpg")
    def zip_path(self, r, s): return os.path.join(self.root, "finished", f"{r['reel']}__{r['dest'] if r.get('kind') == 'stills' else 'plates'}__{s}{self.rev(r, s, '__r')}.zip")

    @staticmethod
    def good(p):
        try:
            with open(p, "rb") as f:
                if f.read(2) != b"\xff\xd8": return False
                f.seek(-2, 2); return f.read(2) == b"\xff\xd9"
        except OSError: return False

    def missing(self, r, s, need, clean=False):
        m = []
        for f in need:
            p = self.frame(r, s, f)
            if not self.good(p):
                m.append(f)
                if clean and os.path.exists(p): os.remove(p)   # half-written when the window was closed
        return m

    # ---- one Blender run -----------------------------------------------------------------------
    def blender(self, script, args, tile, tick=None):
        import bpy
        exe = os.environ.get("SLAZOO_BLENDER") or bpy.app.binary_path
        env = {**os.environ, "SLAZOO_FARM": "1", "SLAZOO_ASSETS": os.path.join(self.code, "assets")}
        if tile: env["SLAZOO_TILE"] = str(tile)
        logp = os.path.join(self.root, "log.txt")
        peak = 0; quiet = 0; size = -1; stalled = False; cpu_ok = bool(os.environ.get("SLAZOO_ALLOW_CPU"))
        with open(logp, "w", encoding="utf-8", errors="replace") as lg:
            p = subprocess.Popen([exe, "-b", "--factory-startup", "--python-exit-code", "1", "-P", os.path.join(self.code, *script.split("/")), "--", *args],
                                 stdout=lg, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, env=env)
            try:
                while p.poll() is None:
                    if not cpu_ok and "SLAZOO_DEVICE CPU" in open(logp, encoding="utf-8", errors="replace").read(200000):
                        raise SystemExit("\nBlender could not find the graphics card, so this would take days. Update the graphics driver, then start again.\n(Details are in log.txt.)")
                    peak = max(peak, gpu_mb()); self.save()
                    if tick: tick()
                    for _ in range(10):
                        if p.poll() is not None: break
                        time.sleep(0.5)
                    # counted in our own 5 s steps, so hours asleep don't look like a freeze
                    with open(logp, "rb") as f: now = f.seek(0, 2)      # Windows can report a stale size for a file that's still open
                    quiet = 0 if now != size else quiet + 5; size = now
                    if quiet >= STALL and p.poll() is None:
                        stalled = True; p.kill()
                        try: p.wait(60)
                        except subprocess.TimeoutExpired: raise SystemExit("\nBlender has frozen and won't close. Restart the computer; rendering carries on from the last frame.")
            except BaseException:
                p.kill()
                try: p.wait(20)
                except subprocess.TimeoutExpired: pass
                raise
        log = open(logp, encoding="utf-8", errors="replace").read()
        dev = re.search(r"SLAZOO_DEVICE (.*)", log)
        self.st["device"] = dev.group(1).strip() if dev else "?"
        self.st["gpu_mb_peak"] = max(peak, self.st.get("gpu_mb_peak", 0))
        return (p.returncode or 1) if stalled else p.returncode, log + ("\nSLAZOO_STALLED" if stalled else "")

    def run_tiles(self, r, script, args, on_fail=lambda: None, tick=None):
        """Full quality always. If the card runs out of memory, draw the same picture in smaller tiles."""
        tiles = [None, 1024, 512]; i = tiles.index(self.st.get("tile")) if self.st.get("tile") in tiles else 0
        retried = False; stalls = 0
        while True:
            code, log = self.blender(script, args, tiles[i], tick)
            if code == 0: return True, log
            if log.endswith("SLAZOO_STALLED") and stalls < 5:
                on_fail(); stalls += 1; self.st["restarts_after_freeze"] = self.st.get("restarts_after_freeze", 0) + 1
                print("\n  Blender froze, so it's being restarted from the last frame.", flush=True); continue
            on_fail()
            if re.search(r"out of (GPU |CUDA |OptiX )?memory|OUT_OF_MEMORY|OutOfMemory|Insufficient Memory", log, re.I) and i + 1 < len(tiles):
                i += 1; self.st["tile"] = tiles[i]; print(f"\n  Not enough graphics memory: same quality, smaller tiles ({tiles[i]}).", flush=True); continue
            if not retried: retried = True; print("\n  Blender stopped early, trying again.", flush=True); continue
            return False, log

    def save(self):
        self.st["heartbeat"] = time.time(); tmp = self.st_path + ".tmp"
        try: json.dump(self.st, open(tmp, "w"), indent=1); os.replace(tmp, self.st_path)
        except OSError: pass   # being read by another program

    # ---- modes ---------------------------------------------------------------------------------
    def test(self, redo=True, skip=()):
        """One full-quality frame of each waiting shot in the first reel's "tests": checks look, speed and memory."""
        todo = self.pieces()
        if not todo: print("\nNothing is waiting to be rendered."); return
        r = todo[0][0]; out = os.path.join(self.root, "test"); waiting = {y for x, y, _ in todo if x is r}
        tests = [t for t in r.get("tests", []) if t[0] in waiting and (r["reel"], t[0]) not in skip and (redo or not self.good(os.path.join(out, f"{t[0]}_{t[1]:04d}.jpg")))]
        if not tests:
            if redo: print("\nNo test frames are set for this reel.")
            return
        print(f"\n{r['reel']}: {len(tests)} test frames at full quality. This takes a few minutes...", flush=True)
        res = {}; self.st["test"] = {"reel": r["reel"], "running": True, "frames": res}
        for s, f in tests:
            p = os.path.join(out, f"{s}_{f:04d}.jpg")
            if os.path.exists(p): os.remove(p)
            ok, log = self.run_tiles(r, r["script"], [s, out, f"still={f}", *extra()])
            ok = ok and self.good(p); res[s] = {"frame": f, "ok": ok, "seconds": round(render_seconds(log), 1)}; self.save()
            print(f"  {s} frame {f}: " + (f"{res[s]['seconds']:.0f} s" if ok else "FAILED"), flush=True)
            if not ok: os.replace(os.path.join(self.root, "log.txt"), os.path.join(self.root, f"log_failed_{s}.txt"))
        good = {s: v["seconds"] for s, v in res.items() if v["ok"]}
        unit = sum(v / r["shots"][s].get("cost", 1) for s, v in good.items()) / len(good) if good else 0
        left = sum(len(self.missing(x, y, n)) * (good[y] if x is r and y in good else x["shots"][y].get("cost", 1) * unit) for x, y, n in todo)
        self.st["test"].update(running=False, ok=len(good) == len(tests), hours_left_estimate=round(left / 3600, 1)); self.save()
        print(f"\nDone on {self.st['device']}." + (f" Graphics memory used: {self.st['gpu_mb_peak'] / 1024:.1f} GB." if self.st["gpu_mb_peak"] else ""))
        print("Something failed: tell Claude, who can read the log." if len(good) < len(tests) else f"Everything waiting would take this computer about {left / 3600:.1f} hours.")
        print("The pictures are in the 'test' folder. " + ("Tell Claude the test is done." if redo else "Claude can look at them while the full render carries on."), flush=True)

    def scene_version(self, r):
        """Changes whenever this reel's scene code (or the shared code) changes."""
        import hashlib, start
        try: files = json.load(open(start.INDEX))["files"]
        except Exception: return ""
        top = "blender/" + r["script"].split("/")[0] + "/"
        return hashlib.sha1("".join(v for k, v in sorted(files.items()) if k.startswith(top) or k == "blender/lib.py").encode()).hexdigest()[:12]

    def auto(self):
        """One pass of the automatic loop: draw what's waiting. A shot that failed is left alone until Claude changes its scene."""
        path = os.path.join(self.root, "auto_failed.json")
        try: old = json.load(open(path))
        except Exception: old = {}
        self.st["last_check"] = time.time()
        if MAC and not on_mains():
            self.st["waiting_for"] = "charger"; print("The Mac is on battery. Rendering starts when it's plugged in."); return
        ver = {r["reel"]: self.scene_version(r) for r in self.queue}
        failed = self.go({(r["reel"], s) for r in self.queue for s in r["order"] if old.get(f"{r['reel']}/{s}") == ver[r["reel"]]})
        for r in self.queue: ver.setdefault(r["reel"], self.scene_version(r))      # reels that arrived during the pass
        json.dump({f"{a}/{b}": ver[a] for a, b in failed if a in ver}, open(path, "w"))
        self.st["failed_shots"] = sorted(f"{a}/{b}" for a, b in failed)

    def go(self, failed=()):
        failed = set(failed)
        tested = set()
        fresh = True      # start.py has just synced
        while True:
            if not fresh: self.refresh()
            fresh = False
            todo = [x for x in self.pieces() if (x[0]["reel"], x[1]) not in failed and not os.path.exists(self.zip_path(x[0], x[1]))]
            if not todo: break
            if todo[0][0]["reel"] not in tested:      # check frames first, so a bad shot is spotted before its hours are spent
                tested.add(todo[0][0]["reel"]); self.test(redo=False, skip=failed)
            r, s, need = todo[0]; out = self.outdir(r, s); os.makedirs(out, exist_ok=True)
            miss = self.missing(r, s, need, clean=True)
            print(f"\n{r['reel']}  {s}: {len(miss)} of {len(need)} frames to draw ({len(todo)} shots left)", flush=True)
            if miss:
                t0 = time.time(); n0 = len(miss); first = {}
                self.st["now"] = {"reel": r["reel"], "shot": s, "total": len(need)}

                def tick():
                    left = len(self.missing(r, s, need)); done = n0 - left
                    if done and "t" not in first: first.update(t=time.time(), n=done)
                    msg = f"  {len(need) - left}/{len(need)} frames"
                    if first and done > first["n"]:
                        per = (time.time() - first["t"]) / (done - first["n"]); msg += f", {per:.0f} s each, about {left * per / 60:.0f} min left in this shot"
                        self.st["now"]["seconds_per_frame"] = round(per, 1)
                    self.st["now"]["done"] = len(need) - left
                    print("\r" + msg.ljust(76), end="", flush=True)

                def drop_last():
                    fs = [p for p in (self.frame(r, s, f) for f in miss) if os.path.exists(p)]
                    if fs: os.remove(max(fs, key=os.path.getmtime))
                ok = True
                if r.get("kind") == "stills":
                    for f in miss: ok = self.run_tiles(r, r["script"], [s, out, f"still={f}", *extra()], drop_last, tick)[0] and ok
                else:
                    ok = self.run_tiles(r, r["script"], [s, out, *extra()], drop_last, tick)[0]
                tick(); print(f"\n  {(time.time() - t0) / 60:.0f} min", flush=True)
                if not ok or self.missing(r, s, need):
                    failed.add((r["reel"], s)); self.st.setdefault("failed", []).append(s); self.save()
                    os.replace(os.path.join(self.root, "log.txt"), os.path.join(self.root, f"log_failed_{s}.txt"))
                    print("  This shot had a problem. Moving on; Claude can read the log."); continue
            z = self.zip_path(r, s); os.makedirs(os.path.dirname(z), exist_ok=True)
            with zipfile.ZipFile(z + ".part", "w", zipfile.ZIP_STORED) as zf:
                for f in need: zf.write(self.frame(r, s, f), f"{s}_{f:04d}.jpg")
            os.replace(z + ".part", z); self.st.setdefault("finished", []).append(os.path.basename(z)); self.save()
            print("  Finished:", os.path.basename(z), flush=True)
        self.st.pop("now", None); self.save()
        print("\nNothing left for this computer to draw." if not failed else f"\nStopped with problems in: {', '.join(s for _, s in sorted(failed))}.")
        zs = os.listdir(os.path.join(self.root, "finished")) if os.path.isdir(os.path.join(self.root, "finished")) else []
        if zs: print("Finished shots are in the 'finished' folder. Tell Claude, in a chat on this computer, to collect them.")
        return failed

    def status(self):
        for r, s, need in self.pieces():
            d = len(need) - len(self.missing(r, s, need))
            print(f"  {r['reel']}  {s}: {d}/{len(need)} frames here" + ("  (finished, waiting to be collected)" if os.path.exists(self.zip_path(r, s)) else ""))
        if not self.pieces(): print("  Nothing is waiting to be rendered.")


def extra(): return os.environ.get("SLAZOO_EXTRA", "").split()


def render_seconds(log):
    """Seconds spent drawing (scene building left out), from the stamps lib.py prints."""
    t = {k: float(v) for k, v in re.findall(r"SLAZOO_RENDER_(START|END) ([\d.]+)", log)}
    return max(0.1, t["END"] - t["START"]) if len(t) == 2 else 0.1


def gpu_mb():
    if MAC: return 0
    try:
        o = subprocess.run(["nvidia-smi", "--query-gpu=memory.used", "--format=csv,noheader,nounits"], capture_output=True, text=True, timeout=5)
        return max(int(x) for x in o.stdout.split())
    except Exception: return 0


def on_mains():
    try: return "AC Power" in subprocess.run(["pmset", "-g", "batt"], capture_output=True, text=True, timeout=10).stdout
    except Exception: return True


def keep_awake():
    if sys.platform == "win32":
        import ctypes
        ctypes.windll.kernel32.SetThreadExecutionState(0x80000000 | 0x00000001)   # until this window closes


def main(root, args):
    mode = args[0] if args else "go"
    fm = Farm(root)
    if mode == "status": fm.status(); return
    try: other = time.time() - json.load(open(fm.st_path))["heartbeat"] < HEARTBEAT
    except Exception: other = False
    if other: print("\nA render is already running on this computer (or was closed under a minute ago). Wait a minute and try again."); return
    keep_awake()
    try: getattr(fm, mode)()
    except KeyboardInterrupt: print("\nStopped. Start it again any time and it carries on from here.")
    except SystemExit as e: fm.st["problem"] = str(e).strip(); raise
    finally:
        fm.st["heartbeat"] = 0
        try: json.dump(fm.st, open(fm.st_path, "w"), indent=1)
        except OSError: pass
