import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, lib, env, octo
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
out = args[0] if args else "/tmp/o64/test"
pct = int(args[1]) if len(args) > 1 else 25
sc = lib.reset(); lib.setup_render(sc, samples=16, preview=True)
sc.render.resolution_percentage = pct
env.world(sc)
env.sand()
env.water_volume()
env.caustic_spot()
env.water_surface()
env.rocks([(-0.9, 0.7, 0.55, 0.55), (0.8, 1.1, 0.4, 0.6), (-2.0, 2.4, 0.9, 0.5)])
env.shell((0.62, -0.35, 0.0), 0.075, 0.7)
env.seagrass(exclude=[(0, 0, 1.3), (0.62, -0.35, 0.2)], count=900)
env.kelp()
env.marine_snow(center=(0.0, 0.6, 1.0), size=(4, 3, 2.0), count=1500)
skin = env.skin_material()
o = octo.Octopus(skin, env.sucker_material(), env.neural_material(), env.brain_material(), env.eye_material())
o.pose.t = 1.0; o.update()
cam = lib.camera(sc, lens=32, fstop=4.0, focus=2.0)
cam.location = (1.3, -1.6, 0.7); lib.look_at(cam, (0.0, 0.1, 0.12))
env.compositor(sc)
sc.frame_set(30)
sc.render.filepath = out + ".jpg"
bpy.ops.render.render(write_still=True)
print("SAVED", out)
