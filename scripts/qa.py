"""Automatic quality gate for one rendered reel (and each hook variant).

python scripts/qa.py reels/<id> [variant ...]

Checks, per variant video (render.mp4 for A, render_B.mp4 ...):
  speech    every scripted word is heard (word error rate from words.json vs voice text)
  frames    no black stretch >= 0.4 s, no frozen stretch >= 3 s (nothing should hold still)
  audio     integrated loudness -14 +/- 1.5 LUFS, true peak <= -0.5 dBTP
  length    15-60 s
and once per reel:
  hook      every hook variant scores >= 50 (tools/ig/hookscore.py)
  beats     tools/ig/beats.py finds no beat over 4.5 s without a note, and a loop
  human     tools/ig/detect.py verdict PASS on the script
  titles    on-screen titles <= 6 words
  facts     facts.md has source links and contains every number in the script
Writes <reel>/qa.json, <reel>/qa.md and a contact sheet per variant (sheet.jpg / sheet_B.jpg)."""
import json, os, re, subprocess, sys, difflib

def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)

ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()
def say(n):
    if n < 20: return ONES[n]
    if n < 100: return TENS[n // 10] + ("" if n % 10 == 0 else " " + ONES[n % 10])
    if n < 1000: return ONES[n // 100] + " hundred" + ("" if n % 100 == 0 else " and " + say(n % 100))
    if n < 1000000: return say(n // 1000) + " thousand" + ("" if n % 1000 == 0 else (" and " if n % 1000 < 100 else " ") + say(n % 1000))
    return str(n)
def year(n):
    # 1963 -> nineteen sixty three, 2020 -> twenty twenty, 2005 -> two thousand five
    if 2000 <= n <= 2009: return say(n)
    hi, lo = divmod(n, 100)
    return say(hi) + (" hundred" if lo == 0 else (" oh " + ONES[lo] if lo < 10 else " " + say(lo)))
def words_for_numbers(s):
    s = re.sub(r"(\d)\s?,\s?(\d{3})", r"\1\2", s)
    s = re.sub(r"\b(1[1-9]\d\d|20\d\d)\b(?!\s*(?:years|km|metres|meters|people|kg|miles))", lambda m: year(int(m.group())), s)
    s = re.sub(r"(\d+)\s*°?\s*C\b", lambda m: m.group(1) + " degrees", s)
    return re.sub(r"\d+", lambda m: say(int(m.group())), s.replace("-", " ").replace("−", " minus "))

# Whisper writes contractions out in full ("here's" -> "here is") and US spellings ("kilometres" -> "kilometers");
# those are the same spoken words, so both sides are expanded before comparing (lesson from 003, 21 Dec 2026).
CONTRACT = {"it's": "it is", "you're": "you are", "that's": "that is", "here's": "here is", "there's": "there is",
            "what's": "what is", "they're": "they are", "we're": "we are", "i'm": "i am", "you'd": "you would",
            "don't": "do not", "doesn't": "does not", "can't": "cannot", "won't": "will not", "isn't": "is not",
            "you've": "you have", "who'd": "who would", "let's": "let us"}
def _expand(s):
    s = s.lower().replace("\u2019", "'")
    s = re.sub(r"\b[a-z]+'[a-z]+\b", lambda m: CONTRACT.get(m.group(), m.group()), s)
    return re.sub(r"(\w)tres\b", r"\1ters", s)

def wer(ref, hyp):
    norm = lambda s: re.sub(r"[^a-z0-9' ]", " ", _expand(words_for_numbers(s)).replace(" and ", " ")).split()
    r, h = norm(ref), norm(hyp)
    sm = difflib.SequenceMatcher(a=r, b=h, autojunk=False)
    errors = 0
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op == "equal": continue
        if op == "replace" and i2 - i1 == j2 - j1 and all(difflib.SequenceMatcher(a=x, b=y).ratio() >= 0.8 for x, y in zip(r[i1:i2], h[j1:j2])):
            continue  # spelling variant of the same spoken word (Denis / Dennis)
        if op == "replace" and r[i1:i2] == ["a"] and h[j1:j2] == ["one"]:
            continue  # "a hundred" heard as "one hundred"
        if op == "replace" and i2 - i1 <= 2 and any(x.endswith("ies") or x.endswith("teens") for x in r[i1:i2]) and any(y in ("thousand", "hundred") for y in h[j1:j2]):
            continue  # decades: "seventeen fifties" written by Whisper as 1750s
        errors += max(i2 - i1, j2 - j1)
    return errors / max(1, len(r))

def video_checks(path, voice_text, words_path, planned_black=()):
    # planned_black: [[start, end], ...] in reel.json, for a black moment that is part of the story; anything outside it still fails
    res = {}
    dur = float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path]).stdout.strip() or 0)
    res["length"] = {"ok": 15 <= dur <= 60, "detail": f"{dur:.1f} s"}
    out = run(["ffmpeg", "-hide_banner", "-i", path, "-vf", "blackdetect=d=0.4:pix_th=0.06,freezedetect=n=0.002:d=3", "-af", "ebur128=peak=true", "-f", "null", "-"]).stderr
    blacks = re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", out)
    blacks = [(float(a), float(b)) for a, b in blacks if float(a) < dur - 2.2]  # the end card fade is allowed
    freezes = re.findall(r"freeze_start: ([\d.]+)", out)
    freezes = [float(f) for f in freezes if float(f) < dur - 2.2]
    planned = [b for b in blacks if any(p[0] - 0.1 <= b[0] and b[1] <= p[1] + 0.1 for p in planned_black)]
    blacks = [b for b in blacks if b not in planned]
    res["frames"] = {"ok": not blacks and not freezes, "detail": f"black {blacks or 'none'}{f' (planned in reel.json: {planned})' if planned else ''}, frozen from {freezes or 'none'}"}
    i = re.findall(r"I:\s+(-?[\d.]+) LUFS", out); tp = re.findall(r"Peak:\s+(-?[\d.]+) dBFS", out)
    I = float(i[-1]) if i else -99; TP = float(tp[-1]) if tp else 0
    res["audio"] = {"ok": abs(I + 14) <= 1.5 and TP <= -0.5, "detail": f"{I:.1f} LUFS, true peak {TP:.1f} dBTP"}
    if os.path.exists(words_path):
        heard = " ".join(w["w"] for w in json.load(open(words_path)))
        e = wer(voice_text, heard)
        res["speech"] = {"ok": e <= 0.06, "detail": f"word error rate {e:.1%}"}
    else:
        res["speech"] = {"ok": False, "detail": f"missing {words_path}"}
    return res, dur

def sheet(path, dur, out):
    tiles = []
    for k in range(12):
        t = 0.4 + (dur - 1.0) * k / 11
        f = f"/tmp/qa_{k}.jpg"
        run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.2f}", "-i", path, "-frames:v", "1", "-vf", "scale=270:480", f])
        tiles.append(f)
    run(["ffmpeg", "-v", "error", "-y", *sum([["-i", t] for t in tiles], []), "-filter_complex",
         "".join(f"[{i}]" for i in range(12)) + "xstack=inputs=12:layout=" + "|".join(f"{(i%6)*270}_{(i//6)*480}" for i in range(12)), "-q:v", "4", out])

def main():
    d = sys.argv[1].rstrip("/"); rid = os.path.basename(d)
    spec = json.load(open(f"{d}/reel.json"))
    vj = json.load(open(f"{d}/voice.json"))
    variants = sys.argv[2:] or ["A", *[k for k in spec.get("hooks", {}) if k != "A"]]
    script = open(f"{d}/script.txt").read()
    report = {"reel": rid, "checks": {}, "variants": {}}
    C = report["checks"]
    for v, line in spec.get("hooks", {"A": script.splitlines()[0]}).items():
        h = json.loads(run([sys.executable, "tools/ig/hookscore.py", "--hook", line, "--json"]).stdout)
        C[f"hook_{v}"] = {"ok": h["score"] >= 50 or bool(spec.get("hook_approved")), "detail": f"{h['score']:.0f} ({h['verdict']}) {line!r}" + (f"; kept: {spec['hook_approved']}" if h["score"] < 50 and spec.get("hook_approved") else "")}
    b = json.loads(run([sys.executable, "tools/ig/beats.py", f"{d}/script.txt", "--json"]).stdout)
    long_beats = [x["n"] for x in b["beats"] if x["dur"] > 4.5]
    C["beats"] = {"ok": not long_beats or spec.get("long_beats_split", False), "detail": f"beats over 4.5 s: {long_beats or 'none'}; {'; '.join(b.get('notes', [])) or 'no notes'}"}
    hm = json.loads(run([sys.executable, "tools/ig/detect.py", f"{d}/script.txt", "--json"]).stdout)
    C["human"] = {"ok": hm["verdict"] == "PASS", "detail": f"{hm['human_score']} {hm['verdict']}"}
    long_titles = [t for t in spec.get("titles", []) if len(t.split()) > 6]
    C["titles"] = {"ok": not long_titles, "detail": f"over 6 words: {long_titles or 'none'}"}
    facts = open(f"{d}/facts.md").read() if os.path.exists(f"{d}/facts.md") else ""
    nums = sorted(set(re.findall(r"\d[\d,.]*", script)))
    missing = [n for n in nums if n.rstrip(".,") not in facts]
    C["facts"] = {"ok": "http" in facts and not missing, "detail": f"sources: {facts.count('http')}, numbers not in facts.md: {missing or 'none'}"}
    for v in variants:
        sfx = "" if v == "A" else f"_{v}"
        vid = f"{d}/render{sfx}.mp4"
        if not os.path.exists(vid):
            report["variants"][v] = {"ok": False, "checks": {"video": {"ok": False, "detail": f"missing {vid}"}}}; continue
        text = vj["text"] if v == "A" else vj["text"].replace(vj["hook"], spec.get("spoken_hooks", {}).get(v) or spec["hooks"][v], 1)
        res, dur = video_checks(vid, text, f"{d}/words{sfx}.json", spec.get("planned_black", ()))
        sheet(vid, dur, f"{d}/sheet{sfx}.jpg")
        report["variants"][v] = {"ok": all(x["ok"] for x in res.values()), "checks": res, "seconds": round(dur, 1)}
    report["ok"] = all(x["ok"] for x in C.values()) and all(x["ok"] for x in report["variants"].values())
    import datetime as _dt
    report["at"] = _dt.datetime.now(_dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    json.dump(report, open(f"{d}/qa.json", "w"), indent=2)
    lines = [f"# QA {rid}: {'PASS' if report['ok'] else 'FAIL'}", ""]
    for k, x in C.items(): lines.append(f"- {'✅' if x['ok'] else '❌'} {k}: {x['detail']}")
    for v, r in report["variants"].items():
        lines.append(f"\n## Variant {v}: {'PASS' if r['ok'] else 'FAIL'}")
        for k, x in r["checks"].items(): lines.append(f"- {'✅' if x['ok'] else '❌'} {k}: {x['detail']}")
    open(f"{d}/qa.md", "w").write("\n".join(lines) + "\n")
    print("\n".join(lines))
    sys.exit(0 if report["ok"] else 1)

if __name__ == "__main__":
    main()
