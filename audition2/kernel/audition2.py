"""Voice audition round 2: newer open models, each installed in its own venv so they
cannot break each other. Runs on a Kaggle GPU. Every model is tried in isolation."""
import os, subprocess, sys, json, time, textwrap, urllib.request

OUT = "/kaggle/working"
W = "/tmp/a2"; os.makedirs(W, exist_ok=True)
RAW = "https://raw.githubusercontent.com/Will-gentle/Slazoo-reels/main/"
TEXT = ("Earth flies off in a straight line. Thirty kilometres every second. "
        "A week later, it's colder than your freezer. A year later: minus seventy degrees. "
        "But under the ice, the oceans stay liquid, for at least a thousand years.")
REF_TEXT = ("The Sun just vanished. You'd have no idea. Its light takes eight minutes and "
            "twenty seconds to reach us. Gravity? Same speed.")
log = {}
RUN = {"chatterbox"}  # models to (re)run this time; finished ones stay in the repo

def sh(cmd, timeout=None, cwd=None):
    print("$", cmd, flush=True)
    r = subprocess.run(cmd, shell=True, cwd=cwd, timeout=timeout, capture_output=True, text=True)
    print((r.stdout + r.stderr)[-3000:], flush=True)
    if r.returncode: raise RuntimeError(f"exit {r.returncode}: {(r.stdout + r.stderr)[-600:]}")

# --- shared prep: uv, reference clips (both synthetic voices we generated ourselves) ---
sh(f"{sys.executable} -m pip install -q uv soundfile")
import soundfile as sf
for name, path in (("ref_maya.wav", "reels/001-sun-vanished/voice.wav"),
                   ("ref_british.wav", "audition/output/qwen_design_british_story.wav")):
    urllib.request.urlretrieve(RAW + path, f"{W}/full_{name}")
    a, sr = sf.read(f"{W}/full_{name}")
    sf.write(f"{W}/{name}", a[: int(sr * (9.2 if "maya" in name else 9.5))], sr)
REF, REF_B = f"{W}/ref_maya.wav", f"{W}/ref_british.wav"
COMMON = dict(OUT=OUT, TEXT=TEXT, REF=REF, REF_B=REF_B, REF_TEXT=REF_TEXT)

def venv_run(name, install, code, timeout=2400, cwd=None, python="3.11"):
    """Fresh venv, install, run code. Never raises."""
    t = time.time()
    try:
        v = f"/tmp/venv_{name}"
        sh(f"uv venv -q --python {python} {v}")
        for line in install:
            sh(f"uv pip install -q --python {v}/bin/python {line}", timeout=1500, cwd=cwd)
        f = f"{W}/run_{name}.py"
        open(f, "w").write("".join(f"{k} = {v!r}\n" for k, v in COMMON.items()) + textwrap.dedent(code))
        sh(f"{v}/bin/python {f}", timeout=timeout, cwd=cwd)
        log[name] = {"ok": True}
    except Exception as e:
        log[name] = {"ok": False, "error": repr(e)[-600:]}
    log[name]["minutes"] = round((time.time() - t) / 60, 1)
    json.dump(log, open(f"{OUT}/audition2_run_log.json", "w"), indent=2)

TORCH26 = "torch==2.6.0 torchaudio==2.6.0 --index-url https://download.pytorch.org/whl/cu124"

# 1) Chatterbox (original + Turbo)
if "chatterbox" in RUN: venv_run("chatterbox", [TORCH26, "chatterbox-tts 'setuptools<81'"], """
import torch, torchaudio as ta
from chatterbox.tts import ChatterboxTTS
m = ChatterboxTTS.from_pretrained(device="cuda")
torch.manual_seed(1)
ta.save(f"{OUT}/chatterbox_default.wav", m.generate(TEXT), m.sr)
torch.manual_seed(1)
ta.save(f"{OUT}/chatterbox_deep.wav", m.generate(TEXT, audio_prompt_path=REF, exaggeration=0.45, cfg_weight=0.35), m.sr)
torch.manual_seed(1)
ta.save(f"{OUT}/chatterbox_british.wav", m.generate(TEXT, audio_prompt_path=REF_B, exaggeration=0.55, cfg_weight=0.4), m.sr)
del m; torch.cuda.empty_cache()
try:
    from chatterbox.tts_turbo import ChatterboxTurboTTS
    t = ChatterboxTurboTTS.from_pretrained(device="cuda")
    torch.manual_seed(1)
    ta.save(f"{OUT}/chatterbox_turbo_deep.wav", t.generate(TEXT, audio_prompt_path=REF), t.sr)
except Exception as e:
    print("turbo failed:", repr(e))
""")

# 2) F5-TTS (done in run 1)
if os.environ.get("RUN_F5"): venv_run("f5", ["torch==2.8.0 torchaudio==2.8.0 torchcodec==0.7.0 --index-url https://download.pytorch.org/whl/cu126", "f5-tts"], """
from f5_tts.api import F5TTS
f = F5TTS(model="F5TTS_v1_Base")
f.infer(ref_file=REF, ref_text=REF_TEXT, gen_text=TEXT, file_wave=f"{OUT}/f5_deep.wav", seed=1, remove_silence=False)
f.infer(ref_file=REF_B, ref_text="", gen_text=TEXT, file_wave=f"{OUT}/f5_british.wav", seed=1, remove_silence=False)
""")

# 3) Orpheus 3B (transformers + SNAC, no vLLM)
if "orpheus" in RUN: venv_run("orpheus", [TORCH26, "transformers==4.51.3 accelerate snac soundfile"], """
import torch, soundfile as sf
from transformers import AutoModelForCausalLM, AutoTokenizer
from snac import SNAC
name = "unsloth/orpheus-3b-0.1-ft"  # ungated mirror of canopylabs/orpheus-3b-0.1-ft (Apache-2.0)
tok = AutoTokenizer.from_pretrained(name)
model = AutoModelForCausalLM.from_pretrained(name, torch_dtype=torch.float16).to("cuda")
snac = SNAC.from_pretrained("hubertsiuzdak/snac_24khz").eval().to("cuda")
for voice in ("dan", "leo", "zac", "tara"):
    ids = [128259] + tok(f"{voice}: {TEXT}", add_special_tokens=True).input_ids + [128009, 128260]
    x = torch.tensor([ids], device="cuda")
    torch.manual_seed(1)
    with torch.inference_mode():
        out = model.generate(x, attention_mask=torch.ones_like(x), max_new_tokens=3000, do_sample=True, temperature=0.6,
                             top_p=0.95, repetition_penalty=1.1, eos_token_id=128258)
    gen = out[0, x.shape[1]:].tolist()
    if 128257 in gen: gen = gen[len(gen) - 1 - gen[::-1].index(128257) + 1:]
    codes = [t - 128266 for t in gen if t != 128258 and t >= 128266]
    n = len(codes) // 7 * 7; l1, l2, l3 = [], [], []
    for i in range(0, n, 7):
        c = codes[i:i + 7]
        l1.append(c[0]); l2.append(c[1] - 4096); l3 += [c[2] - 2 * 4096, c[3] - 3 * 4096]
        l2.append(c[4] - 4 * 4096); l3 += [c[5] - 5 * 4096, c[6] - 6 * 4096]
    q = [torch.tensor(l, dtype=torch.long, device="cuda").clamp(0, 4095).unsqueeze(0) for l in (l1, l2, l3)]
    with torch.inference_mode():
        a = snac.decode(q).squeeze().float().cpu().numpy()
    sf.write(f"{OUT}/orpheus_{voice}.wav", a, 24000)
    print("orpheus", voice, len(a) / 24000)
""")

# 4) IndexTTS2 (its own lockfile via uv sync)
try:
    if "indextts2" not in RUN: raise StopIteration
    sh("git clone -q --depth 1 https://github.com/index-tts/index-tts.git /tmp/index-tts")
    sh("uv sync -q", cwd="/tmp/index-tts", timeout=1500)
    sh("uv run --with huggingface-hub hf download IndexTeam/IndexTTS-2 --local-dir=checkpoints_2", cwd="/tmp/index-tts", timeout=1500)
    f = f"{W}/run_indextts.py"
    open(f, "w").write("".join(f"{k} = {v!r}\n" for k, v in COMMON.items()) + textwrap.dedent("""
    from indextts.infer_v2 import IndexTTS2
    tts = IndexTTS2(cfg_path="checkpoints_2/config.yaml", model_dir="checkpoints_2", use_fp16=True, use_cuda_kernel=False, use_deepspeed=False)
    tts.infer(spk_audio_prompt=REF, text=TEXT, output_path=f"{OUT}/indextts2_deep.wav", use_random=False)
    tts.infer(spk_audio_prompt=REF_B, text=TEXT, output_path=f"{OUT}/indextts2_british.wav", use_random=False)
    """))
    t = time.time()
    sh(f"PYTHONPATH=/tmp/index-tts uv run python {f}", cwd="/tmp/index-tts", timeout=2400)
    log["indextts2"] = {"ok": True, "minutes": round((time.time() - t) / 60, 1)}
except StopIteration:
    pass
except Exception as e:
    log["indextts2"] = {"ok": False, "error": repr(e)[-600:]}

for fn in sorted(os.listdir(OUT)):
    if fn.endswith(".wav"):
        a, sr = sf.read(f"{OUT}/{fn}"); log.setdefault("clips", {})[fn] = round(len(a) / sr, 2)
json.dump(log, open(f"{OUT}/audition2_run_log.json", "w"), indent=2)
print(json.dumps(log, indent=2))
