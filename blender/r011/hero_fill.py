"""Hero: see-through Saturn half full of Earths."""
import bpy, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import scene as S
import lib
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
out = args[0] if args else "/tmp/b11/hero_fill.jpg"
preview = "preview" in args
pct = int(next((a.split("=")[1] for a in args if a.startswith("pct=")), "100"))
frame = int(next((a.split("=")[1] for a in args if a.startswith("frame=")), "70"))
sc = lib.reset()
lib.setup_render(sc, samples=48, preview=preview)
sc.render.resolution_percentage = pct
SUN = (-0.8, 0.55, -0.14)
S.space(sc, sun_dir=SUN, sun_power=3.6)
sat = S.saturn(1.0, (0, 0, 0))
CAM = (-0.3, -4.6, 0.75)
S.orient_for_view(sat, CAM, 14, SUN)
S.ghost(sat)
S.fill_earths(sat, 1, 90)
cam = lib.camera(sc, lens=40)
cam.location = CAM
lib.look_at(cam, (0, 0, -0.05))
sc.frame_set(frame)
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
