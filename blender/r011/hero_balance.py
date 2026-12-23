"""Hero: brass balance in a dark studio. mode=density: water cube vs Saturn-stuff cube.
mode=bath: the bathtub vs Saturn."""
import bpy, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import scene as S
import lib
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
out = args[0] if args else "/tmp/b11/hero_balance.jpg"
preview = "preview" in args
mode = next((a.split("=")[1] for a in args if a.startswith("mode=")), "density")
pct = int(next((a.split("=")[1] for a in args if a.startswith("pct=")), "100"))
sc = lib.reset()
lib.setup_render(sc, samples=64, preview=preview)
sc.render.resolution_percentage = pct
S.studio(sc)
piv, pans = S.balance(tilt_deg=-9)
(lh, lp), (rh, rp) = pans
if mode == "density":
    w = S.cube_of("water"); w.parent = lp; w.location = (0, 0, 0.071)
    s = S.cube_of("saturn"); s.parent = rp; s.location = (0, 0, 0.071); s.rotation_euler = (0, 0, 0.4)
else:
    k = 0.15
    t = S.tub(S.ceramic()); t.scale = (k,) * 3; t.parent = lp; t.location = (0, 0, 0.01)
    wt = S.water_body(S.water_material(strength=0.0), S.WATER_Z); wt.scale = (k,) * 3; wt.parent = lp; wt.location = (0, 0, 0.01)
    sat = S.saturn(0.075, (0, 0, 0)); sat.parent = rp; sat.location = (0, 0, 0.083)
    S.orient_for_view(sat, (0.9, -2.6, 1.35), 18)
cam = lib.camera(sc, lens=45, fstop=5.6, focus=piv)
cam.location = (0.2, -3.05, 0.98)
lib.look_at(cam, (0.0, 0, 0.52))
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
