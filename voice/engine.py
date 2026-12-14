# Voice engine: runs on a Kaggle GPU. JOBS is injected above this line by the workflow.
import os, sys, json, subprocess, traceback
OUT = "/kaggle/working"
def pip(*p): subprocess.run([sys.executable, "-m", "pip", "install", "-q", *p], check=True)
VOICES = {
  "qwen_ryan_deadpan": ("qwen_custom", "Ryan", "Fast, confident, deadpan narrator, like a viral short-video voiceover."),
  "qwen_design_deep_deadpan": ("qwen_design", None, "Male, late 30s, American, deep low voice, fast pace, completely deadpan and matter-of-fact, viral short-video narrator, crisp diction."),
  "qwen_design_british_story": ("qwen_design", None, "Young British male, early 20s, warm and curious storyteller, energetic but natural, clear diction, medium-fast pace."),
  "maya_deep_deadpan": ("maya", None, "Male, 30s, American accent, deep low-pitched voice, fast pacing, deadpan and matter-of-fact narrator, crisp diction"),
  "maya_female_energetic": ("maya", None, "Female, 20s, American accent, energetic and bright short-video narrator, fast pacing, clear diction"),
  # round-2 voices (William liked 11, 12, 14, 17, 18, 19, 21, 22); each model runs in its own venv
  "chatterbox_default": ("chatterbox", None, None),
  "chatterbox_deep": ("chatterbox", "ref_maya", {"exaggeration": 0.45, "cfg_weight": 0.35}),
  "chatterbox_turbo_deep": ("chatterbox_turbo", "ref_maya", None),
  "indextts2_deep": ("indextts2", "ref_maya", None),
  "indextts2_british": ("indextts2", "ref_british", None),
  "orpheus_dan": ("orpheus", "dan", None),
  "orpheus_zac": ("orpheus", "zac", None),
  "orpheus_tara": ("orpheus", "tara", None),
}
ISOLATED = {"chatterbox", "chatterbox_turbo", "indextts2", "orpheus"}
_m = {}
def qwen(kind, spk, ins, text):
    import torch
    from qwen_tts import Qwen3TTSModel
    name = {"qwen_custom": "Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice", "qwen_design": "Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign"}[kind]
    if name not in _m:
        _m.clear(); torch.cuda.empty_cache()
        _m[name] = Qwen3TTSModel.from_pretrained(name, device_map="cuda:0", dtype=torch.float32, attn_implementation="sdpa")
    m = _m[name]
    torch.manual_seed(7)
    if kind == "qwen_custom":
        w, sr = m.generate_custom_voice(text=text, language="English", speaker=spk, instruct=ins)
    else:
        w, sr = m.generate_voice_design(text=text, language="English", instruct=ins)
    return w[0], sr
def maya(desc, text):
    parts = []
    for sent in sentences(text):
        a, sr = best_of(lambda t, seed: maya_one(desc, t, seed), sent)
        parts += [np.asarray(a, dtype='float32'), np.zeros(int(sr * pause(sent)), dtype='float32')]
    return np.concatenate(parts), 24000
def maya_one(desc, text, seed=7):
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer
    from snac import SNAC
    if "maya" not in _m:
        _m.clear(); torch.cuda.empty_cache()
        tok = AutoTokenizer.from_pretrained("maya-research/maya1", trust_remote_code=True)
        model = AutoModelForCausalLM.from_pretrained("maya-research/maya1", torch_dtype=torch.float32, device_map="auto", trust_remote_code=True)
        snac = SNAC.from_pretrained("hubertsiuzdak/snac_24khz").eval().to("cuda")
        _m["maya"] = (tok, model, snac)
    tok, model, snac = _m["maya"]
    CODE_START, CODE_END, OFFSET = 128257, 128258, 128266
    SOH, EOH, SOA, BOS, EOT = 128259, 128260, 128261, 128000, 128009
    prompt = (tok.decode([SOH]) + tok.decode([BOS]) + f'<description="{desc}"> {text}' + tok.decode([EOT])
              + tok.decode([EOH]) + tok.decode([SOA]) + tok.decode([CODE_START]))
    ids = tok(prompt, return_tensors="pt", add_special_tokens=False).to(model.device)
    torch.manual_seed(seed)
    with torch.inference_mode():
        out = model.generate(**ids, max_new_tokens=2500, min_new_tokens=28, do_sample=True, temperature=0.4,
                             top_p=0.9, repetition_penalty=1.1, eos_token_id=CODE_END)
    codes = []
    for t in out[0, ids["input_ids"].shape[1]:].tolist():
        if t == CODE_END: break
        if OFFSET <= t <= 156937: codes.append(t)
    n = len(codes) // 7 * 7; l1, l2, l3 = [], [], []
    for i in range(0, n, 7):
        s = [(c - OFFSET) % 4096 for c in codes[i:i + 7]]
        l1.append(s[0]); l2 += [s[1], s[4]]; l3 += [s[2], s[3], s[5], s[6]]
    q = [torch.tensor(x, dtype=torch.long, device="cuda").unsqueeze(0) for x in (l1, l2, l3)]
    with torch.inference_mode():
        audio = snac.decode(q).squeeze().float().cpu().numpy()
    return audio[2048:], 24000
def words(path):
    from faster_whisper import WhisperModel
    if "whisper" not in _m:
        _m["whisper"] = WhisperModel("large-v3", device="cuda", compute_type="float16")
    # decode ourselves (16 kHz mono float32) so faster-whisper never touches Kaggle's old PyAV
    import soundfile as sf, numpy as np
    from scipy.signal import resample_poly
    a, sr = sf.read(path, dtype="float32")
    if a.ndim > 1: a = a.mean(axis=1)
    from math import gcd
    g = gcd(16000, sr); a = resample_poly(a, 16000 // g, sr // g).astype("float32")
    segs, _ = _m["whisper"].transcribe(a, language="en", word_timestamps=True, vad_filter=False)
    return [{"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3)} for s in segs for w in s.words]

# ---------- models that need their own Python environment ----------
import textwrap, urllib.request
W = "/tmp/iso"; os.makedirs(W, exist_ok=True)
RAW = "https://raw.githubusercontent.com/Will-gentle/Slazoo-reels/main/"
TORCH26 = "torch==2.6.0 torchaudio==2.6.0 --index-url https://download.pytorch.org/whl/cu124"
def sh(cmd, cwd=None, timeout=3000):
    print("$", cmd, flush=True)
    r = subprocess.run(cmd, shell=True, cwd=cwd, timeout=timeout, capture_output=True, text=True)
    print((r.stdout + r.stderr)[-2500:], flush=True)
    if r.returncode: raise RuntimeError((r.stdout + r.stderr)[-600:])
def refs():
    import soundfile as sf
    out = {}
    for name, path, secs in (("ref_maya", "reels/001-sun-vanished/voice.wav", 9.2), ("ref_british", "audition/output/qwen_design_british_story.wav", 9.5)):
        f = f"{W}/{name}.wav"
        if not os.path.exists(f):
            urllib.request.urlretrieve(RAW + path, f + ".full.wav")
            a, sr = sf.read(f + ".full.wav"); sf.write(f, a[: int(sr * secs)], sr)
        out[name] = f
    return out
VERIFY = r"""
import re as _re, numpy as _np
_wm = []
def _norm(x):
    x = x.lower().replace("-", " ")
    return _re.sub(r"[^a-z0-9 ]", "", x).split()
def check(audio, sr, text):
    # transcribe one sentence on CPU and score how many script words came back (0..1), plus a length guard
    from faster_whisper import WhisperModel
    if not _wm: _wm.append(WhisperModel("small.en", device="cpu", compute_type="int8"))
    a = _np.asarray(audio, dtype="float32").squeeze()
    if sr != 16000:
        import scipy.signal as _ss; a = _ss.resample_poly(a, 16000, sr).astype("float32")
    segs, _ = _wm[0].transcribe(a, language="en", beam_size=1, vad_filter=False)
    heard = _norm(" ".join(s.text for s in segs)); want = _norm(text)
    nums = {"0":"zero","1":"one","2":"two","3":"three","4":"four","5":"five","6":"six","7":"seven","8":"eight","9":"nine"}
    hit = sum(1 for w in want if w in heard or nums.get(w, "#") in heard)
    extra = max(0, len(heard) - len(want) - 2)
    secs = len(a) / 16000; exp = 0.065 * len(text) + 0.25
    ok_len = 0.45 * exp < secs < 1.7 * exp + 0.6
    return (hit / max(1, len(want))) - 0.15 * extra - (0 if ok_len else 0.5)
def best_of(gen, text, tries=4):
    # generate a sentence up to `tries` times with different seeds, keep the best-scoring take
    best = None
    for k in range(tries):
        a, sr = gen(text, 7 + k * 101)
        sc = check(a, sr, text)
        if best is None or sc > best[0]: best = (sc, a, sr)
        if sc >= 0.97: break
    print(f"  [{best[0]:.2f}] {text[:60]}")
    return best[1], best[2]
def pause(sent):
    # natural gap after a sentence: longer after short punchy lines and questions
    n = len(sent.split())
    return 0.42 if n <= 3 or sent.rstrip().endswith("?") else 0.27
def sentences(text):
    return [x for x in _re.split(r"(?<=[.?!:])\s+", text) if x.strip()]
"""
exec(VERIFY)
ISO_CODE = {
"chatterbox": """
import re, torch, torchaudio as ta
from chatterbox.tts import ChatterboxTTS
m = ChatterboxTTS.from_pretrained(device="cuda")
for j in JOBS:
    kw = dict(audio_prompt_path=REFS[j["ref"]], **(j["opts"] or {})) if j["ref"] else {}
    parts = []
    def gen(t, seed):
        torch.manual_seed(seed); return m.generate(t, **kw).squeeze().cpu().numpy(), m.sr
    for sent in sentences(j["text"]):   # sentence by sentence (Chatterbox is built for short clips), each take checked by Whisper
        a, _ = best_of(gen, sent); parts += [torch.tensor(a).unsqueeze(0), torch.zeros(1, int(m.sr * pause(sent)))]
    ta.save(f"{OUT}/{j['id']}.wav", torch.cat(parts, dim=1), m.sr)
""",
"chatterbox_turbo": """
import re, torch, torchaudio as ta
from chatterbox.tts_turbo import ChatterboxTurboTTS
m = ChatterboxTurboTTS.from_pretrained(device="cuda")
for j in JOBS:
    parts = []
    def gen(t, seed):
        torch.manual_seed(seed); return m.generate(t, audio_prompt_path=REFS[j["ref"]]).squeeze().cpu().numpy(), m.sr
    for sent in sentences(j["text"]):
        a, _ = best_of(gen, sent); parts += [torch.tensor(a).unsqueeze(0), torch.zeros(1, int(m.sr * pause(sent)))]
    ta.save(f"{OUT}/{j['id']}.wav", torch.cat(parts, dim=1), m.sr)
""",
"orpheus": """
import torch, soundfile as sf
from transformers import AutoModelForCausalLM, AutoTokenizer
from snac import SNAC
name = "unsloth/orpheus-3b-0.1-ft"
tok = AutoTokenizer.from_pretrained(name)
model = AutoModelForCausalLM.from_pretrained(name, torch_dtype=torch.float16).to("cuda")
snac = SNAC.from_pretrained("hubertsiuzdak/snac_24khz").eval().to("cuda")
def say(j, text, seed):
    ids = [128259] + tok(f"{j['ref']}: {text}", add_special_tokens=True).input_ids + [128009, 128260]
    x = torch.tensor([ids], device="cuda"); torch.manual_seed(seed)
    with torch.inference_mode():
        out = model.generate(x, attention_mask=torch.ones_like(x), max_new_tokens=min(8000, 120 * len(text) + 600), do_sample=True, temperature=0.6, top_p=0.95, repetition_penalty=1.1, eos_token_id=128258)
    gen = out[0, x.shape[1]:].tolist()
    if 128257 in gen: gen = gen[len(gen) - 1 - gen[::-1].index(128257) + 1:]
    codes = [t - 128266 for t in gen if t != 128258 and t >= 128266]
    n = len(codes) // 7 * 7; l1, l2, l3 = [], [], []
    for i in range(0, n, 7):
        c = codes[i:i + 7]
        l1.append(c[0]); l2.append(c[1] - 4096); l3 += [c[2] - 2 * 4096, c[3] - 3 * 4096]; l2.append(c[4] - 4 * 4096); l3 += [c[5] - 5 * 4096, c[6] - 6 * 4096]
    q = [torch.tensor(l, dtype=torch.long, device="cuda").clamp(0, 4095).unsqueeze(0) for l in (l1, l2, l3)]
    with torch.inference_mode(): a = snac.decode(q).squeeze().float().cpu().numpy()
    return a, 24000
import numpy as np
def chunks(text):
    # sentence by sentence (Orpheus invents words on long text); very short sentences ride with the one before
    out = []
    for snt in sentences(text):
        if out and len(snt.split()) <= 3: out[-1] += " " + snt
        else: out.append(snt)
    return out
for j in JOBS:
    parts = []
    for c in chunks(j["text"]):
        a, sr = best_of(lambda t, seed: say(j, t, seed), c, tries=6)
        parts += [np.asarray(a, dtype="float32"), np.zeros(int(24000 * pause(c)), dtype="float32")]
    sf.write(f"{OUT}/{j['id']}.wav", np.concatenate(parts), 24000)
""",
"indextts2": """
from indextts.infer_v2 import IndexTTS2
tts = IndexTTS2(cfg_path="checkpoints_2/config.yaml", model_dir="checkpoints_2", use_fp16=True, use_cuda_kernel=False, use_deepspeed=False)
import torch, torchaudio as ta
for j in JOBS:
    def gen(t, seed):
        torch.manual_seed(seed); tmp = "/tmp/_idx_tmp.wav"
        tts.infer(spk_audio_prompt=REFS[j["ref"]], text=t, output_path=tmp, use_random=seed != 7)
        a, sr = ta.load(tmp); return a.mean(0).numpy(), sr
    parts, sr = [], 22050
    for sent in sentences(j["text"]):   # sentence by sentence so full stops become real pauses
        a, sr = best_of(gen, sent); parts += [torch.tensor(a).unsqueeze(0), torch.zeros(1, int(sr * pause(sent)))]
    ta.save(f"{OUT}/{j['id']}.wav", torch.cat(parts, dim=1), sr)
""",
}
def run_isolated(kind, jobs):
    R = refs()
    header = f"OUT = {OUT!r}\nREFS = {R!r}\nJOBS = {jobs!r}\n"
    script = f"{W}/run_{kind}.py"
    open(script, "w").write(header + VERIFY + textwrap.dedent(ISO_CODE[kind]))
    if kind == "indextts2":
        if not os.path.exists("/tmp/index-tts"):
            sh("git clone -q --depth 1 https://github.com/index-tts/index-tts.git /tmp/index-tts")
            sh("uv sync -q", cwd="/tmp/index-tts")
            sh("uv run --with huggingface-hub hf download IndexTeam/IndexTTS-2 --local-dir=checkpoints_2", cwd="/tmp/index-tts")
        sh(f"PYTHONPATH=/tmp/index-tts uv run --with faster-whisper --with scipy python {script}", cwd="/tmp/index-tts")
        return
    v = f"/tmp/venv_{kind.split('_')[0]}"
    if not os.path.exists(v):
        sh(f"uv venv -q --python 3.11 {v}")
        pk = {"chatterbox": ["chatterbox-tts 'setuptools<81'", "faster-whisper scipy"], "orpheus": ["transformers==4.51.3 accelerate snac soundfile", "faster-whisper scipy"]}[kind.split("_")[0]]
        for line in [TORCH26, *pk]: sh(f"uv pip install -q --python {v}/bin/python {line}")
    sh(f"{v}/bin/python {script}")

need = {VOICES[j["voice"]][0] for j in JOBS}
pip("soundfile", "faster-whisper", "uv")
if "maya" in need: pip("snac", "accelerate")
if need & {"qwen_custom", "qwen_design"}: pip("qwen-tts")
import soundfile as sf, numpy as np
report = {}
made = []
for kind in sorted(need & ISOLATED):
    batch = [{"id": j["id"], "text": j["text"], "ref": VOICES[j["voice"]][1], "opts": VOICES[j["voice"]][2]} for j in JOBS if VOICES[j["voice"]][0] == kind]
    try:
        run_isolated(kind, batch)
    except Exception as e:
        traceback.print_exc()
    for b in batch:
        f = f"{OUT}/{b['id']}.wav"
        if os.path.exists(f):
            a, sr0 = sf.read(f); report[b["id"]] = {"ok": False, "seconds": round(len(a) / sr0, 2)}; made.append(b["id"])
        else:
            report[b["id"]] = {"ok": False, "error": f"{kind} produced no audio"}
for j in sorted([j for j in JOBS if VOICES[j["voice"]][0] not in ISOLATED], key=lambda j: VOICES[j["voice"]][0]):
    try:
        kind, spk, ins = VOICES[j["voice"]]
        w, sr = maya(ins, j["text"]) if kind == "maya" else qwen(kind, spk, ins, j["text"])
        path = f"{OUT}/{j['id']}.wav"
        sf.write(path, np.asarray(w, dtype="float32").squeeze(), sr)
        report[j["id"]] = {"ok": False, "seconds": round(len(np.asarray(w).squeeze()) / sr, 2), "error": "not transcribed"}
        made.append(j["id"])
    except Exception as e:
        traceback.print_exc(); report[j["id"]] = {"ok": False, "error": repr(e)[:400]}
for jid in made:
    report[jid].update(ok=True); report[jid].pop("error", None)
json.dump(report, open(f"{OUT}/report.json", "w"), indent=2)
print(json.dumps(report, indent=2))
