"""Book pages for the midnight shot: plain black type on cream paper (our own words). Run with system python."""
import os, textwrap
from PIL import Image, ImageDraw, ImageFont, ImageFilter
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "jup070"); W, H = 1500, 2200
F = next(p for p in ("/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf") if os.path.exists(p))
T = ["CHAPTER ONE", "It was midnight, and nobody had bothered to switch on a lamp. There was no need. The whole valley lay in a clear, cream-coloured light, bright enough to count the fence posts on the far hill. Dogs had stopped barking at it. Birds had given up on sleep. In the garden the roses stayed open all night, as if somebody had told them it was noon. She turned the page and read on. Above the roof the great striped face went slowly round, and its storm came back into view, the way it did every ten hours. You could set a watch by it. Most people did. The red eye rose over the edge at a quarter to twelve, and by the time it had crossed to the other side the kettle was on and it was nearly morning, or what they still called morning, out of habit.",
     "Her grandfather used to talk about the dark. He said you could once stand in a field and not see your own hand. He said the sky had been full of small lights, thousands of them, and that people had names for the shapes they made. She had looked for them, once or twice, in the hour when the Sun went behind the planet and the cold came down off the hills. She had seen perhaps a dozen. She counted them again now, and lost her place, and found it, and went on reading. The sea was a long way out tonight. It would be back by breakfast."]
for i, t in enumerate(T[1:]):
    im = Image.new("RGB", (W, H), (240, 232, 214)); d = ImageDraw.Draw(im); y = 210
    if i == 0: d.text((W / 2, y), T[0], (28, 24, 22), ImageFont.truetype(F, 74), anchor="mm"); y += 190
    f = ImageFont.truetype(F, 63)
    line, out = "", []
    for w in (t + " " + t).split():
        if d.textlength(line + " " + w, f) > W - 330: out.append(line.strip()); line = ""
        line += " " + w
    for k, l in enumerate(out):
        if y > H - 230: break
        ws = l.split(); gap = (W - 330 - sum(d.textlength(q, f) for q in ws)) / max(1, len(ws) - 1); x = 165
        for q in ws: d.text((x, y), q, (26, 23, 21), f, anchor="lm"); x += d.textlength(q, f) + gap
        y += 88
    d.text((W / 2, H - 120), str(6 + i), (40, 36, 33), ImageFont.truetype(F, 50), anchor="mm"); im.filter(ImageFilter.GaussianBlur(.6)).save(f"{OUT}/page{i}.jpg", quality=92)
