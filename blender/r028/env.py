"""Honolulu seafront at night, 1962, for reel 028 (Starfish Prime).

World axes: the road runs away from the camera along +Y; the ocean is on the left (-X), the palms and lamps line both
kerbs. The burst sits 10-13 degrees above the horizon (Vittitoe 1989), a little left of the road, over the water.
- sky(): one world shader holds the night gradient, stars, the burst (core, halo, flash fill) and the aurora curtains,
  each driven by a named Value node so shots can key them
- seafront(): wet asphalt, kerb, promenade, sea wall, displaced sand, animated ocean, headland, hotel, palms, lamps
"""
import math, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix
import lib

BURST_AZ, BURST_EL = math.radians(-1.5), math.radians(11.0)     # azimuth from +Y (negative = towards the sea)
BURST_DIR = Vector((math.sin(BURST_AZ) * math.cos(BURST_EL), math.cos(BURST_AZ) * math.cos(BURST_EL), math.sin(BURST_EL)))
LAMP_Y = [6 + 9.5 * i for i in range(11)]
LAMP_X = 3.75


def nodes(nt):
    N, L = nt.nodes, nt.links
    def n(kind, props=None, **ins):
        x = N.new(kind)
        for k, v in (props or {}).items(): setattr(x, k, v)
        for k, v in ins.items():
            k = int(k[1:]) if k[0] == "_" and k[1:].isdigit() else k.replace("_", " ")
            if hasattr(v, "links") and hasattr(v, "is_output"): L.new(v, x.inputs[k])
            else: x.inputs[k].default_value = v
        return x
    def m(op, a, b=0.0, c=None, clamp=False):
        x = N.new("ShaderNodeMath"); x.operation = op; x.use_clamp = clamp
        for i, v in enumerate((a, b) if c is None else (a, b, c)):
            if hasattr(v, "is_output"): L.new(v, x.inputs[i])
            else: x.inputs[i].default_value = v
        return x.outputs[0]
    return N, L, n, m


def val(nt, name, v):
    x = nt.nodes.new("ShaderNodeValue"); x.name = x.label = name; x.outputs[0].default_value = v
    return x.outputs[0]


def key(idb, name, pts):
    """pts: [(frame, value)] on a named Value node of a material or world."""
    s = idb.node_tree.nodes[name].outputs[0]
    for f, v in pts:
        s.default_value = v; s.keyframe_insert("default_value", frame=f)


def newmat(name):
    m = bpy.data.materials.new(name)
    return m, m.node_tree, m.node_tree.nodes["Principled BSDF"]


# ---------------------------------------------------------------------------------------------- sky
def sky(sc):
    w = bpy.data.worlds.new("sky"); sc.world = w
    nt = w.node_tree; nt.nodes.clear()
    N, L, n, m = nodes(nt)
    d = n("ShaderNodeTexCoord").outputs["Generated"]
    sep = n("ShaderNodeSeparateXYZ", _0=d); x, y, z = sep.outputs
    up = m("MAXIMUM", z, 0.0)
    def vm(op, a, b):
        v = N.new("ShaderNodeVectorMath"); v.operation = op
        for i, q in enumerate((a, b)):
            if hasattr(q, "is_output"): L.new(q, v.inputs[i])
            else: v.inputs[i].default_value = q
        return v
    def rgb(col, fac):          # colour * scalar
        v = N.new("ShaderNodeVectorMath"); v.operation = "SCALE"
        if hasattr(col, "is_output"): L.new(col, v.inputs[0])
        else: v.inputs[0].default_value = col
        if hasattr(fac, "is_output"): L.new(fac, v.inputs["Scale"])
        else: v.inputs["Scale"].default_value = fac
        return v.outputs[0]
    add = lambda *c: __import__("functools").reduce(lambda a, b: vm("ADD", a, b).outputs[0], c)
    # night: deep blue, a touch lighter at the horizon
    hz = m("POWER", m("SUBTRACT", 1.0, up), 7.0)
    night = add(rgb((0.0035, 0.007, 0.018), 1.0), rgb((0.010, 0.017, 0.030), hz))
    # stars
    env = n("ShaderNodeTexEnvironment", _0=n("ShaderNodeMapping", Vector=d, Rotation=(0.5, 0.35, 2.2)).outputs[0])
    env.image = bpy.data.images.load(lib.A("planets", "8k_stars_milky_way.jpg"), check_existing=True)
    st = rgb(env.outputs["Color"], m("MULTIPLY", val(nt, "stars", 0.6), m("MINIMUM", m("MULTIPLY", up, 5.0), 1.0)))
    # burst: angle from its direction
    ang = m("ARCCOSINE", m("MINIMUM", vm("DOT_PRODUCT", d, tuple(BURST_DIR)).outputs["Value"], 0.999999))
    rad = val(nt, "burst_r", 0.02)                              # angular radius of the ball
    q = m("DIVIDE", ang, rad)
    core = m("EXPONENT", m("MULTIPLY", m("POWER", q, 2.2), -1.0))
    shell = m("EXPONENT", m("MULTIPLY", m("POWER", m("DIVIDE", m("SUBTRACT", q, 1.75), 0.45), 2.0), -1.0))
    halo = m("DIVIDE", 1.0, m("ADD", 1.0, m("POWER", m("DIVIDE", ang, 0.11), 2.0)))
    burst = add(rgb((1.0, 0.97, 0.90), m("MULTIPLY", core, val(nt, "core", 0.0))),
                rgb((0.25, 1.0, 0.45), m("MULTIPLY", shell, val(nt, "shell", 0.0))),
                rgb((0.72, 0.88, 1.0), m("MULTIPLY", halo, val(nt, "halo", 0.0))))
    # flash: the whole dome goes daylight, brighter and paler low down
    day = add(rgb((0.10, 0.30, 0.85), 1.0), rgb((0.60, 0.62, 0.55), m("POWER", m("SUBTRACT", 1.0, up), 4.0)))
    flash = rgb(day, val(nt, "flash", 0.0))
    # aurora: curtains = noise stretched along field lines that fan out of the burst
    T = val(nt, "aur_t", 0.0)
    az = m("ARCTAN2", x, y)
    fan = m("DIVIDE", m("SUBTRACT", az, BURST_AZ), m("ADD", 0.35, m("MULTIPLY", up, 1.5)))
    warp = n("ShaderNodeTexNoise", {"noise_dimensions": "4D"}, Vector=n("ShaderNodeCombineXYZ", _0=m("MULTIPLY", fan, 1.6), _1=m("MULTIPLY", up, 2.2)).outputs[0], W=m("MULTIPLY", T, 0.35), Scale=1.6, Detail=3.0).outputs[0]
    fw = m("ADD", fan, m("MULTIPLY", m("SUBTRACT", warp, 0.5), 0.42))
    ray = n("ShaderNodeTexNoise", {"noise_dimensions": "4D"}, Vector=n("ShaderNodeCombineXYZ", _0=m("MULTIPLY", fw, 13.0), _1=m("MULTIPLY", up, 0.22)).outputs[0], W=T, Scale=2.0, Detail=5.0, Roughness=0.62).outputs[0]
    band = n("ShaderNodeTexNoise", {"noise_dimensions": "4D"}, Vector=n("ShaderNodeCombineXYZ", _0=m("MULTIPLY", fw, 1.3), _1=m("MULTIPLY", up, 1.1)).outputs[0], W=m("MULTIPLY", T, 0.5), Scale=1.7, Detail=2.0).outputs[0]
    rays = m("MULTIPLY", m("POWER", m("MULTIPLY", ray, 1.62), 8.0), m("MULTIPLY", m("MAXIMUM", m("SUBTRACT", band, 0.40), 0.0), 3.6))
    env_h = m("MULTIPLY", m("MINIMUM", m("MULTIPLY", up, 9.0), 1.0), m("EXPONENT", m("MULTIPLY", up, -1.1)))
    aur = m("MULTIPLY", rays, env_h)
    ramp = n("ShaderNodeValToRGB", Fac=m("ADD", m("MULTIPLY", up, 1.05), m("MULTIPLY", m("SUBTRACT", warp, 0.5), 0.35)))
    e = ramp.color_ramp; e.elements[0].position = 0.05; e.elements[0].color = (0.16, 0.80, 0.42, 1)
    e.elements[1].position = 0.85; e.elements[1].color = (0.55, 0.02, 0.16, 1)
    for p, c in ((0.24, (0.55, 0.62, 0.30, 1)), (0.36, (1.0, 0.10, 0.12, 1))):
        k = e.elements.new(p); k.color = c
    glow = m("MULTIPLY", env_h, m("MULTIPLY", band, 0.07))
    aurora = rgb(ramp.outputs["Color"], m("MULTIPLY", m("ADD", aur, glow), val(nt, "aurora", 0.0)))
    # below the horizon stays dark
    tot = rgb(add(night, st, burst, flash, aurora), m("MINIMUM", m("MAXIMUM", m("ADD", m("MULTIPLY", z, 60.0), 1.0), 0.02), 1.0))
    bg = n("ShaderNodeBackground", Color=tot, Strength=1.0)
    L.new(bg.outputs[0], n("ShaderNodeOutputWorld").inputs["Surface"])
    w.cycles.sampling_method = "MANUAL"; w.cycles.sample_map_resolution = 2048
    # the burst as a light source: a hard, tiny-disc sun
    s = bpy.data.lights.new("burst_sun", "SUN"); s.energy = 0.0; s.angle = math.radians(1.6); s.color = (1.0, 0.97, 0.90)
    o = bpy.data.objects.new("burst_sun", s); sc.collection.objects.link(o)
    o.rotation_euler = BURST_DIR.to_track_quat("Z", "Y").to_euler()
    return w


def burst_light(pts):
    s = bpy.data.lights["burst_sun"]
    for f, v in pts: s.energy = v; s.keyframe_insert("energy", frame=f)


# ------------------------------------------------------------------------------------------ ground
def asphalt():
    m_, nt, p = newmat("asphalt"); N, L, n, m = nodes(nt)
    c = n("ShaderNodeTexCoord").outputs["Object"]
    agg = n("ShaderNodeTexVoronoi", Vector=c, Scale=95.0).outputs["Distance"]
    fine = n("ShaderNodeTexNoise", Vector=c, Scale=240.0, Detail=3.0).outputs[0]
    big = n("ShaderNodeTexNoise", Vector=c, Scale=0.55, Detail=6.0, Roughness=0.6).outputs[0]
    wet = n("ShaderNodeMapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=big, _1=0.44, _2=0.60).outputs[0]
    col = n("ShaderNodeMix", {"data_type": "RGBA"}, _0=m("MULTIPLY", fine, 0.9), _6=(0.018, 0.018, 0.020, 1), _7=(0.075, 0.072, 0.068, 1)).outputs[2]
    dark = n("ShaderNodeMix", {"data_type": "RGBA"}, _0=wet, _6=col, _7=(0.012, 0.012, 0.014, 1)).outputs[2]
    # worn centre line
    sx = n("ShaderNodeSeparateXYZ", _0=c)
    line = m("MULTIPLY", m("LESS_THAN", m("ABSOLUTE", sx.outputs[0]), 0.06), m("LESS_THAN", m("FRACT", m("DIVIDE", sx.outputs[1], 5.0)), 0.55))
    line = m("MULTIPLY", line, m("GREATER_THAN", fine, 0.42))
    L.new(n("ShaderNodeMix", {"data_type": "RGBA"}, _0=m("MULTIPLY", line, 0.8), _6=dark, _7=(0.50, 0.44, 0.26, 1)).outputs[2], p.inputs["Base Color"])
    L.new(m("ADD", m("MULTIPLY", m("SUBTRACT", 1.0, wet), 0.42), 0.045), p.inputs["Roughness"])
    b = n("ShaderNodeBump", Strength=0.55, Distance=0.006, Height=m("MULTIPLY", m("ADD", agg, m("MULTIPLY", fine, 0.5)), m("SUBTRACT", 1.0, m("MULTIPLY", wet, 0.93))))
    L.new(b.outputs[0], p.inputs["Normal"])
    return m_


def concrete(name="concrete", base=(0.30, 0.29, 0.27), joints=1.5):
    m_, nt, p = newmat(name); N, L, n, m = nodes(nt)
    c = n("ShaderNodeTexCoord").outputs["Object"]
    a = n("ShaderNodeTexNoise", Vector=c, Scale=2.2, Detail=8.0, Roughness=0.65).outputs[0]
    f = n("ShaderNodeTexNoise", Vector=c, Scale=70.0, Detail=4.0).outputs[0]
    col = n("ShaderNodeMix", {"data_type": "RGBA"}, _0=a, _6=(*[v * 0.45 for v in base], 1), _7=(*[v * 1.25 for v in base], 1)).outputs[2]
    y = n("ShaderNodeSeparateXYZ", _0=c).outputs[1]
    j = m("LESS_THAN", m("ABSOLUTE", m("SUBTRACT", m("FRACT", m("DIVIDE", y, joints)), 0.5)), 0.006)
    L.new(n("ShaderNodeMix", {"data_type": "RGBA"}, _0=j, _6=col, _7=(0.02, 0.02, 0.02, 1)).outputs[2], p.inputs["Base Color"])
    L.new(m("ADD", 0.35, m("MULTIPLY", a, 0.5)), p.inputs["Roughness"])
    L.new(n("ShaderNodeBump", Strength=0.5, Distance=0.01, Height=m("SUBTRACT", m("ADD", m("MULTIPLY", f, 0.3), m("MULTIPLY", a, 0.6)), j)).outputs[0], p.inputs["Normal"])
    return m_


def box(name, lo, hi, mat, bevel=0.02):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    lo, hi = Vector(lo), Vector(hi)
    for v in bm.verts: v.co = Vector((lo[i] + (v.co[i] + 0.5) * (hi[i] - lo[i]) for i in range(3)))
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect="EDGES", profile=0.6)
    return lib.obj_from_bm(name, bm, mat, smooth=False)


def grid(name, x0, x1, y0, y1, nx, ny, zf, mat):
    xs, ys = np.linspace(x0, x1, nx), np.linspace(y0, y1, ny)
    X, Y = np.meshgrid(xs, ys); Z = zf(X, Y)
    co = np.stack([X, Y, Z], -1).reshape(-1, 3)
    i = np.arange(nx * ny).reshape(ny, nx)
    q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new(name); me.from_pydata(co.tolist(), [], q.tolist()); me.shade_smooth()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat)
    return o


def fbm(X, Y, s, seed=0, oct_=4):
    r = np.random.default_rng(seed); out = 0; a = 1.0
    for k in range(oct_):
        for _ in range(3):
            th, ph = r.uniform(0, 2 * np.pi, 2); out = out + a * np.sin((X * np.cos(th) + Y * np.sin(th)) * s * 2 ** k + ph)
        a *= 0.5
    return out / 4.0


def sand_mat():
    m = lib.pbr("sand", "coast_sand_01", scale=1.0, bump=1.0)
    nt = m.node_tree
    mp = next(n for n in nt.nodes if n.type == "MAPPING"); tc = next(n for n in nt.nodes if n.type == "TEX_COORD")
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"]); mp.inputs["Scale"].default_value = (0.45,) * 3
    return m


def ocean(t_scale=1.0):
    """Two ocean-modifier sheets: a detailed near one and a coarse one to the horizon, both animated by time."""
    m_, nt, p = newmat("ocean"); N, L, n, m = nodes(nt)
    p.inputs["Base Color"].default_value = (0.004, 0.016, 0.022, 1); p.inputs["Roughness"].default_value = 0.09
    p.inputs["IOR"].default_value = 1.33
    c = n("ShaderNodeTexCoord").outputs["Object"]
    t = val(nt, "t", 0.0)
    r1 = n("ShaderNodeTexNoise", {"noise_dimensions": "4D"}, Vector=c, W=t, Scale=1.6, Detail=6.0, Roughness=0.62).outputs[0]
    L.new(n("ShaderNodeBump", Strength=0.35, Distance=0.12, Height=r1).outputs[0], p.inputs["Normal"])
    obs = []
    for nm, size, rep, res, loc, sc_ in (("sea_near", 60, 2, 15, (-68.0, 48.0, -1.15), 0.55), ("sea_far", 400, 5, 9, (-820.0, 1050.0, -1.6), 0.8)):
        me = bpy.data.meshes.new(nm); o = bpy.data.objects.new(nm, me); bpy.context.scene.collection.objects.link(o)
        me.from_pydata([(0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0)], [], [(0, 1, 2, 3)])
        md = o.modifiers.new("ocean", "OCEAN"); md.geometry_mode = "GENERATE"
        md.repeat_x = md.repeat_y = rep; md.resolution = md.viewport_resolution = res; md.spatial_size = size
        md.wave_scale = sc_; md.choppiness = 1.0; md.wind_velocity = 7.0; md.wave_alignment = 0.35; md.random_seed = 4
        md.time = 0.0; md.keyframe_insert("time", frame=0); md.time = 60.0 * t_scale; md.keyframe_insert("time", frame=1800)
        o.location = loc; me.materials.append(m_); obs.append(o)
    key(m_, "t", [(0, 0.0), (1800, 26.0)])
    linear(m_.node_tree); [linear(o) for o in obs]
    return obs


def linear(idb):
    ad = idb.animation_data
    if not ad or not ad.action: return
    act = ad.action
    cbs = [act] if hasattr(act, "fcurves") else [cb for ly in act.layers for st in ly.strips for cb in st.channelbags]
    for cb in cbs:
        for fc in cb.fcurves:
            for k in fc.keyframe_points: k.interpolation = "LINEAR"


# ------------------------------------------------------------------------------------------- palms
def palm_mats():
    b, nt, p = newmat("palm_bark"); N, L, n, m = nodes(nt)
    uv = n("ShaderNodeTexCoord").outputs["UV"]; v = n("ShaderNodeSeparateXYZ", _0=uv).outputs[1]
    nz = n("ShaderNodeTexNoise", Vector=uv, Scale=14.0, Detail=6.0).outputs[0]
    ring = m("POWER", m("FRACT", m("ADD", m("MULTIPLY", v, 46.0), m("MULTIPLY", nz, 0.5))), 3.0)
    L.new(n("ShaderNodeMix", {"data_type": "RGBA"}, _0=m("MULTIPLY", nz, m("SUBTRACT", 1.0, m("MULTIPLY", ring, 0.6))), _6=(0.045, 0.034, 0.026, 1), _7=(0.30, 0.25, 0.20, 1)).outputs[2], p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.85
    L.new(n("ShaderNodeBump", Strength=0.9, Distance=0.03, Height=m("ADD", ring, m("MULTIPLY", nz, 0.4))).outputs[0], p.inputs["Normal"])
    f, nt, p = newmat("palm_leaf"); N, L, n, m = nodes(nt)
    rnd = n("ShaderNodeObjectInfo").outputs["Random"]; g = n("ShaderNodeTexNoise", Vector=n("ShaderNodeTexCoord").outputs["Object"], Scale=3.0).outputs[0]
    col = n("ShaderNodeMix", {"data_type": "RGBA"}, _0=m("MULTIPLY", m("ADD", rnd, g), 0.5), _6=(0.018, 0.060, 0.010, 1), _7=(0.10, 0.17, 0.030, 1)).outputs[2]
    L.new(col, p.inputs["Base Color"]); p.inputs["Roughness"].default_value = 0.38; p.inputs["Coat Weight"].default_value = 0.25
    tr = n("ShaderNodeBsdfTranslucent", Color=(0.16, 0.30, 0.04, 1)); mx = n("ShaderNodeMixShader", _0=0.35)
    L.new(p.outputs[0], mx.inputs[1]); L.new(tr.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N["Material Output"].inputs["Surface"])
    return b, f


def frond_mesh(seed, mat):
    """One coconut frond along +X: an arching rachis with ~70 pairs of drooping leaflets."""
    r = random.Random(seed); V, F = [], []
    Lh = 3.4; droop = r.uniform(0.85, 1.5); K = 74
    def rach(s): a = 0.55 - droop * s; return a
    pts, ang = [Vector((0, 0, 0))], []
    for i in range(K):
        s = i / K; a = 0.5 - (droop + 0.5) * s ** 1.25; ang.append(a); pts.append(pts[-1] + Vector((math.cos(a), 0, math.sin(a))) * Lh / K)
    for i in range(K):                                   # rachis: thin 4-sided tube
        w = 0.026 * (1 - i / K) + 0.004; p, q = pts[i], pts[i + 1]; b = len(V)
        for P in (p, q): V += [P + Vector((0, w, 0)), P + Vector((0, 0, w)), P + Vector((0, -w, 0)), P + Vector((0, 0, -w))]
        F += [(b + j, b + (j + 1) % 4, b + 4 + (j + 1) % 4, b + 4 + j) for j in range(4)]
        if i < 7: continue
        s = i / K; ln = 0.78 * math.sin(math.pi * min(1, 0.16 + 0.86 * s)) ** 0.7 * r.uniform(0.85, 1.1) + 0.05
        t = Vector((math.cos(ang[i]), 0, math.sin(ang[i])))
        for sd in (1, -1):
            if r.random() < 0.05: continue
            fwd = 0.45 + 0.7 * s; d = (t * fwd + Vector((0, sd, 0.12 - 0.1 * r.random()))).normalized(); wv = t * 0.021
            prev = None; pos = p.copy(); dd = d.copy()
            for k in range(5):
                u = k / 4; ww = wv * (1 - u) ** 0.6 * (0.6 + 1.6 * u if u < 0.3 else 1.08)
                b = len(V); V += [pos - ww, pos + ww]
                if prev is not None: F.append((prev, prev + 1, b + 1, b))
                prev = b; dd = (dd + Vector((0, 0, -0.26 * (0.6 + s)))).normalized(); pos = pos + dd * ln / 4
    me = bpy.data.meshes.new(f"frond{seed}"); me.from_pydata([tuple(v) for v in V], [], F); me.shade_smooth(); me.materials.append(mat)
    return me


def palms(spots, sway_frames=(0, 1500)):
    """spots: [(x, y, height, lean_dir_rad, lean)]. Fronds are linked meshes on empties that sway in the trade wind."""
    bark, leaf = palm_mats(); fr = [frond_mesh(i, leaf) for i in range(6)]
    coco = lib.principled("coconut", (0.05, 0.035, 0.015, 1), 0.6); r = random.Random(5); col = bpy.context.scene.collection
    for pi, (px, py, h, ld, lean) in enumerate(spots):
        cu = bpy.data.curves.new(f"trunk{pi}", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = 0.13; cu.bevel_resolution = 5; cu.resolution_u = 14
        sp = cu.splines.new("BEZIER"); sp.bezier_points.add(2)
        P = [Vector((0, 0, -0.3)), Vector((math.cos(ld) * lean * 0.55, math.sin(ld) * lean * 0.55, h * 0.5)), Vector((math.cos(ld) * lean, math.sin(ld) * lean, h))]
        for bp, p, rd in zip(sp.bezier_points, P, (1.35, 0.85, 0.72)):
            bp.co = p; bp.radius = rd; bp.handle_left_type = bp.handle_right_type = "AUTO"
        cu.materials.append(bark); o = bpy.data.objects.new(f"trunk{pi}", cu); col.objects.link(o); o.location = (px, py, 0)
        top = Vector((px, py, 0)) + P[2]
        crown = bpy.data.objects.new(f"crown{pi}", None); col.objects.link(crown); crown.location = top
        n_ = r.randint(21, 26)
        for k in range(n_):
            tier = k / n_; f = bpy.data.objects.new(f"fr{pi}_{k}", r.choice(fr)); col.objects.link(f); f.parent = crown
            yaw = k * 2.39996 + r.uniform(-0.2, 0.2); pitch = 0.55 - 1.45 * tier + r.uniform(-0.1, 0.1); s = r.uniform(0.85, 1.12)
            f.rotation_mode = "XYZ"; f.scale = (s, s, s); ph = r.uniform(0, 6.28); w = r.uniform(1.5, 2.3)
            for fr_ in range(sway_frames[0], sway_frames[1] + 1, 6):
                t = fr_ / 30
                f.rotation_euler = (0.10 * math.sin(w * 1.3 * t + ph), -pitch + 0.055 * math.sin(w * t + ph) - 0.02 * math.sin(0.6 * t + px), yaw + 0.035 * math.sin(0.8 * w * t + ph))
                f.keyframe_insert("rotation_euler", frame=fr_)
        for k in range(7):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.12, location=top + Vector((math.cos(k * 0.9) * 0.24, math.sin(k * 0.9) * 0.24, -0.22 - 0.08 * (k % 2))))
            c = bpy.context.object; c.scale.z = 1.2; c.data.materials.append(coco); bpy.ops.object.shade_smooth()


# ------------------------------------------------------------------------------------------- lamps
def lamps(ys=LAMP_Y, xs=(-LAMP_X, LAMP_X)):
    """1960s series-circuit street lamps: fluted post, curved arm, enamel 'radial wave' shade, bare bulb.
    Each lamp gets its own bulb material + point light, so shots can kill them one string at a time."""
    metal = lib.principled("lamp_metal", (0.055, 0.075, 0.065, 1), 0.42, 0.6)
    enamel = lib.principled("lamp_enamel", (0.80, 0.78, 0.70, 1), 0.22); enamel.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = 0.6
    green = lib.principled("lamp_green", (0.015, 0.075, 0.045, 1), 0.25); green.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = 0.8
    def smooth(P, k=7):                                      # Catmull-Rom, so close-ups show curves, not facets
        Q = [P[0]] + list(P) + [P[-1]]; o = []
        cr = lambda a, b, c, d, t: 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
        for i in range(1, len(Q) - 2):
            for j in range(k): o.append((max(0.0, cr(*(q[0] for q in Q[i - 1:i + 3]), j / k)), cr(*(q[1] for q in Q[i - 1:i + 3]), j / k)))
        return o + [P[-1]]
    def lathe(name, prof, mat, seg=40, flute=0.0, nf=12, wave=0.0):
        V, F = [], []
        for r, z in prof:
            for k in range(seg):
                a = 2 * math.pi * k / seg; rr = r * (1 + flute * math.cos(nf * a)); zz = z + wave * r * r * math.cos(14 * a)
                V.append((rr * math.cos(a), rr * math.sin(a), zz))
        for i in range(len(prof) - 1):
            for k in range(seg): F.append((i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k))
        me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); me.shade_smooth(); me.materials.append(mat); return me
    H = 5.4
    post = lathe("post", [(0.20, 0), (0.20, 0.10), (0.15, 0.14), (0.14, 0.75), (0.165, 0.80), (0.10, 0.88), (0.085, 1.2), (0.058, H - 0.1), (0.075, H - 0.06), (0.075, H), (0.03, H + 0.06), (0.0, H + 0.13)], metal, 48, 0.035)
    shade = lathe("shade", [(0.05, 0.14), (0.085, 0.10), (0.10, 0.02), (0.16, -0.005), (0.33, -0.05), (0.335, -0.058), (0.33, -0.062), (0.16, -0.02), (0.07, -0.015)], enamel, 112, wave=0.16)
    neck = lathe("neck", [(0.0, 0.26), (0.05, 0.25), (0.062, 0.12), (0.09, 0.09), (0.085, 0.0), (0.05, -0.05), (0.0, -0.05)], green, 128)
    bulb = lathe("bulb", smooth([(0.026, 0.0), (0.028, -0.03), (0.045, -0.065), (0.064, -0.11), (0.066, -0.14), (0.052, -0.18), (0.026, -0.203), (0.0, -0.208)]), metal, 96)
    out = []; col = bpy.context.scene.collection
    for sx in xs:
        for i, y in enumerate(ys):
            sg = -1 if sx > 0 else 1; base = Vector((sx, y, 0.14))
            for me, loc in ((post, base),):
                o = bpy.data.objects.new("post", me); col.objects.link(o); o.location = loc
            cu = bpy.data.curves.new("arm", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = 0.026; cu.bevel_resolution = 4
            sp = cu.splines.new("BEZIER"); sp.bezier_points.add(2)
            for bp, p in zip(sp.bezier_points, ((0, 0, H - 0.35), (sg * 0.5, 0, H + 0.12), (sg * 1.05, 0, H - 0.02))):
                bp.co = p; bp.handle_left_type = bp.handle_right_type = "AUTO"
            cu.materials.append(metal); a = bpy.data.objects.new("arm", cu); col.objects.link(a); a.location = base
            hd = base + Vector((sg * 1.05, 0, H - 0.26))
            for me in (shade, neck):
                o = bpy.data.objects.new(me.name, me); col.objects.link(o); o.location = hd
            m_, nt, p = newmat("bulb_mat"); N, L, n, m = nodes(nt); on = val(nt, "on", 1.0)
            L.new(m("MULTIPLY", on, 42.0), p.inputs["Emission Strength"]); p.inputs["Emission Color"].default_value = (1.0, 0.56, 0.22, 1)
            p.inputs["Base Color"].default_value = (0.75, 0.75, 0.72, 1); p.inputs["Roughness"].default_value = 0.18
            bm_ = bulb.copy(); bm_.materials.clear(); bm_.materials.append(m_)
            b = bpy.data.objects.new("bulb", bm_); col.objects.link(b); b.location = hd + Vector((0, 0, -0.02)); b.visible_shadow = False
            l = bpy.data.lights.new("lamp", "SPOT"); l.color = (1.0, 0.60, 0.27); l.energy = 420.0; l.shadow_soft_size = 0.06; l.spot_size = math.radians(158); l.spot_blend = 0.5
            lo = bpy.data.objects.new("lamp", l); col.objects.link(lo); lo.location = hd + Vector((0, 0, -0.14))
            out.append(dict(x=sx, y=y, mat=m_, light=l, head=hd, e=l.energy))
    return out


def lamp_keys(lamp, pts):
    """pts: [(frame, 0..1)]; bulb and light move together."""
    key(lamp["mat"], "on", pts)
    for f, v in pts: lamp["light"].energy = lamp["e"] * v; lamp["light"].keyframe_insert("energy", frame=f)


def die(lamp, f):
    """Fuse blows: surge, stutter, dark. The filament keeps a dull glow for a few frames."""
    lamp_keys(lamp, [(f - 1, 1.0), (f, 2.4), (f + 2, 0.12), (f + 3, 0.75), (f + 5, 0.03), (f + 14, 0.0)])


# ----------------------------------------------------------------------------------------- the set
def hotel(x0=9.5, y0=14.0, w=16.0, d=46.0, floors=7):
    """A low 1960s balcony hotel on the inland side; warm windows, some dark."""
    wall = concrete("stucco", (0.52, 0.47, 0.40), 1e6); glass = lib.principled("win_dark", (0.01, 0.012, 0.015, 1), 0.06)
    warm = []
    for i, c in enumerate(((1.0, 0.62, 0.30), (1.0, 0.72, 0.42), (0.9, 0.55, 0.25))):
        m = lib.principled(f"win{i}", (0.1, 0.08, 0.05, 1), 0.2); p = m.node_tree.nodes["Principled BSDF"]
        p.inputs["Emission Color"].default_value = (*c, 1); p.inputs["Emission Strength"].default_value = (1.1, 0.6, 1.7)[i]; warm.append(m)
    r = random.Random(8); fh = 3.1; bw = 3.8
    box("hotel_core", (x0 + 1.4, y0, 0), (x0 + w, y0 + d, floors * fh + 0.8), wall, 0.0)
    for f in range(floors):
        z = f * fh + 0.3
        box("slab", (x0, y0 - 0.2, z + fh - 0.22), (x0 + 1.5, y0 + d + 0.2, z + fh), wall, 0.015)
        if f: box("rail", (x0, y0 - 0.2, z), (x0 + 0.07, y0 + d + 0.2, z + 0.85), wall, 0.01)
        for k in range(int(d / bw)):
            y = y0 + k * bw
            box("fin", (x0, y - 0.09, z), (x0 + 1.5, y + 0.09, z + fh), wall, 0.01)
            box("win", (x0 + 1.33, y + 0.5, z + 0.15), (x0 + 1.42, y + bw - 0.5, z + fh - 0.5), r.choice(warm) if r.random() < 0.5 else glass, 0.0)
    return warm


def headland():
    """A Diamond-Head-like tuff cone ridge across the bay, a silhouette against the sky."""
    m = lib.principled("headland", (0.020, 0.026, 0.018, 1), 0.95)
    def z(X, Y):
        u, v = (X + 150) / 330, (Y - 1150) / 160
        rim = np.exp(-((u - 0.25) / 0.34) ** 2) * 62 + np.exp(-((u + 0.55) / 0.28) ** 2) * 34 + np.exp(-((u - 0.62) / 0.12) ** 2) * 26
        return (rim * (1 + 0.16 * fbm(X, Y, 0.035, 3, 5))) * np.exp(-v ** 2) - 6
    return grid("headland", 60, 620, 900, 1500, 220, 60, z, m)


def seafront(sc, preview=False, hotel_=True, palms_=True):
    w = sky(sc); con = concrete()
    grid("road", -3.2, 3.2, -30, 420, 9, 200, lambda X, Y: 0.05 * (1 - (X / 3.2) ** 2), asphalt())
    for s in (-1, 1): box("kerb", (min(s * 3.2, s * 3.38), -30, -0.2), (max(s * 3.2, s * 3.38), 420, 0.15), con, 0.025)
    box("walk_l", (-5.7, -30, -0.2), (-3.38, 420, 0.13), con, 0.0); box("walk_r", (3.38, -30, -0.2), (9.6, 420, 0.13), con, 0.0)
    box("seawall", (-6.1, -30, -2.0), (-5.7, 420, 0.62), con, 0.05)
    grid("beach", -19, -6.0, -30, 160, 160, 900, lambda X, Y: -0.45 - 1.05 * np.clip((-6 - X) / 13, 0, 1) ** 1.3 + 0.035 * fbm(X, Y, 1.4, 2, 5), sand_mat())
    sea = ocean(); headland()
    if hotel_: hotel()
    if palms_:
        r = random.Random(12); sp = []
        for i in range(13):
            y = 1.5 + i * 9.5 + r.uniform(-1.2, 1.2)
            sp.append((-4.75 + r.uniform(-0.3, 0.3), y, r.uniform(7.0, 10.5), math.pi + r.uniform(-0.7, 0.7), r.uniform(0.6, 2.2)))
            if i % 2: sp.append((6.6 + r.uniform(-0.5, 0.5), y + 3, r.uniform(7.5, 10.5), r.uniform(-0.7, 0.7), r.uniform(0.3, 1.2)))
        palms(sp[:7] if preview == "lite" else sp)
    return w, lamps()


# ------------------------------------------------------------------------------- post (compositor)
def post(sc, bloom=0.5, threshold=1.0, gain=(1.03, 1.0, 0.97), lift=(0.985, 1.0, 1.03)):
    sys.path.insert(0, os.path.join(os.path.dirname(HERE), "r064"))
    import importlib.util
    s = importlib.util.spec_from_file_location("env064", os.path.join(os.path.dirname(HERE), "r064", "env.py")); e = importlib.util.module_from_spec(s); s.loader.exec_module(e)
    return e.compositor(sc, bloom=bloom, threshold=threshold, lift=lift, gain=gain, dispersion=0.010, distortion=-0.010)
