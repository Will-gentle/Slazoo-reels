"""Hero: the bath at Saturn scale, hanging in space; or (mode=planet) the water planet beside Saturn."""
import bpy, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import scene as S
import lib
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
out = args[0] if args else "/tmp/b11/hero_cosmic.jpg"
preview = "preview" in args
mode = next((a.split("=")[1] for a in args if a.startswith("mode=")), "tub")
pct = int(next((a.split("=")[1] for a in args if a.startswith("pct=")), "100"))
sc = lib.reset()
lib.setup_render(sc, samples=48, preview=preview)
sc.render.resolution_percentage = pct
SUN = (-0.75, 0.6, -0.25)
S.space(sc, sun_dir=SUN, sun_power=4.0)
if mode == "tub":
    k = 1 / 0.13                      # same proportions as the real bath shot
    root, wtr = S.cosmic_tub(k)
    sat = S.saturn(1.0, (0.08 * k, 0.02 * k, 0))
    S.orient_for_view(sat, (14.0, -22.0, 12.5), 20, SUN)
    S.float_pose(sat, 1.0, S.WATER_Z * k, 40)
    S.earth(S.EARTH_R, (-2.6, -0.6, S.WATER_Z * k + 2.4))
    cam = lib.camera(sc, lens=30)
    cam.location = (14.0, -22.0, 12.5)
    lib.look_at(cam, (0.0, 0.5, 2.2))
else:
    sat = S.saturn(1.0, (2.6, 1.5, 0.6))
    CAM = (-1.2, -8.2, 0.6)
    S.orient_for_view(sat, CAM, 14, SUN)
    S.water_planet(0.93, (-0.55, 0, -0.8))
    cam = lib.camera(sc, lens=38)
    cam.location = CAM
    S.space(sc, sun_dir=(-0.35, 0.85, -0.3), sun_power=4.0) if False else None
    lib.look_at(cam, (0.4, 0, -0.1), roll=math.radians(-5))
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
