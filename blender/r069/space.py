"""Orbit set for reel 069. Near things are in metres; Earth is 1:1000 (R 6371, camera 400 above it), centred on -Z, so the
horizon sits 19.8 degrees below level. Earth is a real NASA Worldview photo of Hurricane Sam (30 Sep 2021)."""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.dirname(HERE)); sys.path.insert(0, os.path.join(os.path.dirname(HERE), "r028"))
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix, Euler
import lib
from env import nodes, val, key, newmat, linear
R, ALT = 6371.0, 400.0; C = Vector((0, 0, -(R + ALT)))
EYE = (23.1, -60.4)                                                   # the hurricane's eye
WIDE = (1, -82, 45, -38); NEAR = (14, -70, 32, -52)                   # image boxes: lat0, lon0, lat1, lon1


def vm(nt, op, a, b=None, scale=None):
    v = nt.nodes.new("ShaderNodeVectorMath"); v.operation = op
    for i, q in enumerate((a, b)):
        if q is None: continue
        if hasattr(q, "is_output"): nt.links.new(q, v.inputs[i])
        else: v.inputs[i].default_value = q
    if scale is not None:
        if hasattr(scale, "is_output"): nt.links.new(scale, v.inputs["Scale"])
        else: v.inputs["Scale"].default_value = scale
    return v.outputs["Value"] if op in ("DOT_PRODUCT", "LENGTH", "DISTANCE") else v.outputs[0]


def ramp(nt, fac, stops, interp="B_SPLINE"):
    r = nt.nodes.new("ShaderNodeValToRGB"); e = r.color_ramp; e.interpolation = interp
    if hasattr(fac, "is_output"): nt.links.new(fac, r.inputs[0])
    e.elements[0].position, e.elements[0].color = stops[0][0], (*stops[0][1], 1); e.elements[1].position, e.elements[1].color = stops[-1][0], (*stops[-1][1], 1)
    for p, c in stops[1:-1]: k = e.elements.new(p); k.color = (*c, 1)
    return r.outputs[0]


def sky(sc, sun_dir, stars=.25, disc=60.0, air=1.0):
    """World shader: stars, the limb of the atmosphere (from each ray's closest approach to Earth) and the Sun's disc."""
    w = bpy.data.worlds.new("orbit"); sc.world = w; nt = w.node_tree; nt.nodes.clear(); N, L, n, m = nodes(nt); S = Vector(sun_dir).normalized()
    d = n("ShaderNodeTexCoord").outputs["Generated"]; z = n("ShaderNodeSeparateXYZ", _0=d).outputs[2]
    cosel = m("SQRT", m("MAXIMUM", m("SUBTRACT", 1.0, m("MULTIPLY", z, z)), 0.0))
    h = m("SUBTRACT", m("MULTIPLY", cosel, R + ALT), R)                # km of clear air under the ray
    k = m("MULTIPLY", h, .01, clamp=True)
    air_c = ramp(nt, k, [(0.0, (.62, .82, 1.0)), (.05, (.46, .74, 1.0)), (.12, (.18, .44, 1.0)), (.24, (.045, .15, .62)), (.42, (.008, .028, .15)), (.75, (0, 0, 0))])
    side = m("ADD", .55, m("MULTIPLY", vm(nt, "DOT_PRODUCT", d, tuple(Vector((S.x, S.y, 0)).normalized())), .45))   # brighter towards the Sun
    down = m("LESS_THAN", z, 0.0)
    limb = vm(nt, "SCALE", air_c, scale=m("MULTIPLY", m("MULTIPLY", down, side), 1.25 * air))
    env = n("ShaderNodeTexEnvironment", _0=n("ShaderNodeMapping", Vector=d, Rotation=(.6, .2, 1.1)).outputs[0]); env.image = bpy.data.images.load(lib.A("planets", "8k_stars_milky_way.jpg"), check_existing=True)
    st = vm(nt, "SCALE", vm(nt, "MULTIPLY", env.outputs["Color"], env.outputs["Color"]), scale=m("MULTIPLY", stars, m("SUBTRACT", 1.0, m("MULTIPLY", down, m("SUBTRACT", 1.0, k)))))
    ca = vm(nt, "DOT_PRODUCT", d, tuple(S)); ang = m("ARCCOSINE", m("MINIMUM", ca, .9999999))
    sd = m("ADD", m("MULTIPLY", m("LESS_THAN", ang, math.radians(.36)), disc), m("ADD", m("DIVIDE", .00035, m("ADD", .0004, m("POWER", ang, 2.4))), 0.0))
    sun = vm(nt, "SCALE", (1.0, .96, .90), scale=m("MULTIPLY", sd, n("ShaderNodeLightPath").outputs["Is Camera Ray"]) if disc else 0.0)
    L.new(n("ShaderNodeBackground", Color=vm(nt, "ADD", vm(nt, "ADD", limb, st), sun)).outputs[0], n("ShaderNodeOutputWorld").inputs["Surface"])
    l = bpy.data.lights.new("sun", "SUN"); l.energy = 7.0; l.angle = math.radians(.53); l.color = (1, .975, .94)
    o = bpy.data.objects.new("sun", l); sc.collection.objects.link(o); o.rotation_euler = S.to_track_quat("Z", "Y").to_euler(); return o


def earth(sub, sun_dir, gain=1.0, spin=0.0, glint=1.0):
    """sub: (lat, lon) under the astronaut. spin: degrees the scene is turned about the vertical."""
    la0, lo0 = map(math.radians, sub); n_ = 420
    la, lo = np.radians(np.linspace(WIDE[0], WIDE[2], n_)), np.radians(np.linspace(WIDE[1], WIDE[3], n_)); LO, LA = np.meshgrid(lo, la)
    x, y, z = np.cos(LA) * np.sin(LO - lo0), np.cos(la0) * np.sin(LA) - np.sin(la0) * np.cos(LA) * np.cos(LO - lo0), np.sin(la0) * np.sin(LA) + np.cos(la0) * np.cos(LA) * np.cos(LO - lo0)
    P = np.stack([x, y, z], -1).reshape(-1, 3) * R; i = np.arange(n_ * n_).reshape(n_, n_)
    q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new("earth"); me.from_pydata(P.tolist(), [], q.tolist()); me.shade_smooth()
    for nm, B in (("wide", WIDE), ("near", NEAR)):
        u, v = (np.degrees(LO) - B[1]) / (B[3] - B[1]), (np.degrees(LA) - B[0]) / (B[2] - B[0]); UV = np.stack([u, v], -1).reshape(-1, 2)
        ul = me.uv_layers.new(name=nm); li = np.empty(len(me.loops), int); me.loops.foreach_get("vertex_index", li); ul.data.foreach_set("uv", UV[li].astype(np.float32).ravel())
    o = bpy.data.objects.new("earth", me); bpy.context.scene.collection.objects.link(o); o.location = C; o.rotation_euler.z = math.radians(spin)
    mt = bpy.data.materials.new("earth"); nt = mt.node_tree; nt.nodes.clear(); N, L, n, m = nodes(nt); S = Vector(sun_dir).normalized()
    Sl = Matrix.Rotation(-math.radians(spin), 3, "Z") @ S; az = Vector((Sl.x, Sl.y)).normalized()
    have = os.path.exists(lib.A("planets", "sam_wide.jpg"))
    imgs = {k: bpy.data.images.load(lib.A("planets", f"sam_{k if have else 'near'}.jpg"), check_existing=True) for k in ("wide", "near")}
    def tex(k, off=(0, 0)):
        t = n("ShaderNodeTexImage", {"interpolation": "Cubic", "extension": "EXTEND"}, Vector=vm(nt, "ADD", n("ShaderNodeUVMap", {"uv_map": k}).outputs[0], (*off, 0))); t.image = imgs[k]; return t.outputs[0]
    s = n("ShaderNodeSeparateXYZ", _0=n("ShaderNodeUVMap", {"uv_map": "near"}).outputs[0])
    edge = m("MINIMUM", m("MINIMUM", s.outputs[0], m("SUBTRACT", 1.0, s.outputs[0])), m("MINIMUM", s.outputs[1], m("SUBTRACT", 1.0, s.outputs[1])))
    inn = m("MULTIPLY", edge, 14.0, clamp=True)
    mix = lambda f, a, b: n("ShaderNodeMix", {"data_type": "RGBA"}, _0=f, _6=a, _7=b).outputs[2]
    col = mix(inn, tex("wide"), tex("near")); lum = n("ShaderNodeRGBToBW", _0=col).outputs[0]
    e = .0011; sh = mix(inn, tex("wide", (az.x * e, az.y * e)), tex("near", (az.x * e * 1.5, az.y * e * 1.5))); lum2 = n("ShaderNodeRGBToBW", _0=sh).outputs[0]
    relief = m("ADD", 1.0, m("MULTIPLY", m("SUBTRACT", lum, lum2), 1.5)); relief = m("MINIMUM", m("MAXIMUM", relief, .45), 1.6)   # cloud towers lit from the Sun's side
    geo = n("ShaderNodeNewGeometry"); nor = geo.outputs["Normal"]; inc = geo.outputs["Incoming"]
    mu = m("MAXIMUM", vm(nt, "DOT_PRODUCT", nor, inc), .015); sunup = m("MAXIMUM", vm(nt, "DOT_PRODUCT", nor, tuple(S)), 0.0)
    ocean = m("SUBTRACT", 1.0, m("MULTIPLY", lum, 5.0, clamp=True))
    hv = vm(nt, "NORMALIZE", vm(nt, "ADD", inc, tuple(S))); gl = m("MULTIPLY", m("POWER", m("MAXIMUM", vm(nt, "DOT_PRODUCT", hv, nor), 0.0), 420.0), m("MULTIPLY", ocean, 2.4 * glint))
    c1 = vm(nt, "SCALE", vm(nt, "MULTIPLY", col, vm(nt, "ADD", vm(nt, "SCALE", col, scale=.62), (.36, .39, .44))), scale=m("MULTIPLY", relief, m("MULTIPLY", m("POWER", sunup, .55), 1.75 * gain)))
    c1 = vm(nt, "ADD", c1, vm(nt, "SCALE", (1.0, .93, .80), scale=gl))
    t = m("SUBTRACT", 1.0, m("EXPONENT", m("DIVIDE", -.105, mu)))                                   # air between us and the ground
    haze = ramp(nt, t, [(0, (.10, .26, .62)), (.5, (.20, .46, .90)), (1, (.62, .82, 1.0))], "LINEAR")
    out = vm(nt, "ADD", vm(nt, "SCALE", c1, scale=m("SUBTRACT", 1.0, m("MULTIPLY", t, .92))), vm(nt, "SCALE", haze, scale=m("MULTIPLY", m("POWER", t, 1.15), 1.0 * gain)))
    L.new(n("ShaderNodeEmission", Color=out, Strength=1.0).outputs[0], n("ShaderNodeOutputMaterial").inputs["Surface"])
    mt.cycles.emission_sampling = "NONE"; me.materials.append(mt); return o


# ------------------------------------------------------------------------------------------------ suit
def hexof(p): return p


def fabric(name="fabric", tint=(1, 1, 1), frost=False):
    mt, nt, p = newmat(name); N, L, n, m = nodes(nt); uv = n("ShaderNodeUVMap").outputs[0]; ob = n("ShaderNodeTexCoord").outputs["Object"]
    t = n("ShaderNodeTexImage", Vector=uv); t.image = bpy.data.images.load(lib.A("suit069", "color.jpg"), check_existing=True)
    b = n("ShaderNodeTexImage", Vector=uv); b.image = bpy.data.images.load(lib.A("suit069", "bump.jpg"), check_existing=True); b.image.colorspace_settings.name = "Non-Color"
    big = n("ShaderNodeTexNoise", Vector=ob, Scale=7.0, Detail=5.0, Roughness=.6).outputs[0]
    col = vm(nt, "MULTIPLY", vm(nt, "SCALE", t.outputs[0], scale=m("ADD", .80, m("MULTIPLY", big, .30))), tint); L.new(col, p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = .72; p.inputs["Sheen Weight"].default_value = .25; p.inputs["Sheen Roughness"].default_value = .4; p.inputs["Specular IOR Level"].default_value = .35
    # ripstop weave: two sets of fine ribs plus a heavier grid thread every 5 mm, fading out with distance on its own
    s = n("ShaderNodeSeparateXYZ", _0=vm(nt, "SCALE", uv, scale=1.0)); f = 5200.0
    wv = m("MULTIPLY", m("SINE", m("MULTIPLY", s.outputs[0], f)), m("SINE", m("MULTIPLY", s.outputs[1], f)))
    gr = lambda a: m("POWER", m("ABSOLUTE", m("SINE", m("MULTIPLY", a, f / 9))), 24.0)
    grid_ = m("MAXIMUM", gr(s.outputs[0]), gr(s.outputs[1])); cr = n("ShaderNodeTexNoise", Vector=ob, Scale=38.0, Detail=6.0, Roughness=.65, Distortion=.6).outputs[0]
    b1 = n("ShaderNodeBump", Strength=.55, Distance=.004, Height=m("ADD", b.outputs[0], m("MULTIPLY", cr, .9)))
    b2 = n("ShaderNodeBump", Strength=.40, Distance=.0004, Height=m("ADD", m("MULTIPLY", wv, .5), grid_), Normal=b1.outputs[0]); L.new(b2.outputs[0], p.inputs["Normal"]); return mt


def metal(name, col, rough=.28, scr=.3):
    mt, nt, p = newmat(name); N, L, n, m = nodes(nt); ob = n("ShaderNodeTexCoord").outputs["Object"]
    a = n("ShaderNodeTexNoise", Vector=ob, Scale=60.0, Detail=6.0).outputs[0]; p.inputs["Base Color"].default_value = (*col, 1); p.inputs["Metallic"].default_value = 1
    L.new(m("ADD", rough * .7, m("MULTIPLY", a, rough * .6)), p.inputs["Roughness"])
    L.new(n("ShaderNodeBump", Strength=scr, Distance=.0004, Height=n("ShaderNodeTexNoise", Vector=n("ShaderNodeMapping", Vector=ob, Scale=(30, 30, 900)).outputs[0], Scale=3.0).outputs[0]).outputs[0], p.inputs["Normal"]); return mt


def visor_mat():
    """Gold-coated visor with hairline scratches and frost that creeps in from the rim ('frost' value 0..1)."""
    mt, nt, p = newmat("visor"); N, L, n, m = nodes(nt); ob = n("ShaderNodeTexCoord").outputs["Object"]
    p.inputs["Metallic"].default_value = 1; p.inputs["Coat Weight"].default_value = 1; p.inputs["Coat Roughness"].default_value = .01; p.inputs["Coat IOR"].default_value = 1.45
    fr = val(nt, "frost", 0.0); d = vm(nt, "DISTANCE", vm(nt, "MULTIPLY", ob, (1, .6, 1.15)), (0, -.13, 1.95))
    big = n("ShaderNodeTexNoise", Vector=ob, Scale=22.0, Detail=9.0, Roughness=.72, Distortion=1.2).outputs[0]
    fern = n("ShaderNodeTexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=vm(nt, "ADD", ob, vm(nt, "SCALE", n("ShaderNodeTexNoise", Vector=ob, Scale=40.0, Detail=6.0).outputs[1], scale=.03)), Scale=95.0).outputs[0]
    rim = m("ADD", m("MULTIPLY", m("SUBTRACT", d, .30), 4.5), m("MULTIPLY", m("SUBTRACT", big, .5), 1.7))
    g = n("ShaderNodeMapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=m("ADD", rim, m("SUBTRACT", m("MULTIPLY", fr, 2.2), 1.2)), _1=0.0, _2=.7).outputs[0]
    ice = m("MULTIPLY", g, m("SUBTRACT", 1.0, m("MULTIPLY", m("MULTIPLY", fern, 14.0, clamp=True), .45)))
    base = n("ShaderNodeMix", {"data_type": "RGBA"}, _0=ice, _6=(1.0, .62, .20, 1), _7=(.86, .92, 1.0, 1)).outputs[2]; L.new(base, p.inputs["Base Color"])
    L.new(m("SUBTRACT", 1.0, ice), p.inputs["Metallic"]); L.new(m("ADD", .035, m("MULTIPLY", ice, .5)), p.inputs["Roughness"]); L.new(m("SUBTRACT", 1.0, m("MULTIPLY", ice, .9)), p.inputs["Coat Weight"])
    sc_ = n("ShaderNodeTexNoise", Vector=n("ShaderNodeMapping", Vector=ob, Scale=(4, 4, 260), Rotation=(.5, .4, .2)).outputs[0], Scale=4.0, Detail=3.0).outputs[0]
    b = n("ShaderNodeBump", Strength=m("ADD", .012, m("MULTIPLY", ice, .8)), Distance=.002, Height=m("ADD", m("MULTIPLY", sc_, .25), m("MULTIPLY", fern, 3.0))); L.new(b.outputs[0], p.inputs["Normal"]); return mt


def tube(name, pts, rad, mat, ribs=0, rib=.12, seg=28, parent=None, bone=None):
    """Smooth tube through points; ribs>0 makes a corrugated hose (ribs per metre)."""
    Q = [Vector(p) for p in pts]; Q = [Q[0]] + Q + [Q[-1]]; path = []
    for i in range(1, len(Q) - 2):
        for j in range(24):
            t = j / 24; a, b, c, d = Q[i - 1:i + 3]; path.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    path.append(Q[-2]); ln = [0]
    for a, b in zip(path, path[1:]): ln.append(ln[-1] + (b - a).length)
    tot = ln[-1]; K = max(8, int(tot * (ribs * 8 if ribs else 120))); V, F = [], []; up = None; j = 0
    for k in range(K + 1):
        s = tot * k / K
        while j < len(ln) - 2 and ln[j + 1] < s: j += 1
        u = (s - ln[j]) / max(1e-9, ln[j + 1] - ln[j]); p = path[j].lerp(path[j + 1], min(1, u)); t = (path[min(j + 2, len(path) - 1)] - path[max(0, j - 1)]).normalized()
        if up is None: up = t.orthogonal().normalized()
        up = (up - t * up.dot(t)).normalized(); sd = t.cross(up); r = rad * (1 + (rib * math.copysign(abs(math.sin(math.pi * s * ribs)) ** .7, math.sin(math.pi * s * ribs)) if ribs else 0))
        for q in range(seg): a = 2 * math.pi * q / seg; V.append(p + (up * math.cos(a) + sd * math.sin(a)) * r)
    for k in range(K):
        for q in range(seg): F.append((k * seg + q, k * seg + (q + 1) % seg, (k + 1) * seg + (q + 1) % seg, (k + 1) * seg + q))
    me = bpy.data.meshes.new(name); me.from_pydata([v[:] for v in V], [], F); me.shade_smooth(); me.materials.append(mat); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o


def ring(name, at, axis, r, h, mat, lip=.10, seg=96):
    """Machined ring: a lathe profile with grooves."""
    prof = [(1 - lip, -.5), (1.0, -.5), (1.03, -.42), (1.03, -.2), (.985, -.16), (.985, -.05), (1.03, 0), (1.03, .22), (1.0, .28), (1.0, .5), (1 - lip, .5)]
    V, F = [], []
    for x, y in prof:
        for k in range(seg): a = 2 * math.pi * k / seg; V.append((x * r * math.cos(a), x * r * math.sin(a), y * h))
    for i in range(len(prof) - 1):
        for k in range(seg): F.append((i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k))
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); me.shade_smooth(); me.materials.append(mat); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    b = o.modifiers.new("b", "BEVEL"); b.width = h * .04; b.segments = 2; b.limit_method = "ANGLE"; o.location = at; o.rotation_euler = Vector(axis).to_track_quat("Z", "Y").to_euler(); return o


def text_tag(txt, size, mat, depth=.0008, font=None):
    c = bpy.data.curves.new("tag", "FONT"); c.body = txt; c.size = size; c.align_x = "CENTER"; c.align_y = "CENTER"; c.extrude = depth; o = bpy.data.objects.new("tag", c); bpy.context.scene.collection.objects.link(o); c.materials.append(mat); return o


HARD = {"P13": "grey", "P14": "grey", "P15": "dark", "P16": "dark", "P23": "dark", "P22": "grey", "P24": "lamp", "P26": "alu", "P27": "alu", "P28": "alu", "P29": "alu"}
def suit(pose="float", visor=True):
    """Appends the posed suit; returns (root empty, rig, dict of objects). Rest frame: feet at z 0, facing -Y."""
    path = lib.A("suit069", f"suit_{pose}.blend")
    with bpy.data.libraries.load(path) as (a, b): b.objects = list(a.objects)
    ob = {o.name.split(".")[0]: o for o in b.objects if o}; col = bpy.context.scene.collection
    for o in ob.values(): col.objects.link(o)
    rig = ob["rig"]; root = bpy.data.objects.new("suit_root", None); col.objects.link(root); rig.parent = root
    fab = fabric(); mats = dict(grey=lib.principled("s_grey", (.33, .34, .36, 1), .42), dark=lib.principled("s_dark", (.012, .012, .014, 1), .35), alu=metal("alu", (.72, .73, .75), .30), blue=metal("ringblue", (.05, .16, .55), .34), red=metal("ringred", (.62, .03, .03), .34))
    lamp, nt, p = newmat("lamp"); p.inputs["Base Color"].default_value = (.02, .02, .02, 1); p.inputs["Roughness"].default_value = .15; mats["lamp"] = lamp
    for k, o in ob.items():
        if o.type != "MESH": continue
        o.data.materials.clear(); o.data.materials.append(fab if k not in HARD else mats[HARD[k]])
        if len(o.data.vertices) > 3000 and k not in HARD: s = o.modifiers.new("sm", "SUBSURF"); s.levels = 0; s.render_levels = 1
    boot = lib.principled("boot", (.50, .50, .49, 1), .62); sole = lib.principled("sole", (.060, .062, .068, 1), .75)
    for k, m_ in (("P11", boot), ("P12", boot), ("S11", sole), ("S12", sole)):
        if k in ob and "S11" in ob:
            ob[k].data.materials[0] = m_
            if k[0] == "S": q = ob[k].modifiers.new("round", "SUBSURF"); q.render_levels = 2; q.levels = 0
    if "P21" in ob and visor: ob["P21"].data.materials[0] = visor_mat(); ob["P21"].modifiers.new("s", "SUBSURF").render_levels = 2
    B = rig.data.bones; jt = lambda b, end=False: (B[b].tail_local if end else B[b].head_local).copy()
    def stick(o, bone):                                                # rigid parts ride on a bone
        o.parent = root; c = o.modifiers.new("rig", "ARMATURE") if o.type == "MESH" else None
        if c: g = o.vertex_groups.new(name=bone); g.add(range(len(o.data.vertices)), 1.0, "REPLACE"); c.object = rig; bpy.context.view_layer.update()
    bel = lib.principled("bellows", (.60, .59, .56, 1), .85)
    for s in "LR":
        e, a, w = jt("fore" + s), jt("arm" + s), jt("hand" + s); d1, d2 = (e - a).normalized(), (w - e).normalized()
        t = tube("bellow" + s, [e - d1 * .10, e - d1 * .03, e + d2 * .03, e + d2 * .09], .071, bel, ribs=60, rib=.035); stick(t, "arm" + s); ob["bellow" + s] = t
        r_ = tube("wristring" + s, [w - d2 * .012, w + d2 * .012], .001, mats["blue"]); bpy.data.objects.remove(r_)
    return root, rig, ob, mats


def gear(w):
    """What a working suit carries: waist bearing, chest hose, straps, a tether with its hook, pocket flaps."""
    ob, rig, root, mats = w["ob"], w["rig"], w["root"], w["mats"]; strap = lib.principled("strap", (.55, .53, .48, 1), .85); alu = mats["alu"]; hs = lib.principled("lifehose", (.30, .31, .33, 1), .5); L_ = []
    def hit(x, z, d=(0, -1, 0), part="P01"):
        o = ob[part]; dv = Vector(d).normalized(); ok, p, n, i = o.ray_cast(Vector((x, 0, z)) + dv * 1.0, -dv); return (p, n) if ok else (Vector((x, -.26, z)), Vector((0, -1, 0)))
    pts = [hit(.30 * math.sin(t) * 0, 1.0)[0] for t in (0,)]
    ringp = []
    for k in range(49): a = 2 * math.pi * k / 48; d = Vector((math.sin(a), -math.cos(a), 0)); ok, p, n, i = ob["P01"].ray_cast(Vector((0, .0, 1.030)) + d * 1.0, -d); ringp.append(p + d * .001 if ok else Vector((0, 0, 1.03)) + d * .25)
    L_.append(tube("waist", ringp, .0095, alu, seg=16)); L_.append(tube("waist2", [q + Vector((0, 0, -.019)) for q in ringp], .006, mats["blue"], seg=12))
    side = [hit(0, z, (1, -.35, 0)) for z in (1.10, 1.18, 1.27)]; f = hit(.085, 1.335); L_.append(tube("life", [Vector((.20, .16, 1.16)), side[0][0] + side[0][1] * .03, side[1][0] + side[1][1] * .055, hit(.16, 1.27)[0] + Vector((0, -.055, 0)), f[0] + Vector((.02, -.045, 0)), f[0] + Vector((0, .005, 0))], .015, hs, ribs=85, rib=.09))
    c = hit(-.19, 1.04, (-1, -.7, 0)); L_.append(tube("tether", [c[0], c[0] + c[1] * .05 + Vector((0, 0, -.05)), c[0] + c[1] * .10 + Vector((-.02, -.02, -.16)), c[0] + c[1] * .16 + Vector((.03, -.02, -.24)), c[0] + c[1] * .17 + Vector((.09, 0, -.21))], .0045, strap, seg=10)); e = c[0] + c[1] * .17 + Vector((.09, 0, -.21)); L_.append(tube("hook", [e, e + Vector((.02, 0, .02)), e + Vector((.045, 0, .0)), e + Vector((.045, 0, -.045)), e + Vector((.015, 0, -.055)), e + Vector((0, 0, -.03))], .0042, alu, seg=10))
    for o in L_: attach(o, "torso", rig, root)


def attach(o, bone, rig, root):
    o.parent = root; bpy.context.view_layer.objects.active = o
    g = o.vertex_groups.new(name=bone); g.add(range(len(o.data.vertices)), 1.0, "REPLACE"); m = o.modifiers.new("rig", "ARMATURE"); m.object = rig


def station(loc, rot, size=109.0):
    """NASA's own space station model (IGOAL), real size in metres."""
    with bpy.data.libraries.load(lib.A("suit069", "iss.blend")) as (a, b): b.objects = list(a.objects)
    r = bpy.data.objects.new("iss_root", None); bpy.context.scene.collection.objects.link(r)
    for o in b.objects:
        if o: bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update(); ms = [o for o in b.objects if o and o.type == "MESH"]; P = [o.matrix_world @ Vector(c) for o in ms for c in o.bound_box]; lo, hi = (Vector([f(p[i] for p in P) for i in range(3)]) for f in (min, max)); k = size / max(hi - lo); c = (lo + hi) / 2
    for o in b.objects:
        if o and o.parent is None: mw = o.matrix_world.copy(); o.parent = r; o.matrix_world = Matrix.Scale(k, 4) @ Matrix.Translation(-c) @ mw
    r.location = loc; r.rotation_euler = [math.radians(x) for x in rot]; return r


# ------------------------------------------------------------------------------------------------ ice jet
def ice_mat():
    mt, nt, p = newmat("ice"); N, L, n, m = nodes(nt); p.inputs["Base Color"].default_value = (.93, .97, 1, 1); p.inputs["Roughness"].default_value = .12; p.inputs["IOR"].default_value = 1.31
    p.inputs["Transmission Weight"].default_value = .55; p.inputs["Emission Color"].default_value = (.80, .90, 1, 1); p.inputs["Emission Strength"].default_value = .18; return mt


def jet(origin, direction, n=9000, spread=.16, speed=(1.6, 5.5), life=1.6, size=(.0007, .0045), start=-60, seed=1, parent=None, fps=30, ramp_up=0, name="jet", flake=True, spin=None):
    """Ice crystals thrown from a point: straight lines, a cone that widens, sizes from dust to flakes. Pure function of the frame."""
    rg = np.random.default_rng(seed); D = Vector(direction).normalized(); q = D.to_track_quat("Z", "Y").to_matrix()
    th = np.abs(rg.normal(0, spread, n)); ph = rg.uniform(0, 2 * np.pi, n); v = np.stack([np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), np.cos(th)], -1) @ np.array(q).T
    sp = rg.uniform(*speed, n) * np.exp(-(th / spread) ** 2 * .18); me = bpy.data.meshes.new(name); me.from_pydata(np.broadcast_to(np.asarray(origin, float), (n, 3)).tolist(), [], [])
    def at(nm, typ, arr): a = me.attributes.new(nm, typ, "POINT"); a.data.foreach_set("vector" if typ == "FLOAT_VECTOR" else "value", np.asarray(arr, np.float32).ravel())
    at("vel", "FLOAT_VECTOR", v * sp[:, None]); at("ph", "FLOAT", rg.uniform(0, 1, n)); at("rot", "FLOAT_VECTOR", rg.uniform(0, 6.28, (n, 3))); at("spin", "FLOAT_VECTOR", rg.normal(0, 9, (n, 3)))
    at("sz", "FLOAT", size[0] + (size[1] - size[0]) * rg.uniform(0, 1, n) ** 5); at("lf", "FLOAT", life * rg.uniform(.6, 1.0, n))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); mat = ice_mat()
    if parent: o.parent = parent
    bm = bmesh.new()
    if flake: bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=1, radius2=.75, depth=.45)
    else: bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1); mat.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0; mat.node_tree.nodes["Principled BSDF"].inputs["Transmission Weight"].default_value = 1; mat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0
    f = lib.obj_from_bm(name + "_flake", bm, mat, smooth=not flake); f.hide_render = True; f.location = (0, 0, 9000)
    g = bpy.data.node_groups.new(name, "GeometryNodeTree"); g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N, L = g.nodes, g.links; I, O = N.new("NodeGroupInput"), N.new("NodeGroupOutput")
    def attr(nm, t="FLOAT"): a = N.new("GeometryNodeInputNamedAttribute"); a.data_type = t; a.inputs[0].default_value = nm; return a.outputs[0]
    def mt_(op, a, b=0.0, cl=False):
        x = N.new("ShaderNodeMath"); x.operation = op; x.use_clamp = cl
        for i, q_ in enumerate((a, b)):
            if hasattr(q_, "is_output"): L.new(q_, x.inputs[i])
            else: x.inputs[i].default_value = q_
        return x.outputs[0]
    def vs(a, s): x = N.new("ShaderNodeVectorMath"); x.operation = "SCALE"; L.new(a, x.inputs[0]); L.new(s, x.inputs["Scale"]); return x.outputs[0]
    fr = N.new("GeometryNodeInputSceneTime").outputs["Frame"]; t = mt_("DIVIDE", mt_("SUBTRACT", fr, start), fps); lf = attr("lf")
    cyc = mt_("ADD", mt_("DIVIDE", t, lf), attr("ph")); age = mt_("MULTIPLY", mt_("FRACT", cyc), lf); born = mt_("SUBTRACT", t, age)
    alive = mt_("GREATER_THAN", born, -.0001)
    if ramp_up: alive = mt_("MULTIPLY", alive, mt_("LESS_THAN", attr("ph"), mt_("DIVIDE", born, ramp_up / fps)))
    sp_ = N.new("GeometryNodeSetPosition"); L.new(I.outputs[0], sp_.inputs[0]); L.new(vs(attr("vel", "FLOAT_VECTOR"), age), sp_.inputs["Offset"])
    if spin:                                                          # thrown from a tumbling body: each flake keeps the heading it had when it left
        px = N.new("GeometryNodeInputPosition").outputs[0]; ad = N.new("ShaderNodeVectorMath"); L.new(px, ad.inputs[0]); L.new(vs(attr("vel", "FLOAT_VECTOR"), age), ad.inputs[1]); vr = N.new("ShaderNodeVectorRotate"); vr.rotation_type = "AXIS_ANGLE"; L.new(ad.outputs[0], vr.inputs["Vector"]); vr.inputs["Axis"].default_value = spin[0]
        L.new(mt_("ADD", math.radians(spin[2]), mt_("MULTIPLY", born, math.radians(spin[1]))), vr.inputs["Angle"]); L.new(vr.outputs[0], sp_.inputs["Position"]); sp_.inputs["Offset"].default_value = (0, 0, 0)
        for k in [k for k in g.links if k.to_socket == sp_.inputs["Offset"]]: g.links.remove(k)
    ip = N.new("GeometryNodeInstanceOnPoints"); L.new(sp_.outputs[0], ip.inputs["Points"]); oi = N.new("GeometryNodeObjectInfo"); oi.inputs["Object"].default_value = f; oi.inputs["As Instance"].default_value = True; L.new(oi.outputs["Geometry"], ip.inputs["Instance"])
    ro = N.new("ShaderNodeVectorMath"); L.new(attr("rot", "FLOAT_VECTOR"), ro.inputs[0]); L.new(vs(attr("spin", "FLOAT_VECTOR"), t), ro.inputs[1])
    e2r = N.new("FunctionNodeEulerToRotation"); L.new(ro.outputs[0], e2r.inputs[0]); L.new(e2r.outputs[0], ip.inputs["Rotation"])
    grow = mt_("MINIMUM", mt_("ADD", mt_("MULTIPLY", age, 70.0), .35), 1.0); fade = mt_("MINIMUM", mt_("MULTIPLY", mt_("SUBTRACT", lf, age), 6.0), 1.0)
    L.new(mt_("MULTIPLY", mt_("MULTIPLY", attr("sz"), alive), mt_("MULTIPLY", grow, fade)), ip.inputs["Scale"]); L.new(ip.outputs[0], O.inputs[0])
    o.modifiers.new("jet", "NODES").node_group = g; return o


def plume(origin, direction, length=1.1, r1=.33, dens=2.2, parent=None, name="plume"):
    """Glowing mist around the crystals: a cone of noisy vapour, dense at the hole."""
    D = Vector(direction).normalized(); bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=.012, radius2=r1, depth=length); o = lib.obj_from_bm(name, bm); bpy.context.scene.collection.objects.link(o) if o.name not in bpy.context.scene.collection.objects else None
    for v in o.data.vertices: v.co.z += length / 2
    o.location = origin; o.rotation_euler = D.to_track_quat("Z", "Y").to_euler()
    if parent: o.parent = parent
    mt = bpy.data.materials.new(name); nt = mt.node_tree; nt.nodes.clear(); N, L, n, m = nodes(nt); c = n("ShaderNodeTexCoord").outputs["Object"]; s = n("ShaderNodeSeparateXYZ", _0=c); z = m("MAXIMUM", m("DIVIDE", s.outputs[2], length), .004)
    rr = m("DIVIDE", m("SQRT", m("ADD", m("MULTIPLY", s.outputs[0], s.outputs[0]), m("MULTIPLY", s.outputs[1], s.outputs[1]))), m("ADD", .012, m("MULTIPLY", z, r1)))
    T = val(nt, "t", 0.0); flow = n("ShaderNodeCombineXYZ", _0=m("MULTIPLY", m("DIVIDE", s.outputs[0], z), 2.0), _1=m("MULTIPLY", m("DIVIDE", s.outputs[1], z), 2.0), _2=m("SUBTRACT", m("MULTIPLY", m("LOGARITHM", z, 2.718), 1.6), T)).outputs[0]
    nz = n("ShaderNodeTexNoise", Vector=flow, Scale=2.4, Detail=6.0, Roughness=.62).outputs[0]
    fall = m("MULTIPLY", m("EXPONENT", m("MULTIPLY", m("POWER", rr, 2.0), -4.5)), m("MULTIPLY", m("POWER", z, -1.15), m("POWER", m("SUBTRACT", 1.0, z), 1.6)))
    den = m("MULTIPLY", m("MULTIPLY", fall, m("POWER", m("MULTIPLY", nz, 1.7), 3.0)), m("MULTIPLY", val(nt, "on", 1.0), dens))
    L.new(n("ShaderNodeVolumeScatter", Color=(.92, .96, 1, 1), Density=den, Anisotropy=.35).outputs[0], n("ShaderNodeOutputMaterial").inputs["Volume"])
    key(mt, "t", [(-60, 0.0), (1500, 1560 / 30 * 3.2)]); linear(nt); o.data.materials.clear(); o.data.materials.append(mt); return o, mt


def tear(origin, normal, along, parent=None, size=.055, wide=1.0):
    """A ragged slit: torn outer cloth curling out, silver insulation layers and a black hole."""
    nrm, al = Vector(normal).normalized(), Vector(along).normalized(); sd = nrm.cross(al).normalized(); r = random.Random(4); obs = []
    M = Matrix((al, sd, nrm)).transposed().to_4x4(); M.translation = Vector(origin)
    cloth = lib.principled("torn", (.78, .77, .74, 1), .8); foil = lib.principled("foil", (.55, .56, .58, 1), .34, 1.0); hole = lib.principled("hole", (.004, .004, .005, 1), .9)
    def frill(k, L_, w, lift, mat, nm):
        lift = lift * min(1.0, size / .055) ** (.9 if wide == 1 else 1.7)
        V, F = [], []; n_ = 46
        for i in range(n_ + 1):
            u = i / n_ * 2 * math.pi; ex, ey = math.cos(u), math.sin(u); sp = 1 + .16 * r.uniform(-1, 1); lf = lift * (1 if wide == 1 else 1 - .88 * max(0.0, ey) ** .5); base = Vector((ex * L_ * 1.18, ey * w * 1.7, -.002)); mid = Vector((ex * L_ * .98 * sp, ey * w * 1.05 * sp, lf * .8)); tip = Vector((ex * L_ * (.92 + .32 * r.random()), ey * w * (.95 + 1.1 * r.random()), lf * r.uniform(.9, 2.1)))
            V += [base, mid, tip] if i < n_ else V[:3]
        for i in range(n_):
            for j in range(2): F.append((i * 3 + j, (i + 1) * 3 + j, (i + 1) * 3 + j + 1, i * 3 + j + 1))
        me = bpy.data.meshes.new(nm); me.from_pydata([v[:] for v in V], [], F); me.materials.append(mat); me.shade_smooth(); o = bpy.data.objects.new(nm, me); bpy.context.scene.collection.objects.link(o); o.matrix_world = M
        so = o.modifiers.new("so", "SOLIDIFY"); so.thickness = .0011 * min(1.0, size / .04); ss = o.modifiers.new("s", "SUBSURF"); ss.render_levels = 2; tx = bpy.data.textures.new(nm, "CLOUDS"); tx.noise_scale = .012; dm = o.modifiers.new("d", "DISPLACE"); dm.texture = tx; dm.strength = (.006 if wide == 1 else .002) * min(1.0, size / .055); obs.append(o)
    frill(0, size, size * (.46 if wide == 1 else .34 * wide), .008 if wide == 1 else .010, cloth, "torn1"); frill(1, size * .86, size * .24 * wide, .006 if wide == 1 else .004, foil, "torn2"); frill(2, size * .74, size * .17 * wide, .006, cloth, "torn3")
    bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, segments=40, radius=1); h = lib.obj_from_bm("hole", bm, hole); h.matrix_world = M @ Matrix.Diagonal((size * .95, size * (.62 if wide == 1 else .50) * wide, 1, 1)); h.location = h.location + nrm * (.0040 if wide == 1 else .0022); obs.append(h)
    if parent:
        for o in obs: mw = o.matrix_world.copy(); o.parent = parent; o.matrix_parent_inverse = Matrix.Identity(4); o.matrix_basis = mw
    return obs


def helmet_inside(parent, frost):
    """What the wearer sees: the visor's rim and soft liner, drink tube, and ice growing over the glass from the edge."""
    rub = lib.principled("rim", (.02, .02, .022, 1), .5); pad = lib.principled("liner", (.42, .42, .40, 1), .8); alu = metal("rimalu", (.6, .6, .62), .3); obs = []
    def loop(rx, rz, y, rad, mat, z0=-.02, bulge=.0): return tube("loop", [(rx * math.copysign(abs(math.cos(t)) ** .85, math.cos(t)), y + bulge * math.cos(t) ** 2, z0 + rz * math.sin(t)) for t in [2 * math.pi * i / 64 for i in range(65)]], rad, mat, seg=20)
    obs += [loop(.128, .150, -.100, .012, rub, bulge=.030), loop(.142, .165, -.088, .010, alu, bulge=.034), loop(.158, .182, -.060, .026, pad, bulge=.045)]
    V, F_ = [], []; nu, nv = 120, 80
    for j in range(nv + 1):
        for i in range(nu + 1): a, b = math.radians(-68 + 136 * i / nu), math.radians(-66 + 132 * j / nv); V.append((.178 * math.sin(a) * math.cos(b), -.118 - .030 * math.cos(a) * math.cos(b), .205 * math.sin(b) - .02))
    for j in range(nv):
        for i in range(nu): k = j * (nu + 1) + i; F_.append((k, k + 1, k + nu + 2, k + nu + 1))
    me = bpy.data.meshes.new("glass"); me.from_pydata(V, [], F_); me.shade_smooth(); g = bpy.data.objects.new("glass", me); bpy.context.scene.collection.objects.link(g); obs.append(g); g.visible_shadow = False
    mt = bpy.data.materials.new("iceglass"); nt = mt.node_tree; nt.nodes.clear(); N, L, n, m = nodes(nt); ob = n("ShaderNodeTexCoord").outputs["Object"]; q = n("ShaderNodeSeparateXYZ", _0=ob).outputs; fr = val(nt, "frost", 0.0)
    rr = m("SQRT", m("ADD", m("POWER", m("DIVIDE", q[0], .125), 2.0), m("POWER", m("DIVIDE", m("ADD", q[2], .02), .145), 2.0))); wv = n("ShaderNodeTexNoise", Vector=ob, Scale=20.0, Detail=8.0, Roughness=.7, Distortion=1.0).outputs[0]
    wp = vm(nt, "ADD", ob, vm(nt, "SCALE", n("ShaderNodeTexNoise", Vector=ob, Scale=45.0, Detail=6.0).outputs[1], scale=.022)); fern = n("ShaderNodeTexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=wp, Scale=120.0).outputs[0]; needle = n("ShaderNodeTexNoise", Vector=n("ShaderNodeMapping", Vector=wp, Scale=(1, 1, .45), Rotation=(.3, 0, .5)).outputs[0], Scale=95.0, Detail=11.0, Roughness=.74, Distortion=1.6).outputs[0]
    e = n("ShaderNodeMapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=m("ADD", rr, m("ADD", m("MULTIPLY", m("SUBTRACT", wv, .5), 1.0), m("SUBTRACT", m("MULTIPLY", fr, 1.25), 1.15))), _1=0.0, _2=.42).outputs[0]
    ice = m("MULTIPLY", e, m("ADD", m("MULTIPLY", e, .58), m("MULTIPLY", m("ADD", m("MULTIPLY", needle, .9), m("SUBTRACT", .30, m("MULTIPLY", fern, .8, clamp=True))), .55)), clamp=True); p = n("ShaderNodeBsdfPrincipled"); p.inputs["Base Color"].default_value = (.85, .92, 1, 1); p.inputs["Roughness"].default_value = .4; p.inputs["Subsurface Weight"].default_value = .6; p.inputs["Subsurface Scale"].default_value = .004; L.new(n("ShaderNodeBump", Strength=.9, Distance=.0012, Height=m("ADD", fern, m("MULTIPLY", needle, .5))).outputs[0], p.inputs["Normal"])
    p.inputs["Emission Color"].default_value = (.55, .75, 1, 1); L.new(m("ADD", .05, m("ADD", m("MULTIPLY", m("POWER", m("MULTIPLY", needle, 1.75), 5.0), .55), m("MULTIPLY", m("POWER", m("MULTIPLY", wv, 1.8), 3.0), .22))), p.inputs["Emission Strength"]); tr = n("ShaderNodeBsdfTransparent", Color=(.93, .96, .98, 1)); gl = n("ShaderNodeBsdfGlossy", Roughness=.02); a0 = n("ShaderNodeMixShader", _0=0.0); L.new(tr.outputs[0], a0.inputs[1]); L.new(gl.outputs[0], a0.inputs[2]); tl = n("ShaderNodeBsdfTranslucent", Color=(.8, .9, 1, 1)); a1 = n("ShaderNodeMixShader", _0=.55); L.new(p.outputs[0], a1.inputs[1]); L.new(tl.outputs[0], a1.inputs[2]); mx = n("ShaderNodeMixShader", _0=ice); L.new(a0.outputs[0], mx.inputs[1]); L.new(a1.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], n("ShaderNodeOutputMaterial").inputs["Surface"])
    me.materials.append(mt); key(mt, "frost", frost)
    for o in obs: o.parent = parent
    l = bpy.data.lights.new("hud", "POINT"); l.energy = .05; l.color = (.6, .85, 1); l.shadow_soft_size = .02; lo = bpy.data.objects.new("hud", l); bpy.context.scene.collection.objects.link(lo); lo.location = (0, -.02, .12); lo.parent = parent; return obs
