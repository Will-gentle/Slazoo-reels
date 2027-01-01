"""timing.json from the voice: every cut sits on a word. python3 blender/r066/mktiming.py"""
import json, os
d = os.path.dirname(os.path.abspath(__file__)); W = json.load(open(d + "/../../reels/066-turtle-race/words.json")); import soundfile as sf
end = round(sf.info(d + "/../../reels/066-turtle-race/voice.wav").duration + .25, 2); pos = [0]
def at(phrase, lead=.10):
    P = phrase.split(); n = next(i for i in range(pos[0], len(W)) if [w["w"].strip(".,").lower() for w in W[i:i + len(P)]] == [p.lower() for p in P]); pos[0] = n; return round(W[n]["s"] - lead, 3)
C = [0, at("only"), at("her race"), at("they dig", .38), at("run", -.20), at("ghost"), at("herons"), at("it looks"), at("920"), at("and that"), at("fish"), at("in one", .38), at("a third"), at("so she"), at("then she"), at("no parents"), at("actually"), at("and she"), at("sharks"), at("storms"), at("years"), at("she's"), at("she digs"), at("and she'll"), end]
T = {f"S{i + 1:02d}": (round(round(a * 30) / 30, 4), round(round(b * 30) / 30, 4)) for i, (a, b) in enumerate(zip(C, C[1:]))}; json.dump(dict(T=T, CUE={}), open(d + "/timing.json", "w"), indent=0); print({k: (round(a * 30), round(b * 30), round(b - a, 2)) for k, (a, b) in T.items()})
