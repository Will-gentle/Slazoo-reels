"""Chatterbox voiceover on a plain CPU (GitHub runner), for when Kaggle is stuck or off limits.
python voice/cpu.py <reel> <chatterbox_default|chatterbox_deep>
Same model, settings, sentence-by-sentence takes and Whisper check as voice/engine.py, only on the CPU.
Writes reels/<reel>/voice.wav and records the voice actually used in voice.json and reel.json."""
import ast, json, os, sys
import soundfile as sf
reel, voice = sys.argv[1:3]
tree = ast.parse(open("voice/engine.py").read())
def const(name):
    return next(ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.Assign) and getattr(n.targets[0], "id", "") == name)
VOICES, VERIFY, CODE = const("VOICES"), const("VERIFY"), const("ISO_CODE")["chatterbox"]
kind, ref, opts = VOICES[voice]
assert kind == "chatterbox", f"{voice} needs a GPU; only the chatterbox voices run here"
d = f"reels/{reel}"
assert not os.path.exists(f"{d}/voice.wav"), "voice.wav already exists"
vj, rj = json.load(open(f"{d}/voice.json")), json.load(open(f"{d}/reel.json"))
os.makedirs("/tmp/cpu", exist_ok=True)
REFS = {}
if ref == "ref_maya":
    a, sr = sf.read("reels/001-sun-vanished/voice.wav"); REFS[ref] = "/tmp/cpu/ref_maya.wav"; sf.write(REFS[ref], a[: int(sr * 9.2)], sr)
ns = {"OUT": "/tmp/cpu", "REFS": REFS, "JOBS": [{"id": reel, "text": vj["text"], "ref": ref, "opts": opts}]}
exec(VERIFY + CODE.replace('device="cuda"', 'device="cpu"'), ns)
a, sr = sf.read(f"/tmp/cpu/{reel}.wav"); print("seconds:", round(len(a) / sr, 1))
sf.write(f"{d}/voice.wav", a, sr, subtype="PCM_16")
if vj["voice"] != voice:
    rj["voice_planned"] = vj["voice"]
vj["voice"] = rj["voice"] = voice
json.dump(vj, open(f"{d}/voice.json", "w"), indent=1, ensure_ascii=False)
json.dump(rj, open(f"{d}/reel.json", "w"), indent=1, ensure_ascii=False)
