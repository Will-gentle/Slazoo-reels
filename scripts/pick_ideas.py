"""Pick the next ideas to make: random, but balanced so topics, voices and visual style families
all get comparable numbers of reels (pure random clumps, and then the stats can't separate them).

python scripts/pick_ideas.py N   -> marks N ideas in_production with an assigned voice and style family."""
import collections, json, random, sys

R = json.load(open("ideas/ideas.json"))
ideas = R["ideas"]
used = [i for i in ideas if i["status"] in ("in_production", "made", "in_review")]
topic_n = collections.Counter(i["topic"] for i in used)
voice_n = collections.Counter(i.get("voice") for i in used if i.get("voice"))
style_n = collections.Counter(i.get("style") for i in used if i.get("style"))
# which style families suit which topics (every topic has at least two options)
FIT = {  # Method 2 (from 12 Dec 2026): every reel is three.js 3D; families only change the look
    "Space": ["cinematic-3d", "studio-3d", "diorama-3d"],
    "Everyday physics": ["macro-material", "studio-3d", "diorama-3d"],
    "Maths": ["studio-3d", "macro-material", "diorama-3d"],
    "Brain and body": ["studio-3d", "macro-material", "diorama-3d"],
    "Strange science stories": ["diorama-3d", "cinematic-3d", "macro-material"],
    "Psychology": ["diorama-3d", "studio-3d", "macro-material"],
    "Biology": ["macro-material", "cinematic-3d", "diorama-3d"],
    "History": ["diorama-3d", "cinematic-3d", "macro-material"],
    "Language": ["studio-3d", "diorama-3d", "macro-material"],
}
rng = random.Random()
n = int(sys.argv[1]) if len(sys.argv) > 1 else 1
picked = []
for _ in range(n):
    pool = [i for i in ideas if i["status"] == "approved"]
    if not pool: break
    low = min(topic_n[i["topic"]] for i in pool)
    choice = rng.choice([i for i in pool if topic_n[i["topic"]] == low])
    fits = FIT.get(choice["topic"], list(R["style_families"]))
    s_low = min(style_n[s] for s in fits)
    style = rng.choice([s for s in fits if style_n[s] == s_low])
    voices = R.get("approved_voices") or list(R["voices"])  # only voices William approved (playbook 5)
    v_low = min(voice_n[v] for v in voices)
    voice = rng.choice([v for v in voices if voice_n[v] == v_low])
    choice.update(status="in_production", voice=voice, style=style)
    topic_n[choice["topic"]] += 1; style_n[style] += 1; voice_n[voice] += 1
    picked.append(choice)
json.dump(R, open("ideas/ideas.json", "w"), indent=1)
for p in picked:
    print(f'{p["id"]:>3}  {p["topic"]:<24} voice={p["voice"]:<26} style={p["style"]:<15} {p["hook"]}')
