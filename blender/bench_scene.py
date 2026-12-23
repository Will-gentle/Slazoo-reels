"""Blender benchmark scene (run inside Blender: blender -b -P bench_scene.py -- <engine> <samples> <out.png> <hdri>).
A 9:16 product-style shot: glass sphere, brushed-metal sphere, glossy water-like plane, real HDRI light,
depth of field and motion blur, so the timing reflects a real reel shot."""
import bpy, sys, math, time
engine, samples, out, hdri = sys.argv[sys.argv.index("--") + 1:][:4]
samples = int(samples)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1080, 1920, 100
sc.render.fps = 30
# world: HDRI
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
nt = w.node_tree; env = nt.nodes.new("ShaderNodeTexEnvironment"); env.image = bpy.data.images.load(hdri)
nt.links.new(env.outputs["Color"], nt.nodes["Background"].inputs["Color"])
def mat(name, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; p = m.node_tree.nodes["Principled BSDF"]
    for k, v in kw.items(): p.inputs[k].default_value = v
    return m
bpy.ops.mesh.primitive_plane_add(size=20)
floor = bpy.context.object; floor.data.materials.append(mat("water", **{"Base Color": (0.02, 0.05, 0.08, 1), "Roughness": 0.05, "Metallic": 0.0}))
mod = floor.modifiers.new("ripples", "DISPLACE"); tex = bpy.data.textures.new("n", "CLOUDS"); tex.noise_scale = 0.4; mod.texture = tex; mod.strength = 0.04
bpy.ops.object.modifier_add(type="SUBSURF"); floor.modifiers["Subdivision"].levels = 6; floor.modifiers["Subdivision"].render_levels = 6
floor.modifiers.move(1, 0) if False else None
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.6, location=(-0.35, 0, 0.6), segments=96, ring_count=48); g = bpy.context.object
bpy.ops.object.shade_smooth(); g.data.materials.append(mat("glass", **{"Transmission Weight": 1.0, "Roughness": 0.0, "IOR": 1.45}))
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.45, location=(0.55, 0.6, 0.45), segments=96, ring_count=48); m = bpy.context.object
bpy.ops.object.shade_smooth(); m.data.materials.append(mat("metal", **{"Base Color": (0.9, 0.55, 0.3, 1), "Metallic": 1.0, "Roughness": 0.25}))
# moving object for motion blur
m.keyframe_insert("location", frame=1); m.location.x += 0.3; m.keyframe_insert("location", frame=3)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (0, -3.6, 1.1); cam.rotation_euler = (math.radians(81), 0, 0); cam.data.lens = 50
cam.data.dof.use_dof = True; cam.data.dof.focus_object = g; cam.data.dof.aperture_fstop = 2.0
sc.frame_set(2); sc.render.use_motion_blur = True
sc.render.filepath = out; sc.render.image_settings.file_format = "PNG"
if engine == "CYCLES":
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind; prefs.get_devices()
            if any(d.type == kind for d in prefs.devices): break
        except Exception: pass
    for d in prefs.devices: d.use = d.type != "CPU"
    sc.cycles.device = "GPU"; sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"  # the OptiX denoiser fails to start on Kaggle's T4s
    if hasattr(sc.cycles, "denoising_use_gpu"): sc.cycles.denoising_use_gpu = True
    print("DEVICES", prefs.compute_device_type, [(d.name, d.type, d.use) for d in prefs.devices])
else:
    sc.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE"
    e = sc.eevee; e.taa_render_samples = samples
    for a in ("use_raytracing", "use_shadows"):
        if hasattr(e, a): setattr(e, a, True)
try:
    import gpu; print("GPU_RENDERER", gpu.platform.renderer_get(), gpu.platform.backend_type_get())
except Exception as e: print("GPU_RENDERER unknown", e)
t = time.time(); bpy.ops.render.render(write_still=True); print(f"RENDER_SECONDS {engine} {samples} {time.time() - t:.2f}")
