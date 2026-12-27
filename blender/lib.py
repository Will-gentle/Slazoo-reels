"""Shared Blender helpers for slazoo Method 3 reels (Blender 5.3, Cycles).
Everything is built from code so a scene is reproducible on Kaggle and locally."""
import bpy, bmesh, math, os
from mathutils import Vector

ASSETS = os.environ.get("SLAZOO_ASSETS", os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets"))
FPS = 30


def A(*p):
    return os.path.join(ASSETS, *p)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps = FPS
    return sc


def setup_render(sc, w=1080, h=1920, samples=48, preview=False, motion_blur=True):
    sc.render.engine = "CYCLES"
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = 100
    cy = sc.cycles
    cy.samples = samples
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = 0.02 if not preview else 0.1
    cy.use_denoising = True
    cy.denoiser = "OPENIMAGEDENOISE"
    if hasattr(cy, "denoising_use_gpu"):
        cy.denoising_use_gpu = True
    cy.max_bounces, cy.diffuse_bounces, cy.glossy_bounces = 12, 3, 4
    cy.transmission_bounces, cy.volume_bounces, cy.transparent_max_bounces = 10, 1, 16
    cy.caustics_reflective = cy.caustics_refractive = True
    cy.blur_glossy = 0.6
    cy.sample_clamp_indirect = 8.0
    sc.render.use_motion_blur = motion_blur
    sc.render.motion_blur_shutter = 0.45
    sc.render.film_transparent = False
    sc.render.use_persistent_data = True
    vs = sc.view_settings
    try:
        vs.view_transform = "AgX"
        vs.look = "AgX - Medium High Contrast"
    except TypeError:
        pass
    sc.render.image_settings.file_format = "JPEG"
    sc.render.image_settings.quality = 95
    if not preview:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for kind in ("OPTIX", "CUDA", "METAL"):
            try:
                prefs.compute_device_type = kind
                prefs.get_devices()
                if any(d.type == kind for d in prefs.devices):
                    break
            except Exception:
                pass
        for d in prefs.devices:
            d.use = d.type != "CPU"
        cy.device = "GPU" if any(d.use for d in prefs.devices) else "CPU"
        print("SLAZOO_DEVICE", ", ".join(f"{d.name} ({d.type})" for d in prefs.devices if d.use) if cy.device == "GPU" else "CPU", flush=True)
    else:
        cy.device = "CPU"
        cy.samples = min(samples, 16)
        cy.max_bounces = 8
        print("SLAZOO_DEVICE CPU", flush=True)
    if os.environ.get("SLAZOO_FARM"):  # blender/farm on William's own computers: resume, and tile only if memory is short
        sc.render.use_overwrite = False
        import time
        bpy.app.handlers.render_init.append(lambda *a: print("SLAZOO_RENDER_START", time.time(), flush=True))
        bpy.app.handlers.render_complete.append(lambda *a: print("SLAZOO_RENDER_END", time.time(), flush=True))
        if os.environ.get("SLAZOO_TILE"):
            cy.use_auto_tile, cy.tile_size = True, int(os.environ["SLAZOO_TILE"])


def world_hdri(sc, path, strength=1.0, rot_z=0.0, bg_strength=None):
    w = bpy.data.worlds.new("world")
    sc.world = w
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Rotation"].default_value = (0, 0, rot_z)
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(path)
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = strength
    nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], env.inputs["Vector"])
    nt.links.new(env.outputs["Color"], bg.inputs["Color"])
    if bg_strength is None:
        nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    else:  # light with the HDRI but show a dimmer background to the camera
        bg2 = nt.nodes.new("ShaderNodeBackground")
        bg2.inputs["Strength"].default_value = bg_strength
        nt.links.new(env.outputs["Color"], bg2.inputs["Color"])
        lp = nt.nodes.new("ShaderNodeLightPath")
        mix = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(lp.outputs["Is Camera Ray"], mix.inputs["Fac"])
        nt.links.new(bg.outputs["Background"], mix.inputs[1])
        nt.links.new(bg2.outputs["Background"], mix.inputs[2])
        nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return w


def world_stars(sc, path, strength=0.35, rot_z=0.0):
    return world_hdri(sc, path, strength, rot_z)


def principled(name, color=(0.8, 0.8, 0.8, 1), rough=0.5, metal=0.0, **kw):
    m = bpy.data.materials.new(name)
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = color
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    for k, v in kw.items():
        p.inputs[k].default_value = v
    return m


def pbr(name, prefix, scale=1.0, bump=0.6, tint=None, rough_mul=1.0, coat=0.0):
    """Poly Haven texture set tex/<prefix>_{diff,nor,rough,ao}.jpg with box-projected object coords."""
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    p = nt.nodes.get("Principled BSDF")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (scale, scale, scale)
    nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])

    def tex(kind, non_color=False):
        f = A("tex", f"{prefix}_{kind}.jpg")
        if not os.path.exists(f):
            return None
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(f)
        if non_color:
            t.image.colorspace_settings.name = "Non-Color"
        nt.links.new(mp.outputs["Vector"], t.inputs["Vector"])
        return t

    d = tex("diff")
    if d:
        if tint:
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.inputs["Factor"].default_value = 1.0
            mix.inputs["B"].default_value = tint
            nt.links.new(d.outputs["Color"], mix.inputs["A"])
            nt.links.new(mix.outputs["Result"], p.inputs["Base Color"])
        else:
            nt.links.new(d.outputs["Color"], p.inputs["Base Color"])
    r = tex("rough", True)
    if r:
        mm = nt.nodes.new("ShaderNodeMath")
        mm.operation = "MULTIPLY"
        mm.inputs[1].default_value = rough_mul
        nt.links.new(r.outputs["Color"], mm.inputs[0])
        nt.links.new(mm.outputs["Value"], p.inputs["Roughness"])
    n = tex("nor", True)
    if n:
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = bump
        nt.links.new(n.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], p.inputs["Normal"])
    if coat:
        p.inputs["Coat Weight"].default_value = coat
        p.inputs["Coat Roughness"].default_value = 0.05
    return m


def obj_from_bm(name, bm, mat=None, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if smooth:
        for poly in me.polygons:
            poly.use_smooth = True
    if mat:
        me.materials.append(mat)
    return ob


def box_uv(ob, size=1.0):
    """Cube-project UVs in world-ish units so tiles keep their real size."""
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.selected_objects:
        o.select_set(False)
    ob.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.cube_project(cube_size=size, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")


def plane(name, sx, sy, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, uv_size=None):
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    bmesh.ops.scale(bm, vec=(sx, sy, 1), verts=bm.verts)
    ob = obj_from_bm(name, bm, mat, smooth=False)
    ob.location, ob.rotation_euler = loc, rot
    if uv_size:
        box_uv(ob, uv_size)
    return ob


def camera(sc, name="cam", lens=35, fstop=None, focus=None, sensor=36):
    cam = bpy.data.objects.new(name, bpy.data.cameras.new(name))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.lens = lens
    cam.data.sensor_width = sensor
    cam.data.sensor_fit = "VERTICAL"  # 9:16: lens describes the tall side, like a phone held upright
    cam.data.clip_start = 0.01
    if fstop:
        cam.data.dof.use_dof = True
        cam.data.dof.aperture_fstop = fstop
        if isinstance(focus, (int, float)):
            cam.data.dof.focus_distance = focus
        elif focus is not None:
            cam.data.dof.focus_object = focus
    return cam


def look_at(ob, target, roll=0.0):
    d = Vector(target) - ob.location
    q = d.to_track_quat("-Z", "Y")
    ob.rotation_euler = q.to_euler()
    ob.rotation_euler.rotate_axis("Z", roll)


def smoother(t):
    t = max(0.0, min(1.0, t))
    return t * t * t * (t * (t * 6 - 15) + 10)


def lerp(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def key_cam_path(cam, f0, f1, pos0, pos1, tgt0, tgt1, lens0=None, lens1=None, roll0=0.0, roll1=0.0, ease=smoother):
    """Bake a camera move frame by frame (exact, no f-curve surprises)."""
    for f in range(f0, f1 + 1):
        t = ease((f - f0) / max(1, f1 - f0))
        cam.location = lerp(pos0, pos1, t)
        look_at(cam, lerp(tgt0, tgt1, t), roll0 + (roll1 - roll0) * t)
        cam.keyframe_insert("location", frame=f)
        cam.keyframe_insert("rotation_euler", frame=f)
        if lens0 is not None:
            cam.data.lens = lens0 + ((lens1 if lens1 is not None else lens0) - lens0) * t
            cam.data.keyframe_insert("lens", frame=f)


def area_light(name, loc, rot, size, energy, color=(1, 1, 1), shape="RECTANGLE", size_y=None):
    l = bpy.data.lights.new(name, "AREA")
    l.shape = shape
    l.size = size
    if size_y:
        l.size_y = size_y
    l.energy = energy
    l.color = color
    ob = bpy.data.objects.new(name, l)
    bpy.context.scene.collection.objects.link(ob)
    ob.location, ob.rotation_euler = loc, rot
    ob.visible_camera = False  # light, not a prop
    ob.visible_glossy = name.startswith("window")  # only the window reflects
    return ob


def sun(name, rot, strength, color=(1, 1, 1), angle_deg=0.5):
    l = bpy.data.lights.new(name, "SUN")
    l.energy = strength
    l.color = color
    l.angle = math.radians(angle_deg)
    ob = bpy.data.objects.new(name, l)
    bpy.context.scene.collection.objects.link(ob)
    ob.rotation_euler = rot
    return ob


def kelvin(k):
    """Approximate blackbody colour (Tanner Helland fit), linear-ish RGB 0..1."""
    t = k / 100
    r = 255 if t <= 66 else 329.698727446 * ((t - 60) ** -0.1332047592)
    g = 99.4708025861 * math.log(t) - 161.1195681661 if t <= 66 else 288.1221695283 * ((t - 60) ** -0.0755148492)
    b = 255 if t >= 66 else (0 if t <= 19 else 138.5177312231 * math.log(t - 10) - 305.0447927307)
    c = [max(0, min(255, v)) / 255 for v in (r, g, b)]
    return tuple(x ** 2.2 for x in c)
