"""Hero frame: Saturn and Earth at true relative size in deep space."""
import bpy, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import scene as S
import lib
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
out = args[0] if args else "/tmp/b11/hero_space.jpg"
preview = "preview" in args
pct = int(next((a.split("=")[1] for a in args if a.startswith("pct=")), "100"))
sc = lib.reset()
lib.setup_render(sc, samples=48, preview=preview)
sc.render.resolution_percentage = pct
SUN = (-0.8, 0.55, -0.14)
S.space(sc, sun_dir=SUN)
sat = S.saturn(1.0, (0, 0, 0))
CAM = (-0.55, -7.8, 0.35)
S.orient_for_view(sat, CAM, 16, SUN)
S.earth(S.EARTH_R, (0.35, 0.0, -2.6))
cam = lib.camera(sc, lens=36)
cam.location = CAM
lib.look_at(cam, (0.05, 0, -0.85), roll=math.radians(-4))
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
