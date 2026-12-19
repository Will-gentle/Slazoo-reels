"""Plan a chunked render: python scripts/render_plan.py reels/<id> "A,B" 6 -> GitHub outputs comp + matrix."""
import json, math, os, sys
d, variants, chunks = sys.argv[1].rstrip("/"), sys.argv[2].split(","), int(sys.argv[3])
spec = json.load(open(f"{d}/reel.json"))
# Method 2 rule: no full render until William has approved the style frames (or the reel predates the rule)
# (William, 18 Dec 2026: Claude now runs the accounts, so with queue/autonomy.json "auto" the look check is Claude's own, not a gate)
auto = os.path.exists("queue/autonomy.json") and json.load(open("queue/autonomy.json")).get("auto")
if not (auto or spec.get("look_approved") or spec.get("test") or spec.get("legacy_look") or os.environ.get("FORCE_RENDER")):
    sys.exit(f"{d}: look not approved yet. Run the style-frames workflow and wait for 'Approve look' on the issue.")
jobs, total = [], {}
for v in variants:
    v = v.strip()
    words = json.load(open(f"{d}/words{'' if v == 'A' else '_' + v}.json"))
    n = math.ceil((words[-1]["e"] + (0.3 if spec.get("loop") else 0.35 + 1.6)) * 30)  # looped reels end right after the last word (reelMetadata)
    total[v] = n
    size = math.ceil(n / chunks)
    for i in range(chunks):
        a, b = i * size, min(n, (i + 1) * size) - 1
        if a <= b: jobs.append({"variant": v, "idx": i, "frames": f"{a}-{b}"})
out = {"comp": spec["comp"], "concurrency": str(spec.get("render_concurrency", 4)), "timeout": str(spec.get("render_timeout_ms", 180000)), "matrix": json.dumps({"include": jobs}), "variants": json.dumps([v.strip() for v in variants]), "variant_list": " ".join(v.strip() for v in variants), "frames": json.dumps(total)}
with open(os.environ.get("GITHUB_OUTPUT", "/dev/stdout"), "a") as f:
    for k, v in out.items(): f.write(f"{k}={v}\n")
