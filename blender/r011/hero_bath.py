"""Hero frame: Saturn floating in the bath, golden-hour light."""
import bpy, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import scene as S
import lib
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
out = args[0] if args else "/tmp/b11/hero_bath.jpg"
preview = "preview" in args
pct = int(next((a.split("=")[1] for a in args if a.startswith("pct=")), "100"))
sc = lib.reset()
lib.setup_render(sc, samples=64, preview=preview)
sc.render.resolution_percentage = pct
w = S.bathroom(sc, preview)
R = 0.13
sat = S.saturn(R, (0.08, 0.02, 0))
S.orient_for_view(sat, (1.55, -2.45, 1.55) if 'wide' in args else (1.3, -0.56, 1.0), 20, (0.8, 0.3, -0.42))
S.wet(sat)
S.float_pose(sat, R, S.WATER_Z, 40)
d = S.duck((-0.42, -0.16, S.WATER_Z - 0.004), rot_z=math.radians(-35), scale=0.36)
cam = lib.camera(sc, lens=32 if 'wide' in args else 50, fstop=4.0 if 'wide' in args else 2.2, focus=sat)
wide = "wide" in args
CAM = (1.55, -2.45, 1.55) if wide else (1.3, -0.56, 1.0)
cam.location = CAM
lib.look_at(cam, (-0.25, 0.2, 0.75) if wide else (-0.05, 0.05, S.WATER_Z + 0.07))
sc.frame_set(40)
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
print("wrote", out)
