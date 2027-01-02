"""Record one script in one approved voice on a plain CPU (GitHub runner), a paragraph at a time so the tone carries across sentences.
python voice/audition.py <reel> <voice>   reads reels/<reel>/audition/text.txt (one paragraph a line), writes audition/<voice>.wav and .json (where each paragraph starts)."""
import ast, json, os, sys
import numpy as np, soundfile as sf
reel, voice = sys.argv[1:3]; d = f"reels/{reel}/audition"; P = [l.strip() for l in open(f"{d}/text.txt") if l.strip()]
tree = ast.parse(open("voice/engine.py").read())
const = lambda name: next(ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.Assign) and getattr(n.targets[0], "id", "") == name)
VOICES = const("VOICES"); kind, ref, opts = VOICES[voice]; exec(const("VERIFY"))
import torch
torch.set_num_threads(os.cpu_count())
if kind.startswith("chatterbox"):
    kw = {}
    if ref == "ref_maya": a, sr = sf.read("reels/001-sun-vanished/voice.wav"); sf.write("/tmp/ref.wav", a[: int(sr * 9.2)], sr); kw = dict(audio_prompt_path="/tmp/ref.wav", **(opts or {}))
    if kind == "chatterbox": from chatterbox.tts import ChatterboxTTS as M
    else: from chatterbox.tts_turbo import ChatterboxTurboTTS as M
    m = M.from_pretrained(device="cpu")
    def gen(t, seed): torch.manual_seed(seed); return m.generate(t, **kw).squeeze().cpu().numpy(), m.sr
else:
    from huggingface_hub import HfApi, hf_hub_download
    from llama_cpp import Llama
    from snac import SNAC
    path = None
    for repo in ("unsloth/orpheus-3b-0.1-ft-GGUF", "isaiahbjork/orpheus-3b-0.1-ft-Q4_K_M-GGUF", "lex-au/Orpheus-3b-FT-Q8_0.gguf"):
        try:
            F = [f for f in HfApi().list_repo_files(repo) if f.endswith(".gguf")]; F.sort(key=lambda f: ("Q8_0" not in f, "Q6" not in f, "Q4_K_M" not in f)); path = hf_hub_download(repo, F[0]); print("model", repo, F[0], flush=True); break
        except Exception as e: print(repo, repr(e)[:200], flush=True)
    L = Llama(path, n_ctx=4096, n_threads=os.cpu_count(), verbose=False); snac = SNAC.from_pretrained("hubertsiuzdak/snac_24khz").eval()
    def gen(t, seed):
        ids = [128259] + L.tokenize(f"{ref}: {t}".encode(), add_bos=True, special=True) + [128009, 128260]; L.reset(); L.set_seed(seed); out = []
        for k in L.generate(ids, temp=.6, top_p=.95, top_k=0, min_p=0.0, repeat_penalty=1.1):
            if k == 128258 or len(out) > 2400: break
            out.append(k)
        if 128257 in out: out = out[len(out) - 1 - out[::-1].index(128257) + 1:]
        c_ = [k - 128266 for k in out if k >= 128266]; l1, l2, l3 = [], [], []
        for i in range(0, len(c_) // 7 * 7, 7): c = c_[i:i + 7]; l1.append(c[0]); l2 += [c[1] - 4096, c[4] - 4 * 4096]; l3 += [c[2] - 2 * 4096, c[3] - 3 * 4096, c[5] - 5 * 4096, c[6] - 6 * 4096]
        if not l1: return np.zeros(2400, "float32"), 24000
        q = [torch.tensor(l).long().clamp(0, 4095).unsqueeze(0) for l in (l1, l2, l3)]
        with torch.inference_mode(): return snac.decode(q).squeeze().float().numpy(), 24000
parts, marks, t = [], [], 0.0
for p in P:
    a, sr = best_of(gen, p, tries=5); a = np.asarray(a, "float32").squeeze(); e = np.flatnonzero(np.abs(a) > .012 * max(1e-3, np.abs(a).max()) * 2); a = a[max(0, e[0] - int(.03 * sr)): e[-1] + int(.12 * sr)]
    marks.append({"text": p, "s": round(t, 3), "e": round(t + len(a) / sr, 3)}); parts += [a, np.zeros(int(sr * .4), "float32")]; t += len(a) / sr + .4; print(marks[-1], flush=True)
sf.write(f"{d}/{voice}.wav", np.concatenate(parts), sr, subtype="PCM_16"); json.dump(marks, open(f"{d}/{voice}.json", "w"), indent=1)
