"""Give a flat black ink cloud wisps, inner light and a soft edge: python3 blender/farm/ink.py in.mp4 out.mp4 first_ink_frame"""
import subprocess, sys, cv2, numpy as np
src, dst, n0 = sys.argv[1], sys.argv[2], int(sys.argv[3]); rng = np.random.default_rng(64)
def fbm(h, w):
    o = np.zeros((h, w), np.float32); a = 1
    for k in (3, 6, 12, 24, 48):
        g = rng.random((k * h // w + 3, k + 3), np.float32); o += a * cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC); a *= .55
    return cv2.normalize(o, None, 0, 1, cv2.NORM_MINMAX)
W, H = 540, 960; A, B, C = fbm(2200, 700), fbm(2200, 700), fbm(2200, 700); gx, gy = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
c = cv2.VideoCapture(src); p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "1080x1920", "-r", "30", "-i", "-", "-vf", "format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "12", "-movflags", "+faststart", dst], stdin=subprocess.PIPE)
n = 0; prev = None
while True:
    ok, f = c.read()
    if not ok: break
    if n >= n0:
        s = cv2.resize(f, (W, H), interpolation=cv2.INTER_AREA); k = n - n0; up = 700 - 2.2 * k
        lum = cv2.GaussianBlur(cv2.erode(s.max(2), np.ones((3, 3), np.uint8)), (0, 0), 5).astype(np.float32)
        m = np.clip((44 - lum) / 26, 0, 1); m[: int(H * .12)] *= .4
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((41, 41), np.uint8)); m = cv2.GaussianBlur(m, (0, 0), 9)      # only the big dark mass
        m = m if prev is None else .6 * prev + .4 * m; prev = m; r = min(1, k / 14)
        a = cv2.remap(A, gx + 60, gy + up * .6, 1); b = cv2.remap(B, gx + 40, gy + up * .5, 1)
        edge = np.clip(4 * m * (1 - m), 0, 1) * np.clip((.37 - gy / H) / .05, 0, 1); e = cv2.resize(cv2.GaussianBlur(edge, (0, 0), 8), (1080, 1920)) * r                 # break up straight edges in open water only (it melts sand and rock)
        dx, dy = (cv2.resize(q - .5, (1080, 1920)) for q in (a, b)); X, Y = np.meshgrid(np.arange(1080, dtype=np.float32), np.arange(1920, dtype=np.float32))
        f = cv2.remap(f, X + 100 * e * dx, Y + 190 * e * dy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        w = cv2.remap(C, gx + 50 + 130 * (a - .5), gy + up + 150 * (b - .5), 1); ridge = np.clip(1 - np.abs(w - .5) * 5.5, 0, 1) ** 2           # curling wisps
        body = np.clip((w - .42) * 2.2, 0, 1); top = np.clip(1.15 - gy / H, .25, 1); v = m * r * top * (52 * body + 62 * ridge * (.4 + a))
        lay = cv2.resize(np.dstack([v * 1.0, v * .74, v * .62]), (1080, 1920)); f = cv2.add(f, np.clip(lay, 0, 255).astype(np.uint8))
    p.stdin.write(cv2.cvtColor(f, cv2.COLOR_BGR2RGB).tobytes()); n += 1
p.stdin.close(); sys.exit(p.wait())
