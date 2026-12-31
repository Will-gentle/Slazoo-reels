"""Ground, water, rocks and people for reel 070. Metres; the camera looks along +Y."""
from sky import *
from sky import _curves
import random


def fbm(X, Y, s, seed=0, oct_=5, gain=.5, lac=2.0):
    """Smooth value noise, about -1..1."""
    out = np.zeros(np.broadcast(X, Y).shape); a = 1.0; tot = 0
    for o in range(oct_):
        r = np.random.default_rng(seed * 101 + o); T = r.uniform(-1, 1, (256, 256)); x, y = X * s * lac ** o + 37.7 * o, Y * s * lac ** o + 11.3 * o
        i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - i, y - j; u, v = (t * t * t * (t * (t * 6 - 15) + 10) for t in (u, v)); g = lambda p, q: T[p % 256, q % 256]
        out += a * ((g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v); tot += a; a *= gain
    return out / tot * 1.6


def ridged(X, Y, s, seed=0, oct_=6, gain=.48):
    out = 0; a = 1; w = 1; t = 0
    for o in range(oct_):
        n = 1 - np.abs(np.clip(fbm(X, Y, s * 2.05 ** o, seed + 17 * o, 1), -1, 1)); n = n * n; out = out + n * a * w; w = np.clip(n * 1.6, 0, 1); t += a; a *= gain
    return out / t


def grid(name, xs, ys, fn, mats, smooth=True, attrs=None):
    X, Y = np.meshgrid(np.asarray(xs, float), np.asarray(ys, float)); Z = fn(X, Y); P = np.stack([X, Y, Z], -1).reshape(-1, 3); h, w = X.shape; i = np.arange(h * w).reshape(h, w)
    q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); me = bpy.data.meshes.new(name); me.vertices.add(len(P)); me.vertices.foreach_set("co", P.astype(np.float32).ravel()); me.loops.add(q.size); me.loops.foreach_set("vertex_index", q.astype(np.int32).ravel()); me.polygons.add(len(q)); me.polygons.foreach_set("loop_start", np.arange(0, q.size, 4, dtype=np.int32))
    try: me.polygons.foreach_set("loop_total", np.full(len(q), 4, np.int32))
    except Exception: pass
    me.update(calc_edges=True); me.validate()
    for k, v in (attrs or {}).items(): a = me.attributes.new(k, "FLOAT", "POINT"); a.data.foreach_set("value", np.asarray(v(X, Y) if callable(v) else v, np.float32).ravel())
    if smooth: me.shade_smooth()
    for m_ in (mats if isinstance(mats, (list, tuple)) else [mats]): me.materials.append(m_)
    return link(bpy.data.objects.new(name, me))


def geo_y(a, b, n, p=2.0):
    """n rows from a to b, packed towards a (the near end)."""
    return a + (b - a) * np.linspace(0, 1, n) ** p


def tex(g, slug, kind, vec, box=False):
    t = g.t.nodes.new("ShaderNodeTexImage"); f = lib.A("tex", f"{slug}_{kind}.jpg"); f = f if os.path.exists(f) else f.replace(".jpg", ".png"); t.image = bpy.data.images.load(f, check_existing=True)
    if kind != "diff": t.image.colorspace_settings.name = "Non-Color"
    if box: t.projection = "BOX"; t.projection_blend = .3
    g.put(t.inputs[0], vec); return t.outputs[0]


def sand(level=0.0, slug="coast_sand_01", scale=.4, wet_band=.10, puddles=.0, tint=(1, 1, 1), damp=1.0):
    """Sand that is dark and mirror-wet near and below the waterline. g.level: the height the water last reached (keyable)."""
    m, g = mat("sand", (.5, .4, .3), .9); p = g.obj(); q = g.n("Mapping", Vector=p, Scale=(scale,) * 3)[0]; q2 = g.n("Mapping", Vector=p, Scale=(scale * .23,) * 3, Rotation=(0, 0, .7))[0]; col = g.mix(.45, tex(g, slug, "diff", q), tex(g, slug, "diff", q2)); col = g.mix(1.0, col, (*tint, 1), "MULTIPLY"); z = g.n("SeparateXYZ", _0=g.n("NewGeometry")["Position"])[2]; lv = g.value(level); g.level = lv
    n0 = g.n("TexNoise", Vector=p, Scale=.35, Detail=5.0)[0]; dz = g.m("SUBTRACT", g.m("ADD", lv, g.m("MULTIPLY", g.m("SUBTRACT", n0, .5), wet_band * 1.6)), z); wet = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=dz, From_Min=-wet_band, From_Max=wet_band * .3)[0]; wet = g.m("MULTIPLY", wet, damp) if damp < 1 else wet
    wp = vm(g, "ADD", p, vm(g, "SCALE", vm(g, "SUBTRACT", g.n("TexNoise", Vector=p, Scale=1.5, Detail=3.0)["Color"], (.5, .5, .5)), scale=.62)); rip = g.n("TexWave", {"wave_type": "BANDS", "bands_direction": "Y"}, Vector=g.n("Mapping", Vector=wp, Scale=(.35, 1.0, 1))[0], Scale=3.2, Distortion=9.0, Detail=3.0, Detail_Scale=.8)[0]; rip = g.m("MULTIPLY", rip, g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.n("TexNoise", Vector=p, Scale=.9, Detail=3.0)[0], From_Min=.36, From_Max=.60)[0])
    pud = g.m("MULTIPLY", g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.n("TexNoise", Vector=g.n("Mapping", Vector=p, Scale=(.10, .22, 1))[0], Scale=1.0, Detail=4.0)[0], From_Min=.55, From_Max=.61)[0], g.m("MULTIPLY", wet, puddles)); g.pud = pud
    col2 = g.mix(wet, col, g.mix(1.0, col, (.36, .34, .33, 1), "MULTIPLY")); g.set(Base_Color=g.mix(pud, col2, (.02, .03, .035, 1)), Roughness=g.m("ADD", .03, g.m("MULTIPLY", g.m("SUBTRACT", 1.0, pud), g.m("SUBTRACT", .88, g.m("MULTIPLY", wet, .68)))), Coat_Weight=g.m("MULTIPLY", wet if damp >= 1 else pud, .75), Coat_Roughness=.06, Specular_IOR_Level=.5)
    h = g.m("ADD", g.m("MULTIPLY", tex(g, slug, "disp", q), 1.0), g.m("MULTIPLY", rip, g.m("MULTIPLY", wet, .7) if damp >= 1 else 1.5)); g.set(Normal=g.bump(h, .75 if damp >= 1 else 1.0, .02 if damp >= 1 else .05), Coat_Normal=g.bump(g.n("TexNoise", Vector=p, Scale=2.2, Detail=4.0)[0], .10, .02)); g.wet = wet; return m, g


def water(name="sea", deep=(.004, .020, .028), shallow=(.05, .17, .17), rough=.06, chop=.35, foam=1.0, bed=None, sss=.0):
    """Sea surface. bed: (slope, y0, z0) of the beach under it, used to put lace foam where it runs thin."""
    m, g = mat(name, deep, rough); g.set(IOR=1.333); p = g.n("NewGeometry")["Position"]; s = g.n("SeparateXYZ", _0=p); t = g.value(0.0); key(t, [(-100, -100 / 30), (3000, 100.0)]); _lin(m); g.time = t
    n1 = g.n("TexNoise", {"noise_dimensions": "4D"}, Vector=g.n("Mapping", Vector=p, Scale=(1.0, 1.7, 1))[0], W=g.m("MULTIPLY", t, .8), Scale=1.3, Detail=7.0, Roughness=.62)[0]; n2 = g.n("TexNoise", {"noise_dimensions": "4D"}, Vector=p, W=g.m("MULTIPLY", t, 1.6), Scale=7.0, Detail=4.0)[0]
    far = g.n("MapRange", Value=g.n("CameraData")[2], From_Min=20.0, From_Max=900.0, To_Min=1.0, To_Max=.12)[0]; g.set(Normal=g.n("Bump", Strength=g.m("MULTIPLY", far, chop), Distance=.16, Height=g.m("ADD", n1, g.m("MULTIPLY", n2, .16)))[0])
    if bed is None: g.foam = g.value(0.0); return m, g
    depth = g.m("SUBTRACT", s[2], g.m("ADD", bed[2], g.m("MULTIPLY", g.m("SUBTRACT", s[1], bed[1]), bed[0]))); w = g.n("TexNoise", {"noise_dimensions": "4D"}, Vector=p, W=g.m("MULTIPLY", t, .35), Scale=.8, Detail=4.0)["Color"]
    vo = g.t.nodes.new("ShaderNodeTexVoronoi"); vo.feature = "DISTANCE_TO_EDGE"; g.put(vo.inputs["Vector"], vm(g, "ADD", p, vm(g, "SCALE", w, scale=1.7))); g.put(vo.inputs["Scale"], 3.4); lace = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=vo.outputs["Distance"], From_Min=.10, From_Max=.01)[0]
    fz = g.n("TexNoise", {"noise_dimensions": "4D"}, Vector=p, W=t, Scale=14.0, Detail=5.0)[0]; edge = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=depth, From_Min=.075, From_Max=.01)[0]; near = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=depth, From_Min=.55, From_Max=.05)[0]
    f = g.m("MULTIPLY", g.m("MAXIMUM", g.m("MULTIPLY", edge, g.m("ADD", .55, g.m("MULTIPLY", fz, .8))), g.m("MULTIPLY", g.m("MULTIPLY", lace, near), g.m("ADD", .35, g.m("MULTIPLY", fz, .9)))), foam, clamp=True); g.foam = f
    sh = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=depth, From_Min=1.4, From_Max=.0)[0]
    g.set(Base_Color=g.mix(f, g.mix(sh, (*deep, 1), (*shallow, 1)), (.86, .89, .90, 1)), Roughness=g.m("ADD", rough, g.m("MULTIPLY", f, .75)), Alpha=g.m("MAXIMUM", g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=depth, From_Min=-.01, From_Max=.10, To_Min=.0, To_Max=1.0)[0], g.m("MULTIPLY", f, .9))); return m, g


def _lin(idb):
    for fc in _curves(idb):
        for k in fc.keyframe_points: k.interpolation = "LINEAR"


def ocean(m_, z=0.0, near=80, scale=.35, wind=6.0, seed=4, choppy=1.0, res=16, t0=0.0, speed=1.0, rep=3, far=True, centre=(0, 0), align=.3, direct=math.pi / 2):
    """FFT sea (Blender's ocean modifier) in metres: a fine near sheet and a coarse one to the horizon."""
    obs = []
    for nm, size, r_, rs, sc_, dz in (("sea_near", near, rep, res, scale, 0.0),) + ((("sea_far", 420, 7, 9, scale * 1.6, -.25),) if far else ()):
        me = bpy.data.meshes.new(nm); o = link(bpy.data.objects.new(nm, me)); me.from_pydata([(0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0)], [], [(0, 1, 2, 3)]); me.materials.append(m_)
        d = o.modifiers.new("ocean", "OCEAN"); d.geometry_mode = "GENERATE"; d.repeat_x = d.repeat_y = r_; d.resolution = d.viewport_resolution = rs; d.spatial_size = size; d.wave_scale = sc_; d.choppiness = choppy; d.wind_velocity = wind; d.wave_alignment = align; d.wave_direction = direct; d.random_seed = seed
        d.time = t0; d.keyframe_insert("time", frame=0); d.time = t0 + 100.0 * speed; d.keyframe_insert("time", frame=3000)
        for fc in [fc for la in o.animation_data.action.layers for st in la.strips for cb in st.channelbags for fc in cb.fcurves]:
            for k in fc.keyframe_points: k.interpolation = "LINEAR"
        w = size * r_; o.location = (centre[0] - w / 2, centre[1] - (w * .12 if nm == "sea_near" else -near * rep * .80), z + dz)
        if nm == "sea_far": o.location.x = centre[0] - w / 2
        obs.append(o)
    return obs


# ------------------------------------------------------------------------------------------------ models and people
_CACHE = {}
def model(slug, keep=None):
    """Poly Haven model -> list of mesh objects (hidden originals); returns [(mesh, matrix)] and the size box."""
    if slug in _CACHE: return _CACHE[slug]
    import glob
    f = glob.glob(os.path.join(lib.A("models", slug), "*.gltf"))[0]; before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); new = [o for o in bpy.data.objects if o not in before]; bpy.context.view_layer.update(); out = []
    for o in new:
        if o.type == "MESH":
            out.append((o.name, o.data, o.matrix_world.copy()))
            for m_ in o.data.materials:
                if m_ and "glass" in m_.name.lower():          # thin clear glass: Poly Haven's comes in black
                    m_.node_tree.nodes.clear(); g = NT(m_); f = g.n("LayerWeight", Blend=.12)["Fresnel"]; g.n("OutputMaterial", Surface=g.n("MixShader", _0=f, _1=g.n("BsdfTransparent")[0], _2=g.n("BsdfGlossy", Roughness=.02)[0])[0])
    P = np.concatenate([np.array([tuple(M @ V(c)) for c in o.bound_box]) for o in new if o.type == "MESH" for M in [o.matrix_world.copy()]]); [bpy.data.objects.remove(o) for o in new]; _CACHE[slug] = (out, P.min(0), P.max(0)); return _CACHE[slug]


def put(slug, loc, rot=0.0, scale=1.0, height=None, width=None, only=None, tilt=(0, 0), sink=0.0, parent=None):
    """Place a model standing on loc; scale it by its real measured height or width if given."""
    parts, lo, hi = model(slug); parts = [q for q in parts if only is None or only in q[0]]
    if only is not None: P = np.concatenate([np.array([tuple(M @ v.co) for v in me.vertices]) for _, me, M in parts]); lo, hi = P.min(0), P.max(0)
    s = scale if not (height or width) else height / (hi[2] - lo[2]) if height else width / max(hi[0] - lo[0], hi[1] - lo[1]); e = empty(slug, loc, parent); e.rotation_euler = (math.radians(tilt[0]), math.radians(tilt[1]), math.radians(rot)); mid = V(((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2] + sink / s))
    for nm, me, M in parts: o = link(bpy.data.objects.new(nm, me), e); o.matrix_basis = Matrix.Scale(s, 4) @ Matrix.Translation(-mid) @ M
    return e


def person(loc, height=1.76, rot=0.0, child=False, shirt=(.10, .12, .16), legs=(.06, .07, .09), hair=(.03, .02, .015), look=0.0, arms=13, stance=.0, long=True, hand=None, up=12):
    """A clothed figure from Blender Studio's CC0 body: shirt and trousers are pulled out of the body mesh and given folds. Seen from behind and small."""
    with bpy.data.libraries.load(lib.A("suit069", "anatomy.blend")) as (a, b): b.objects = ["GEO-body_male_realistic"]
    src = b.objects[0]; me = src.data; n = len(me.vertices); P = np.empty(n * 3); me.vertices.foreach_get("co", P); P = P.reshape(-1, 3); N = np.empty(n * 3); me.vertices.foreach_get("normal", N); N = N.reshape(-1, 3); P = P - [0, 0, P[:, 2].min()]; H = P[:, 2].max(); P /= H; F = [tuple(f.vertices) for f in me.polygons]; bpy.data.objects.remove(src)
    sm = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); X, Y, Z = P.T.copy()
    # bring the arms down
    armv = np.zeros(n, bool); along = np.hypot(np.abs(X) - .105, Z - .815)
    for s in (-1, 1):
        w = sm(s * X - (.100 + .022 * sm(Z, .80, .55)), 0, .022) * (Z < .87) * ((Z > .56) | ((np.abs(X) > .140) & (Z > .36))); a_ = math.radians(arms if not (hand == s) else arms - up); armv |= w > .5; px, pz = s * .105, .815; dx, dz = X - px, Z - pz; c, q = np.cos(a_ * w * s), np.sin(a_ * w * s); X, Z = np.where(w > 0, px + dx * c + dz * q, X), np.where(w > 0, pz + dz * c - dx * q, Z)
    if child: k = sm(Z, .84, .90); X, Y = X * (1 + .30 * k), Y * (1 + .30 * k); Z = Z + .30 * np.maximum(Z - .86, 0)
    Z = np.where(np.abs(X) > .5, Z, Z); X = X * (1 - .34 * sm(Z, .47, .06) * (np.abs(X) < .2)) + stance * np.sign(X) * sm(Z, .48, .0) * .5; P2 = np.stack([X, Y, Z], -1); arm = sm(np.abs(X), .105, .125)
    e = empty("person", loc); e.rotation_euler.z = math.radians(rot); S = height
    def part(name, sel, off, mt, fold=.0, seed=1, shape=None):
        idx = np.flatnonzero(sel); mp = -np.ones(n, int); mp[idx] = np.arange(len(idx)); f = [tuple(mp[list(q)]) for q in F if all(sel[i] for i in q)]; d = np.broadcast_to(off, (n,))[idx] + fold * (fbm(X[idx] * 9 + Y[idx] * 5, Z[idx] * 16, 1.0, seed, 3)); v = (P2[idx] + N[idx] * d[:, None]); v = shape(v, Z[idx], np.abs(X[idx])) if shape else v; v = v * S; o = mesh(name, v, f, mt, parent=e); s_ = o.modifiers.new("s", "SUBSURF"); s_.render_levels = 1; s_.levels = 0; return o
    def drape(v, cx, w, z, grow=1.0, seed=1):
        # hang the cloth: pull each slice out to a smooth oval, so it doesn't cling
        zs = np.linspace(z[w > 0].min(), z[w > 0].max(), 26); A = []
        for q in zs: s_ = (np.abs(z - q) < .02) & (w > 0); s_ = s_ if s_.any() else (w > 0); y0, y1 = v[s_, 1].min(), v[s_, 1].max(); A.append((np.abs(v[s_, 0] - cx).max(), (y1 - y0) / 2, (y0 + y1) / 2))
        A = np.array(A); A = np.stack([np.convolve(np.pad(A[:, i], 2, "edge"), np.ones(5) / 5, "valid") for i in range(3)], 1); ax, ay, yc = [np.interp(z, zs, A[:, i]) for i in range(3)]; t = np.arctan2((v[:, 1] - yc) / ay, (v[:, 0] - cx) / ax); r_ = grow * (1 + .035 * np.sin(5 * t + 9 * z + seed) + .03 * fbm(t * 2, z * 14, 1.0, seed, 3)); o_ = v.copy(); o_[:, 0] = cx + ax * np.sign(np.cos(t)) * np.abs(np.cos(t)) ** .86 * r_; o_[:, 1] = yc + ay * np.sign(np.sin(t)) * np.abs(np.sin(t)) ** .86 * r_; return v + (o_ - v) * w[:, None]
    def jacket(v, z, ax): return drape(v, 0.0, np.where(ax < .118, sm(z, .74, .62), 0) + 1e-9 * 0, z, 1.0, 3)
    def slacks(v, z, ax):
        for s in (-1, 1):
            w = np.where(np.sign(v[:, 0]) == s, sm(z, .455, .40), 0.0); cx = s * np.median(np.abs(v[(w > .5), 0])); v = drape(v, cx, w, z, .90, 5 + s)
        return v
    skin, _ = mat("skin", (.42, .24, .16), .5, Subsurface_Weight=.15, Subsurface_Radius=(.01, .004, .002)); one = np.ones(n)
    def cloth(nm, c):
        m_, g = mat(nm, c, .92, Sheen_Weight=.25); nz = g.n("TexNoise", Vector=g.obj(), Scale=9.0, Detail=6.0)[0]; g.set(Base_Color=g.mix(nz, (*[x * .6 for x in c], 1), (*[min(1, x * 1.35) for x in c], 1)), Normal=g.bump(nz, .4, .02)); return m_
    part("body", ((Z > .80) & ~armv) | (armv & (along > .285)), 0 * one, skin); part("shirt", ((Z > .425) & (Z < .868) & (np.abs(X) < .122) & ~armv) | (armv & (along < .318)) | ((Z > .60) & (Z < .868) & ~armv), .012 + .020 * sm(Z, .76, .47), cloth("shirt", shirt), .006, 2, jacket)
    part("trousers", ~armv & (Z < .57) & (Z > (.018 if long else .28)) & (np.abs(X) < np.where(Z > .40, .128, .16)), .013 + .013 * sm(Z, .34, .05), cloth("trousers", legs), .005, 3, slacks); part("shoes", ~armv & (Z < .085), .014 * one, cloth("shoes", (.03, .03, .035)))
    head = (Z > .875) if not child else (Z > .885); hs = head & (Z > .925 - .0 * Y) | (head & (Y > .012) & (Z > .885)); part("hair", hs, .006 * one, cloth("hair", hair), .002, 5)
    # real strands over the cap, falling down and out, so the outline is soft instead of a helmet
    r = np.random.default_rng(7 + child); ix = np.flatnonzero(hs); m_ = 9000; j = r.choice(ix, m_); base = P2[j] + r.normal(0, .004, (m_, 3)) + N[j] * .004; d = N[j] * .55 + np.array([0, .10, -.75]) + r.normal(0, .26, (m_, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; L_ = (r.uniform(.024, .050, m_) if child else r.uniform(.010, .026, m_))[:, None]; sd = np.cross(d, r.normal(0, 1, (m_, 3))); sd /= np.linalg.norm(sd, axis=1)[:, None]; wd_ = .0013
    mid = base + d * L_ * .55 + N[j] * .004; tip = base + d * L_ + np.array([0, 0, -.35]) * L_; V_ = np.stack([base - sd * wd_, base + sd * wd_, mid + sd * wd_, mid - sd * wd_, tip], 1).reshape(-1, 3) * S; f_ = [t_ for i in range(m_) for t_ in ((5 * i, 5 * i + 1, 5 * i + 2, 5 * i + 3), (5 * i + 3, 5 * i + 2, 5 * i + 4))]; mesh("strands", V_, f_, bpy.data.materials["hair"] if bpy.data.materials.get("hair") else cloth("hair", hair), parent=e); return e
