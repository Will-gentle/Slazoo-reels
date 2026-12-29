"""Cleans the Z2 suit's colour map (plain python): dirt off, seams kept, bands kept. Writes assets/suit069/{color,bump}.jpg"""
import cv2, numpy as np, sys
src, out = sys.argv[1:3]
c = cv2.imread(src + "/z2_Color_s.png").astype(np.float32) / 255; hsv = cv2.cvtColor(c, cv2.COLOR_BGR2HSV); H, S, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
red = (S > .7) & ((H < 14) | (H > 346)) & (V > .35); blue = (S > .7) & (H > 200) & (H < 250); black = V < .13; bg = (V > .985) & (S < .02)
for x0, y0, x1, y1 in ((553, 88, 712, 174), (530, 415, 692, 500), (0, 75, 240, 245), (0, 240, 240, 412), (585, 0, 730, 82), (610, 180, 758, 258), (0, 640, 492, 975), (0, 410, 268, 636), (190, 370, 608, 502), (212, 260, 475, 368), (235, 530, 497, 636)):   # heavy dirt on cloth is not black trim
    k = 4.096; sl = np.s_[int(y0 * k):int(y1 * k), int(x0 * k):int(x1 * k)]; black[sl] &= V[sl] < .006
cloth = ~(red | blue | black | bg); L = cv2.cvtColor(c, cv2.COLOR_BGR2GRAY); m = cloth.astype(np.float32)
bl = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
base = bl(L * m, 26) / (bl(m, 26) + 1e-3); r = np.clip(L / (base + 1e-3), .3, 1.25)
grime = np.clip(bl(L * m, 90) / (bl(m, 90) + 1e-3) / .8, .55, 1) ** .22
g = .80 * r ** .75 * grime
o = np.empty_like(c); o[...] = np.stack([g * .955, g * .985, g], -1)
o[red] = np.stack([.03 * V[red] / .6, .05 * V[red] / .6, .66 * V[red] / .6], -1); o[blue] = c[blue] * .8 + .02; o[black] = .055
for x0, y0, x1, y1 in ((52, 8, 118, 74), (224, 196, 292, 258), (672, 722, 754, 790), (646, 848, 728, 915)):   # gloves: white shell, grey rubber palms
    k = 4.096; sl = np.s_[int(y0 * k):int(y1 * k), int(x0 * k):int(x1 * k)]; d = bl(V[sl], 3); hp = np.clip(d / (bl(d, 30) + .02), .75, 1.2)
    gl = .66 * hp; o[sl] = np.stack([gl * .955, gl * .985, gl], -1)
o[bg] = .70
cv2.imwrite(out + "/color.jpg", np.clip(o * 255, 0, 255).astype(np.uint8), [1, 92])
b = cv2.imread(src + "/z2_Bump_s.png", 0); cv2.imwrite(out + "/bump.jpg", b, [1, 88])
