"""Hero: the bath sliced in half (cutaway), Saturn floating at 68.7% under water."""
import bpy, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import scene as S
import lib
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
out = args[0] if args else "/tmp/b11/hero_cut.jpg"
preview = "preview" in args
pct = int(next((a.split("=")[1] for a in args if a.startswith("pct=")), "100"))
sc = lib.reset()
lib.setup_render(sc, samples=64, preview=preview)
sc.render.resolution_percentage = pct
S.bathroom(sc, preview, haze=False)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -1.0, 0.5))
cutter = bpy.context.object; cutter.scale = (3, 2.0, 1.4); cutter.hide_render = True; cutter.display_type = "WIRE"
for name in ("tub", "water"):
    ob = bpy.data.objects[name]
    bpy.context.view_layer.objects.active = ob
    if name == "tub":  # apply smoothing before cutting so the section face stays clean
        bpy.ops.object.modifier_apply(modifier="smooth")
    b = ob.modifiers.new("cut", "BOOLEAN"); b.operation = "DIFFERENCE"; b.object = cutter; b.solver = "EXACT"
R = 0.13
wm = bpy.data.objects["water"].data.materials[0].node_tree
va = [n for n in wm.nodes if n.type == "VOLUME_ABSORPTION"][0]
va.inputs["Color"].default_value = (0.55, 0.86, 0.86, 1); va.inputs["Density"].default_value = 2.6
sat = S.saturn(R, (0.0, 0.17, 0))
CAM = (0.12, -1.3, 0.62)
S.orient_for_view(sat, CAM, 14, (0.8, 0.3, -0.42))
S.wet(sat)
S.float_pose(sat, R, S.WATER_Z, 0)
cam = lib.camera(sc, lens=42, fstop=6.0, focus=sat)
cam.location = CAM
lib.look_at(cam, (0.0, 0.17, S.WATER_Z - 0.08))
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
