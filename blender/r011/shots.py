"""011 shot renderer. blender -b -P shots.py -- <shot> <out_dir> [preview] [pct=..] [every=..] [still=frame]
Frames are numbered on the reel's global timeline (30 fps, from words.json), so cuts land on words.
Each shot builds its own scene, keys its own motion, and renders only its frames."""
import bpy, math, os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import scene as S
import lib
from mathutils import Vector

F = lambda s: int(round(s * lib.FPS))
# (start s, end s) on the voice timeline; each shot renders [start, end) with a 2-frame tail for safe cuts
T = {
    "S01": (0.0, 2.3), "S02": (2.3, 4.5), "S03": (4.5, 7.4), "S04": (7.4, 11.5), "S05": (11.5, 13.0),
    "S06": (13.0, 15.7), "S07a": (15.7, 19.0), "S07b": (19.0, 22.6), "S08a": (22.6, 25.5), "S08b": (25.5, 28.5),
    "S09": (28.5, 30.9), "S10a": (30.9, 34.0), "S10b": (34.0, 36.8), "S11": (36.8, 40.2), "S12": (40.2, 43.5),
    "S13": (43.5, 45.6), "S14": (45.6, 47.8), "S15": (47.8, 50.1),
}
SUN_BATH = (0.8, 0.3, -0.42)
SUN_SPACE = (-0.8, 0.55, -0.14)
R_BATH = 0.13
DROP_T = 2.3          # Saturn touches the water (end of "bath.")


def rng(shot):
    a, b = T[shot]
    return F(a), F(b) + 1


# ------------------------------------------------------------ bath motion
def saturn_bath_motion(rig, f0, f1, hover_from=None):
    """Hover -> fall -> plunge -> damped bob. Contact at DROP_T. hover_from: start height above water (R units)."""
    fc = F(DROP_T)
    for f in range(f0, f1 + 1):
        t = (f - fc) / lib.FPS
        if t < 0:  # falling: hold, then accelerate (eased gravity)
            h0 = hover_from if hover_from is not None else 3.2
            u = min(1.0, max(0.0, (f - f0) / max(1, fc - f0)))
            z = S.WATER_Z + R_BATH * (S.SUBMERGED_CENTRE + 1.25 + (h0 - 1.25) * (1 - u ** 2.4))
            rig.location.z = z
            rig.rotation_euler = (0.05 * math.sin(f * 0.07), S.TILT, rig.get("yaw", 0) + 0.002 * f)
        else:      # plunge below equilibrium, then bob (damped spring), then the idle float
            z_eq = S.WATER_Z + R_BATH * S.SUBMERGED_CENTRE
            amp = R_BATH * 0.42 * math.exp(-t * 1.6) * math.cos(t * 7.5)
            S.float_pose(rig, R_BATH, S.WATER_Z, f)
            rig.location.z = rig.location.z - (R_BATH * 0.0) - amp + (z_eq - (S.WATER_Z + R_BATH * S.SUBMERGED_CENTRE))
        rig.keyframe_insert("location", frame=f)
        rig.keyframe_insert("rotation_euler", frame=f)


def splash(center, f_contact, n=46, seed=3):
    """Droplets thrown up where Saturn hits (ballistic, keyed per frame), using the water material."""
    random.seed(seed)
    wm = bpy.data.objects["water"].data.materials[0]
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1)
    proto = bpy.context.object; bpy.ops.object.shade_smooth(); proto.data.materials.append(wm); proto.hide_render = True
    for i in range(n):
        o = bpy.data.objects.new(f"drop{i}", proto.data); bpy.context.scene.collection.objects.link(o)
        a = random.uniform(0, 2 * math.pi); sp = random.uniform(0.35, 1.1); up = random.uniform(0.9, 2.1)
        r0 = R_BATH * random.uniform(0.85, 1.05); size = random.uniform(0.003, 0.009)
        for k in range(-1, 26):
            t = max(0, k) / lib.FPS
            p = Vector((center[0] + math.cos(a) * (r0 + sp * t), center[1] + math.sin(a) * (r0 + sp * t), S.WATER_Z + up * t - 4.9 * t * t))
            alive = k >= 0 and p.z > S.WATER_Z - 0.002
            o.location = p; o.scale = (size if alive else 0.0,) * 3
            o.keyframe_insert("location", frame=f_contact + k); o.keyframe_insert("scale", frame=f_contact + k)


def bath_scene(sc, preview, haze=True, ripple_start=None):
    S.bathroom(sc, preview, haze=haze)
    if ripple_start is not None:
        tv = [n for n in bpy.data.objects["water"].data.materials[0].node_tree.nodes if n.label == "time"][0]
        tv.outputs[0].driver_remove("default_value")
        d = tv.outputs[0].driver_add("default_value").driver
        d.type = "SCRIPTED"; d.expression = f"max(0, (frame - {ripple_start}) / {lib.FPS})"
    sat = S.saturn(R_BATH, (0.08, 0.02, 0))
    S.wet(sat)
    k = lib.area_light("kicker", (-0.55, 0.85, 1.05), S._dir_rot((0.6, -0.8, -0.55)), 0.35, 28, lib.kelvin(3400), shape="DISK")
    return sat


# ------------------------------------------------------------ shots
def shot_S01(sc, f0, f1, preview):
    """Wide bathroom, golden light. Saturn hangs above the bath and drops on 'bath.'"""
    sat = bath_scene(sc, preview, ripple_start=F(DROP_T))
    cam_pos = (1.2, -1.9, 1.3)
    S.orient_for_view(sat, cam_pos, 24, SUN_BATH)
    saturn_bath_motion(sat, f0, f1 + 2, hover_from=4.2)
    S.duck((-0.5, 0.16, S.WATER_Z - 0.004), rot_z=math.radians(-60), scale=0.36)
    cam = lib.camera(sc, lens=36, fstop=3.2, focus=sat)
    lib.key_cam_path(cam, f0, f1 + 2, (1.3, -2.02, 1.38), (1.12, -1.8, 1.24), (-0.02, 0.1, 0.92), (0.03, 0.06, 0.66))


def shot_S02(sc, f0, f1, preview):
    """Close: the splash, then Saturn bobs; window reflection across the water."""
    sat = bath_scene(sc, preview, ripple_start=F(DROP_T))
    cam_pos = (1.3, -0.56, 1.0)
    S.orient_for_view(sat, cam_pos, 26, SUN_BATH)
    saturn_bath_motion(sat, f0 - 1, f1 + 2)
    splash((0.08, 0.02), F(DROP_T))
    S.duck((-0.5, 0.16, S.WATER_Z - 0.004), rot_z=math.radians(-60), scale=0.36)
    cam = lib.camera(sc, lens=50, fstop=2.4, focus=sat)
    lib.key_cam_path(cam, f0, f1 + 2, (1.36, -0.6, 1.03), (1.24, -0.52, 0.97), (-0.05, 0.05, S.WATER_Z + 0.08), (-0.02, 0.04, S.WATER_Z + 0.06))


def shot_S05(sc, f0, f1, preview):
    """'Still floats.' The duck drifts in and nudges Saturn; it bobs on."""
    sat = bath_scene(sc, preview, ripple_start=F(DROP_T))
    cam_pos = (0.92, -0.9, 1.1)
    S.orient_for_view(sat, cam_pos, 22, SUN_BATH)
    for f in range(f0, f1 + 3):
        S.float_pose(sat, R_BATH, S.WATER_Z, f); sat.keyframe_insert("location", frame=f); sat.keyframe_insert("rotation_euler", frame=f)
    d = S.duck((-0.2, -0.2, S.WATER_Z - 0.004), rot_z=math.radians(-20), scale=0.36)
    lib.key_cam_path(lib.camera(sc, lens=55, fstop=2.2, focus=sat), f0, f1 + 2, (0.97, -0.96, 1.13), (0.88, -0.86, 1.08),
                     (-0.02, 0.02, S.WATER_Z + 0.03), (0.0, 0.02, S.WATER_Z + 0.03))
    for f in range(f0, f1 + 3):
        u = lib.smoother((f - f0) / max(1, f1 - f0))
        d.location = (-0.22 + 0.13 * u, -0.2 + 0.07 * u, S.WATER_Z - 0.004 + 0.004 * math.sin(f * 0.3))
        d.rotation_euler = (0.03 * math.sin(f * 0.21), 0.03 * math.cos(f * 0.17), math.radians(-20 + 25 * u))
        d.keyframe_insert("location", frame=f); d.keyframe_insert("rotation_euler", frame=f)


def shot_S08(sc, f0, f1, preview, close=False):
    """Cutaway of the bath: the waterline crosses Saturn near the top; 68.7% under water."""
    S.bathroom(sc, preview, haze=False)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -1.0, 0.5))
    cutter = bpy.context.object; cutter.scale = (3, 2.0, 1.4); cutter.hide_render = True
    for name in ("tub", "water"):
        ob = bpy.data.objects[name]
        bpy.context.view_layer.objects.active = ob
        if name == "tub": bpy.ops.object.modifier_apply(modifier="smooth")
        b = ob.modifiers.new("cut", "BOOLEAN"); b.operation = "DIFFERENCE"; b.object = cutter; b.solver = "EXACT"
    va = [n for n in bpy.data.objects["water"].data.materials[0].node_tree.nodes if n.type == "VOLUME_ABSORPTION"][0]
    va.inputs["Color"].default_value = (0.55, 0.86, 0.86, 1); va.inputs["Density"].default_value = 2.6
    sat = S.saturn(R_BATH, (0.0, 0.17, 0)); S.wet(sat)
    rings = [c for c in sat.children if c.name.endswith("_rings")][0]
    rb = rings.modifiers.new("cut", "BOOLEAN"); rb.operation = "DIFFERENCE"; rb.object = cutter; rb.solver = "EXACT"
    solid = rings.modifiers.new("thick", "SOLIDIFY"); solid.thickness = 0.0008
    rings.modifiers.move(1, 0)
    ram = [n for n in rings.data.materials[0].node_tree.nodes if n.type == "MATH" and n.operation == "MULTIPLY"][0]
    ram.inputs[1].default_value = 0.45   # fainter rings: in the diagram the waterline is the subject
    cam_pos = (0.38, -1.25, 0.74)
    S.orient_for_view(sat, cam_pos, 22, SUN_BATH)
    for f in range(f0, f1 + 3):
        S.float_pose(sat, R_BATH, S.WATER_Z, f); sat.keyframe_insert("location", frame=f); sat.keyframe_insert("rotation_euler", frame=f)
    cam = lib.camera(sc, lens=42 if not close else 60, fstop=6.0, focus=sat)
    if not close:
        lib.key_cam_path(cam, f0, f1 + 2, (0.5, -1.38, 0.8), (0.34, -1.2, 0.72), (0.0, 0.17, 0.45), (0.0, 0.17, 0.44), roll0=math.radians(-4), roll1=math.radians(-2))
    else:
        lib.key_cam_path(cam, f0, f1 + 2, (-0.3, -1.05, 0.66), (-0.2, -0.95, 0.6), (0.0, 0.17, 0.5), (0.0, 0.17, 0.5), roll0=math.radians(3), roll1=math.radians(1))


def shot_S09(sc, f0, f1, preview):
    """'But here's the problem.' Crane up and away from the bath; the room darkens as the sun goes."""
    sat = bath_scene(sc, preview, ripple_start=F(DROP_T))
    S.orient_for_view(sat, (0.4, -0.6, 3.0), 20, SUN_BATH)
    for f in range(f0, f1 + 3):
        S.float_pose(sat, R_BATH, S.WATER_Z, f); sat.keyframe_insert("location", frame=f); sat.keyframe_insert("rotation_euler", frame=f)
    cam = lib.camera(sc, lens=30, fstop=8.0, focus=sat)
    lib.key_cam_path(cam, f0, f1 + 2, (0.35, -0.75, 1.25), (0.25, -0.45, 3.4), (0.08, 0.02, 0.45), (0.05, 0.05, 0.4), roll0=0.0, roll1=math.radians(35))
    sun = bpy.data.objects["sun"]
    for f, e in ((f0, 5.5), (f1 + 2, 1.6)):
        sun.data.energy = e; sun.data.keyframe_insert("energy", frame=f)


def shot_S15(sc, f0, f1, preview):
    """'Your bath wouldn't.' Back to the wide: Saturn hangs above the calm bath, and the camera settles
    exactly onto the reel's first frame, so the loop is seamless."""
    sat = bath_scene(sc, preview, ripple_start=f1 + 100)   # calm water, as in frame 0
    S.orient_for_view(sat, (1.2, -1.9, 1.3), 24, SUN_BATH)
    saturn_bath_motion(sat, 0, 2, hover_from=4.2)             # frame-0 pose
    sc.frame_set(0)
    z0, r0 = sat.location.z, tuple(sat.rotation_euler)
    for f in range(f0, f1 + 3):
        sat.location.z = z0 + 0.004 * math.sin(f * 0.08); sat.rotation_euler = r0
        sat.keyframe_insert("location", frame=f); sat.keyframe_insert("rotation_euler", frame=f)
    S.duck((-0.5, 0.16, S.WATER_Z - 0.004), rot_z=math.radians(-60), scale=0.36)
    cam = lib.camera(sc, lens=36, fstop=3.2, focus=sat)
    lib.key_cam_path(cam, f0, f1, (1.55, -2.45, 1.6), (1.3, -2.02, 1.38), (-0.06, 0.14, 1.0), (-0.02, 0.1, 0.92))


def shot_S03(sc, f0, f1, preview):
    """Saturn and Earth at true relative size; slow push."""
    S.space(sc, sun_dir=SUN_SPACE)
    sat = S.saturn(1.0, (0, 0, 0))
    S.orient_for_view(sat, (-0.55, -7.8, 0.35), 16, SUN_SPACE)
    S.earth(S.EARTH_R, (1.05, 0.0, -1.95))
    cam = lib.camera(sc, lens=36)
    lib.key_cam_path(cam, f0, f1 + 2, (-0.75, -8.4, 0.55), (-0.5, -7.5, 0.3), (0.1, 0, -0.75), (0.05, 0, -0.9), roll0=math.radians(-5), roll1=math.radians(-3))
    spin(sat, f0, f1)


def spin(rig, f0, f1, rate=0.0035):
    body = [c for c in rig.children if c.name.endswith("_body")][0]
    for f in (f0, f1 + 3):
        body.rotation_euler.z = rate * f; body.keyframe_insert("rotation_euler", frame=f)
    for fc in body.animation_data.action.fcurves if hasattr(body.animation_data.action, "fcurves") else []:
        for k in fc.keyframe_points: k.interpolation = "LINEAR"


def shot_S04(sc, f0, f1, preview):
    """763 Earths pour into a see-through Saturn (bottom first), camera drifting round."""
    S.space(sc, sun_dir=SUN_SPACE, sun_power=3.6)
    sat = S.saturn(1.0, (0, 0, 0))
    S.orient_for_view(sat, (-0.3, -4.6, 0.75), 14, SUN_SPACE)
    S.ghost(sat)
    S.fill_earths(sat, f0 + 8, f1 - 12)
    cam = lib.camera(sc, lens=40)
    lib.key_cam_path(cam, f0, f1 + 2, (-0.9, -4.7, 0.9), (0.45, -4.55, 0.6), (0, 0, -0.05), (0, 0, -0.1))


def shot_S06(sc, f0, f1, preview):
    """'96% hydrogen': sweeping low over Saturn's cloud bands near the terminator."""
    S.space(sc, sun_dir=(-0.95, 0.25, -0.1), sun_power=4.6)
    sat = S.saturn(1.0, (0, 0, 0))
    sat.rotation_euler = (0, math.radians(8), 0)
    cam = lib.camera(sc, lens=30)
    lib.key_cam_path(cam, f0, f1 + 2, (0.35, -1.55, 0.78), (0.05, -1.5, 0.85), (0.15, 0.4, 1.25), (-0.15, 0.5, 1.3), roll0=math.radians(-18), roll1=math.radians(-10))
    spin(sat, f0, f1, 0.004)


def shot_balance(sc, f0, f1, preview, mode, tip_at):
    S.studio(sc)
    piv, pans = S.balance(tilt_deg=0)
    (lh, lp), (rh, rp) = pans
    if mode == "density":
        w = S.cube_of("water"); w.parent = lp; w.location = (0, 0, 0.071)
        s = S.cube_of("saturn"); s.parent = rp; s.location = (0, 0, 0.071); s.rotation_euler = (0, 0, 0.4)
        focus = piv
    else:
        k = 0.15
        t = S.tub(S.ceramic()); t.scale = (k,) * 3; t.parent = lp; t.location = (0, 0, 0.01)
        wt = S.water_body(S.water_material(strength=0.0), S.WATER_Z); wt.scale = (k,) * 3; wt.parent = lp; wt.location = (0, 0, 0.01)
        sat = S.saturn(0.06, (0, 0, 0), ring_alpha=1.3); sat.parent = rp; sat.location = (0, 0, 0.066)
        S.orient_for_view(sat, (0.0, -3.0, 1.7), 22)
        focus = piv
    # beam starts level, tips (overshoot and settle) at tip_at
    for f in range(f0, f1 + 3):
        t = (f - tip_at) / lib.FPS
        ang = 0.0 if t < 0 else -9.0 * (1 - math.exp(-t * 3.2) * math.cos(t * 9.0))
        S.set_balance(piv, pans, ang, frame=f)
    cam = lib.camera(sc, lens=45, fstop=5.6, focus=focus)
    if mode == "density" and f0 == F(T["S07a"][0]):
        lib.key_cam_path(cam, f0, f1 + 2, (0.75, -2.2, 0.85), (0.55, -1.75, 0.72), (0.34, 0, 0.42), (0.34, 0, 0.42))  # on the Saturn cube
    elif mode == "density":
        lib.key_cam_path(cam, f0, f1 + 2, (0.1, -3.45, 1.1), (0.2, -3.25, 1.05), (0.0, 0, 0.5), (0.0, 0, 0.48))
    else:
        lib.key_cam_path(cam, f0, f1 + 2, (-0.2, -3.0, 1.75), (0.15, -2.85, 1.62), (0.0, 0, 0.45), (0.0, 0, 0.45))


def shot_S11(sc, f0, f1, preview):
    """The bath, big enough for Saturn, towering in space; backlit rim, Earth a speck at the rim."""
    SUN = (-0.55, 0.45, -0.7)
    S.space(sc, sun_dir=SUN, sun_power=4.5, stars=0.09)
    k = 1 / R_BATH
    root, wtr = S.cosmic_tub(k)
    sat = S.saturn(1.0, (0.08 * k, 0.02 * k, 0))
    S.orient_for_view(sat, (11.5, -16.5, 11.5), 22, SUN)
    for f in range(f0, f1 + 3):
        S.float_pose(sat, 1.0, S.WATER_Z * k, f); sat.keyframe_insert("location", frame=f); sat.keyframe_insert("rotation_euler", frame=f)
    S.earth(S.EARTH_R, (-7.4, -1.6, TUB_RIM_Z(k) + 0.9))
    rim = lib.area_light("rim", (-12, 16, 14), S._dir_rot((0.5, -0.6, -0.55)), 8.0, 9000, lib.kelvin(6500), shape="DISK")
    cam = lib.camera(sc, lens=30)
    lib.key_cam_path(cam, f0, f1 + 2, (12.8, -18.0, 12.4), (10.6, -15.4, 10.9), (-0.6, 0.4, 3.0), (-0.4, 0.4, 3.3))


def TUB_RIM_Z(k):
    return S.TUB_H * k


def blob(mat, k):
    """Dense water body shaped like the bath water (basis) with a 'ball' shape key (equal-ish volume sphere)."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=1.0)
    ob = bpy.context.object; ob.name = "blob"; bpy.ops.object.shade_smooth()
    ob.data.materials.append(mat)
    top, bot = S.WATER_Z, 0.12
    base = [v.co.copy() for v in ob.data.vertices]
    ob.shape_key_add(name="basis")
    for v, p in zip(ob.data.vertices, base):
        ph = math.asin(max(-1, min(1, p.z))); th = math.atan2(p.y, p.x)
        rho = min(1.0, math.cos(ph) * 1.8)
        u = (math.sin(ph) + 1) / 2; u = u * u * (3 - 2 * u)
        z = bot + (top - bot) * u
        sfl = S._flare(z)
        a_, b_ = S.TUB_A * sfl - S.TUB_WALL, S.TUB_B * sfl - S.TUB_WALL
        c, s_ = math.cos(th), math.sin(th)
        x = a_ * math.copysign(abs(c) ** (2 / S.TUB_N), c) * rho
        y = b_ * math.copysign(abs(s_) ** (2 / S.TUB_N), s_) * rho
        v.co = Vector((x, y, z))
    ob.data.shape_keys.key_blocks["basis"].data.foreach_set("co", [c for v in ob.data.vertices for c in v.co])
    ball = ob.shape_key_add(name="ball")
    for i, p in enumerate(base):
        ball.data[i].co = Vector((0, 0, 0.95)) + p * (1.05 / k)   # crushed to about Saturn's size (S13 matches)
    ob.scale = (k,) * 3
    return ob, ball


def shot_S12(sc, f0, f1, preview):
    """'Its own gravity crushes it into a ball': the bath water heaves up out of the tub and rounds itself into a sphere."""
    S.space(sc, sun_dir=(-0.75, 0.6, -0.25), sun_power=4.0)
    k = 1 / R_BATH
    root, wtr = S.cosmic_tub(k)
    wtr.hide_render = True
    ob, ball = blob(S.water_planet(0.01, (0, 0, -999)).data.materials[0], k)   # ocean material on the blob
    bpy.data.objects["water_planet"].hide_render = True
    bpy.data.objects["water_planet_air"].hide_render = True
    sat = S.saturn(1.0, (0.08 * k, 0.02 * k, 0))
    S.orient_for_view(sat, (14.0, -22.0, 12.5), 20, (-0.75, 0.6, -0.25))
    for f in range(f0, f1 + 3):
        u = lib.smoother(min(1.0, (f - f0) / max(1, f1 - f0) * 1.2))
        ball.value = u; ball.keyframe_insert("value", frame=f)
        S.float_pose(sat, 1.0, S.WATER_Z * k, f)
        base = Vector((0.08 * k, 0.02 * k, sat.location.z))
        sat.location = base + Vector((4.2 * u, -0.6 * u, 2.2 * u))   # pushed aside as the water rises
        sat.keyframe_insert("location", frame=f); sat.keyframe_insert("rotation_euler", frame=f)
    cam = lib.camera(sc, lens=30)
    lib.key_cam_path(cam, f0, f1 + 2, (13.5, -23.0, 12.0), (14.0, -25.5, 10.0), (0.6, 0.5, 2.6), (2.6, 0.0, 6.6))


def shot_S13(sc, f0, f1, preview):
    """The water planet beside Saturn."""
    S.space(sc, sun_dir=(-0.75, 0.6, -0.25), sun_power=4.0)
    sat = S.saturn(1.0, (1.95, 0.0, 1.05))
    S.orient_for_view(sat, (-1.2, -8.2, 0.6), 14, (-0.75, 0.6, -0.25))
    wp = S.water_planet(0.93, (-0.5, 0.0, -1.0))
    cam = lib.camera(sc, lens=38)
    lib.key_cam_path(cam, f0, f1 + 2, (-1.6, -9.2, 0.9), (-1.15, -8.0, 0.55), (0.4, 0, -0.1), (0.35, 0, -0.15), roll0=math.radians(-7), roll1=math.radians(-4))
    spin(sat, f0, f1)


def shot_S14(sc, f0, f1, preview):
    """'Saturn would be fine.' Saturn alone, serene, the camera easing round the rings."""
    S.space(sc, sun_dir=SUN_SPACE)
    sat = S.saturn(1.0, (0, 0, 0))
    S.orient_for_view(sat, (2.0, -6.4, 1.4), 18, SUN_SPACE)
    cam = lib.camera(sc, lens=40)
    lib.key_cam_path(cam, f0, f1 + 2, (2.6, -6.6, 1.7), (1.6, -6.2, 1.15), (0, 0, 0.1), (0, 0, 0))
    spin(sat, f0, f1)


SHOTS = {
    "S01": shot_S01, "S02": shot_S02, "S03": shot_S03, "S04": shot_S04, "S05": shot_S05, "S06": shot_S06,
    "S07a": lambda sc, a, b, p: shot_balance(sc, a, b, p, "density", F(19.3)),
    "S07b": lambda sc, a, b, p: shot_balance(sc, a, b, p, "density", F(21.9)),
    "S08a": shot_S08, "S08b": lambda sc, a, b, p: shot_S08(sc, a, b, p, close=True),
    "S09": shot_S09,
    "S10a": lambda sc, a, b, p: shot_S08(sc, a, b, p),
    "S10b": lambda sc, a, b, p: shot_balance(sc, a, b, p, "bath", F(36.0)),
    "S11": shot_S11, "S12": shot_S12, "S13": shot_S13, "S14": shot_S14, "S15": shot_S15,
}
SAMPLES = {"bath": 40, "space": 32, "studio": 40}
KIND = {s: ("space" if s in ("S03", "S04", "S06", "S11", "S12", "S13", "S14") else "studio" if s in ("S07a", "S07b", "S10b") else "bath") for s in T}


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:]
    shot, out_dir = args[0], args[1]
    preview = "preview" in args
    pct = int(next((a.split("=")[1] for a in args if a.startswith("pct=")), "100"))
    every = int(next((a.split("=")[1] for a in args if a.startswith("every=")), "1"))
    still = next((int(a.split("=")[1]) for a in args if a.startswith("still=")), None)
    f0, f1 = rng(shot)
    sc = lib.reset()
    lib.setup_render(sc, samples=SAMPLES[KIND[shot]], preview=preview)
    sc.render.resolution_percentage = pct
    SHOTS[shot](sc, f0, f1, preview)
    sc.frame_start, sc.frame_end, sc.frame_step = f0, f1, every
    os.makedirs(out_dir, exist_ok=True)
    if still is not None:
        sc.frame_set(still)
        sc.render.filepath = os.path.join(out_dir, f"{shot}_{still:04d}.jpg")
        bpy.ops.render.render(write_still=True)
    else:
        sc.render.filepath = os.path.join(out_dir, f"{shot}_####")
        bpy.ops.render.render(animation=True)
    print("done", shot, f0, f1)
