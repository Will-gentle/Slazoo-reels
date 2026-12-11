"""Compare reel performance by voice, method and topic, and say whether a gap is real or luck.

Uses the latest snapshot per reel at >= 24 h live. For each variable, compares each group's
median against the rest with a permutation test (10,000 shuffles). Writes stats/report.md."""
import csv, random, statistics as st, collections, sys

rows = list(csv.DictReader(open("stats/snapshots.csv"))) if len(sys.argv) < 2 else list(csv.DictReader(open(sys.argv[1])))
latest = {}
for r in rows:
    if float(r["hours_live"] or 0) < 24 or r.get("kind", "main") != "main": continue
    if r["reel"] not in latest or r["taken_at"] > latest[r["reel"]]["taken_at"]: latest[r["reel"]] = r
reels = list(latest.values())
num = lambda r, k: float(r[k] or 0)
out = [f"# Reel performance report\n\n{len(reels)} reels with at least 24 h of data.\n"]
def perm_p(a, b, n=10000):
    obs = abs(st.median(a) - st.median(b)); pool = a + b; hits = 0
    for _ in range(n):
        random.shuffle(pool); x, y = pool[:len(a)], pool[len(a):]
        if abs(st.median(x) - st.median(y)) >= obs: hits += 1
    return hits / n
for var in ("voice", "style", "topic", "method"):
    groups = collections.defaultdict(list)
    for r in reels: groups[r.get(var) or "?"].append(r)
    if len(groups) < 2: continue
    out.append(f"\n## By {var}\n\n| {var} | reels | median views | median likes | median shares | vs the rest (p) | verdict |\n|---|---|---|---|---|---|---|")
    for g, rs in sorted(groups.items(), key=lambda kv: -st.median([num(r, 'views') for r in kv[1]])):
        rest = [num(r, "views") for r in reels if (r.get(var) or "?") != g]
        v = [num(r, "views") for r in rs]
        p = perm_p(v, rest) if len(v) >= 2 and len(rest) >= 2 else None
        verdict = "too few reels" if p is None or len(v) < 4 else ("likely real" if p < 0.05 else "could be luck")
        out.append(f"| {g} | {len(rs)} | {st.median(v):.0f} | {st.median([num(r,'likes') for r in rs]):.0f} | {st.median([num(r,'shares') for r in rs]):.0f} | {'-' if p is None else f'{p:.3f}'} | {verdict} |")
open("stats/report.md", "w").write("\n".join(out) + "\n")
print("\n".join(out))
