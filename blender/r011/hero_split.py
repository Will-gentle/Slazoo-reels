"""Hero: over-under split at the waterline: the top third of Saturn in air, the rest under water."""
import bpy, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import scene as S
import lib
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
out = args[0] if args else "/tmp/b11/hero_split.jpg"
preview = "preview" in args
pct = int(next((a.split("=")[1] for a in args if a.startswith("pct=")), "100"))
sc = lib.reset()
lib.setup_render(sc, samples=64, preview=preview)
sc.render.resolution_percentage = pct
S.bathroom(sc, preview, haze=False)
R = 0.13
sat = S.saturn(R, (-0.12, 0.0, 0))
CAM = (0.62, -0.06, S.WATER_Z + 0.003)
S.orient_for_view(sat, CAM, 12, (0.8, 0.3, -0.42))
S.wet(sat)
S.float_pose(sat, R, S.WATER_Z, 12)
cam = lib.camera(sc, lens=20, fstop=5.6, focus=sat)
cam.location = CAM
lib.look_at(cam, (-0.12, 0.0, S.WATER_Z + 0.003))
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
