"""Retime a plate smoothly with optical flow: python3 blender/farm/retime.py in.mp4 out.mp4 "0:0,70:50,146:127"
Each pair is output frame:source frame; straight lines between them. Run from anywhere."""
import subprocess, sys, cv2, numpy as np
src, dst, m = sys.argv[1:4]; pts = np.array([[float(x) for x in p.split(":")] for p in m.split(",")])
c = cv2.VideoCapture(src); fr = []
while True:
    ok, f = c.read()
    if not ok: break
    fr.append(f)
H, W = fr[0].shape[:2]; gx, gy = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
g = lambda x: cv2.cvtColor(cv2.resize(x, (W // 2, H // 2), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", "30", "-i", "-", "-vf", "format=yuv420p",
                      "-c:v", "libx264", "-preset", "slow", "-crf", "12", "-movflags", "+faststart", dst], stdin=subprocess.PIPE)
cache = {}
for n in range(int(pts[-1, 0]) + 1):
    t = float(np.interp(n, pts[:, 0], pts[:, 1])); i = min(int(t), len(fr) - 1); w = t - i
    if w < 0.02 or i + 1 >= len(fr): out = fr[i]
    else:
        a, b = fr[i], fr[i + 1]
        if i not in cache: cache = {i: [cv2.resize(dis.calc(g(u), g(v), None), (W, H)) * 2 for u, v in ((a, b), (b, a))]}
        ab, ba = cache[i]
        A = cv2.remap(a, gx - ab[..., 0] * w, gy - ab[..., 1] * w, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        B = cv2.remap(b, gx - ba[..., 0] * (1 - w), gy - ba[..., 1] * (1 - w), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        out = cv2.addWeighted(A, 1 - w, B, w, 0)
    p.stdin.write(out.tobytes())
p.stdin.close(); sys.exit(p.wait())
