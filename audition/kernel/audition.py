"""Voice audition: same script, many free voices. Runs on a Kaggle GPU.
Each voice is generated in isolation so one failure never stops the rest."""
import os, subprocess, sys, json, time, traceback

OUT = "/kaggle/working"
SCRIPT = ("In this town, gravity switches off for one second every hour. "
          "So everyone carries a brick. Kids time their jumps. "
          "And the bakery? Closed at two fifty-nine, every single day. "
          "Meanwhile, a teaspoon of neutron star weighs about a billion tonnes.")
log = {}

def pip(*pkgs):
    subprocess.run([sys.executable, "-m", "pip", "install", "-q", *pkgs], check=True)

def save(name, wav, sr):
    import soundfile as sf, numpy as np
    w = np.asarray(wav, dtype="float32").squeeze()
    sf.write(f"{OUT}/{name}.wav", w, sr)
    log[name] = {"ok": True, "seconds": round(len(w) / sr, 2)}
    print("saved", name, round(len(w) / sr, 1), "s", flush=True)

def attempt(name, fn):
    t = time.time()
    try:
        fn()
    except Exception as e:
        log[name] = {"ok": False, "error": repr(e)[:400]}
        traceback.print_exc()
    print(name, "took", round(time.time() - t), "s", flush=True)

# 1-3: Kokoro (fast, light)
def kokoro():
    pip("kokoro-onnx", "soundfile")
    import urllib.request
    base = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
    for f in ("kokoro-v1.0.onnx", "voices-v1.0.bin"):
        urllib.request.urlretrieve(base + f, f"/tmp/{f}")
    from kokoro_onnx import Kokoro
    k = Kokoro("/tmp/kokoro-v1.0.onnx", "/tmp/voices-v1.0.bin")
    for v, sp in (("am_onyx", 1.08), ("am_michael", 1.08), ("bm_george", 1.05)):
        s, sr = k.create(SCRIPT, voice=v, speed=sp, lang="en-us" if v.startswith("a") else "en-gb")
        save(f"kokoro_{v}", s, sr)

# 4-6: Qwen3-TTS (custom speaker + voice design)
def qwen():
    pip("qwen-tts", "soundfile")
    import torch
    from qwen_tts import Qwen3TTSModel
    m = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice", device_map="cuda:0",
                                      dtype=torch.float32, attn_implementation="sdpa")
    w, sr = m.generate_custom_voice(text=SCRIPT, language="English", speaker="Ryan",
                                    instruct="Fast, confident, deadpan narrator, like a viral short-video voiceover.")
    save("qwen_ryan_deadpan", w[0], sr)
    del m; torch.cuda.empty_cache()
    d = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign", device_map="cuda:0",
                                      dtype=torch.float32, attn_implementation="sdpa")
    for name, ins in (
        ("qwen_design_deep_deadpan", "Male, late 30s, American, deep low voice, fast pace, completely deadpan and matter-of-fact, viral short-video narrator, crisp diction."),
        ("qwen_design_british_story", "Young British male, early 20s, warm and curious storyteller, energetic but natural, clear diction, medium-fast pace."),
    ):
        w, sr = d.generate_voice_design(text=SCRIPT, language="English", instruct=ins)
        save(name, w[0], sr)
    del d; torch.cuda.empty_cache()

# 7-9: Maya1 (description-designed voices)
def maya():
    pip("snac", "soundfile", "accelerate")
    import torch, numpy as np
    from transformers import AutoModelForCausalLM, AutoTokenizer
    from snac import SNAC
    CODE_START, CODE_END, OFFSET = 128257, 128258, 128266
    SOH, EOH, SOA, BOS, EOT = 128259, 128260, 128261, 128000, 128009
    tok = AutoTokenizer.from_pretrained("maya-research/maya1", trust_remote_code=True)
    model = AutoModelForCausalLM.from_pretrained("maya-research/maya1", torch_dtype=torch.float32,
                                                 device_map="auto", trust_remote_code=True)
    snac = SNAC.from_pretrained("hubertsiuzdak/snac_24khz").eval().to("cuda")
    def gen(desc, text):
        body = f'<description="{desc}"> {text}'
        prompt = (tok.decode([SOH]) + tok.decode([BOS]) + body + tok.decode([EOT]) + tok.decode([EOH])
                  + tok.decode([SOA]) + tok.decode([CODE_START]))
        ids = tok(prompt, return_tensors="pt", add_special_tokens=False).to(model.device)
        with torch.inference_mode():
            out = model.generate(**ids, max_new_tokens=2048, min_new_tokens=28, do_sample=True, temperature=0.4,
                                 top_p=0.9, repetition_penalty=1.1, eos_token_id=CODE_END)
        gen_ids = out[0, ids["input_ids"].shape[1]:].tolist()
        codes = []
        for t in gen_ids:
            if t == CODE_END: break
            if OFFSET <= t <= 156937: codes.append(t)
        n = len(codes) // 7 * 7; codes = codes[:n]
        l1, l2, l3 = [], [], []
        for i in range(0, n, 7):
            s = [(c - OFFSET) % 4096 for c in codes[i:i + 7]]
            l1.append(s[0]); l2 += [s[1], s[4]]; l3 += [s[2], s[3], s[5], s[6]]
        dev = "cuda"
        q = [torch.tensor(x, dtype=torch.long, device=dev).unsqueeze(0) for x in (l1, l2, l3)]
        with torch.inference_mode():
            audio = snac.decode(q).squeeze().float().cpu().numpy()
        return audio[2048:], 24000
    for name, desc in (
        ("maya_deep_deadpan", "Male, 30s, American accent, deep low-pitched voice, fast pacing, deadpan and matter-of-fact narrator, crisp diction"),
        ("maya_british_story", "Male, 20s, British accent, warm curious storyteller, medium-fast pacing, clear diction"),
        ("maya_female_energetic", "Female, 20s, American accent, energetic and bright short-video narrator, fast pacing, clear diction"),
    ):
        a, sr = gen(desc, SCRIPT)
        save(name, a, sr)

# 10: Chatterbox (MIT; installed last because it pins its own torch)
def chatterbox():
    pip("chatterbox-tts")
    import torch
    from chatterbox.tts import ChatterboxTTS
    m = ChatterboxTTS.from_pretrained(device="cuda")
    w = m.generate(SCRIPT, exaggeration=0.4, cfg_weight=0.5)
    save("chatterbox_default", w.cpu().numpy(), m.sr)

for name, fn in (("kokoro", kokoro), ("qwen", qwen), ("maya", maya), ("chatterbox", chatterbox)):
    attempt(name, fn)

json.dump(log, open(f"{OUT}/audition_log.json", "w"), indent=2)
print(json.dumps(log, indent=2))
