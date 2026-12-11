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
}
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
    torch.manual_seed(7)
    with torch.inference_mode():
        out = model.generate(**ids, max_new_tokens=6000, min_new_tokens=28, do_sample=True, temperature=0.4,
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
need = {VOICES[j["voice"]][0] for j in JOBS}
pip("soundfile", "faster-whisper")
if "maya" in need: pip("snac", "accelerate")
if need & {"qwen_custom", "qwen_design"}: pip("qwen-tts")
import soundfile as sf, numpy as np
report = {}
made = []
for j in sorted(JOBS, key=lambda j: VOICES[j["voice"]][0]):
    try:
        kind, spk, ins = VOICES[j["voice"]]
        w, sr = maya(ins, j["text"]) if kind == "maya" else qwen(kind, spk, ins, j["text"])
        path = f"{OUT}/{j['id']}.wav"
        sf.write(path, np.asarray(w, dtype="float32").squeeze(), sr)
        report[j["id"]] = {"ok": False, "seconds": round(len(np.asarray(w).squeeze()) / sr, 2), "error": "not transcribed"}
        made.append(j["id"])
    except Exception as e:
        traceback.print_exc(); report[j["id"]] = {"ok": False, "error": repr(e)[:400]}
# free every TTS model before loading whisper, or the GPU runs out of memory
import gc, torch
_m.clear(); gc.collect(); torch.cuda.empty_cache()
for jid in made:
    try:
        wd = words(f"{OUT}/{jid}.wav")
        json.dump(wd, open(f"{OUT}/{jid}.words.json", "w"))
        report[jid].update(ok=True, heard=" ".join(x["w"] for x in wd)); report[jid].pop("error", None)
    except Exception as e:
        traceback.print_exc(); report[jid]["error"] = repr(e)[:400]
json.dump(report, open(f"{OUT}/report.json", "w"), indent=2)
print(json.dumps(report, indent=2))
