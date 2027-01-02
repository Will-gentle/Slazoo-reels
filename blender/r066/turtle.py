"""Sea turtles for reel 066, built in code. Turtle units: shell length 1, +Y forward, +Z up. build() makes the parts once; spawn() places a turtle; crawl() and swim() move it."""
import math, os, sys
sys.path[:0] = [os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "r067"), os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "r070")]
from land import *
D66 = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "turtle066")
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))


def npz(n): d = np.load(os.path.join(D66, n + ".npz")); return d["v"].astype(float), d["f"]


def attrs(o, **kw):
    for k, v in kw.items():
        v = np.asarray(v, np.float32)
        if v.ndim == 2: a = o.data.attributes.new(k, "FLOAT_VECTOR", "POINT"); a.data.foreach_set("vector", v.ravel())
        else: a = o.data.attributes.new(k, "FLOAT", "POINT"); a.data.foreach_set("value", v.ravel())


def fastmesh(name, v, f, mats, parent=None):
    f = np.asarray(f, np.int32); k = f.shape[1]; me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set("co", np.asarray(v, np.float32).ravel()); me.loops.add(f.size); me.loops.foreach_set("vertex_index", f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, f.size, k, dtype=np.int32))
    try: me.polygons.foreach_set("loop_total", np.full(len(f), k, np.int32))
    except Exception: pass
    me.update(calc_edges=True); me.validate(); me.shade_smooth(); [me.materials.append(m) for m in (mats if isinstance(mats, (list, tuple)) else [mats])]; return link(bpy.data.objects.new(name, me), parent)


# ---------------------------------------------------------------- shell
VERT = np.array([(0, .375), (0, .205), (0, .010), (0, -.185), (0, -.345)]); COST = np.array([(.155, .385), (.235, .245), (.262, .055), (.235, -.130), (.150, -.290)]); NM = 12


def shell(res=(240, 300), adult=0.0):
    nu, nv = res; U, W_ = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nv)); vv = W_ ** 1.0; lv = [0, .02, .06, .15, .28, .42, .60, .78, .90, .97, 1]; w = np.interp(vv, lv, [.115, .185, .262, .350, .405, .415, .372, .268, .150, .062, .006]); h = np.interp(vv, lv, [.030, .048, .078, .130, .175, .195, .180, .125, .070, .030, .010])
    k = np.ones(9) / 9; sm_ = lambda A: np.apply_along_axis(lambda q: np.convolve(np.pad(q, 4, "edge"), k, "valid"), 0, A); w, h = sm_(w), sm_(h) * (1 + .12 * adult); y = .5 - vv; au = np.abs(U)
    arc = (vv * NM) % 1.0; w = w * (1 + .035 * ss(vv, .45, .8) * (arc - .5)); x = U * w; z = h * (1 - au ** 2.3) ** .70 + .012 * ss(au, .80, 1.0)
    # scutes: who owns this point, and how far to the border
    P = np.stack([x, y], -1); S = np.concatenate([VERT, COST, COST * [-1, 1]]); wt = np.r_[np.full(5, .0042), np.zeros(10)]; d2 = ((P[:, :, None] - S) * [1.0, 1.0]); d2 = (d2 ** 2).sum(-1) - wt; o = np.argsort(d2, -1)[..., :2]; A, B = S[o[..., 0]], S[o[..., 1]]; gap = (np.take_along_axis(d2, o[..., 1:2], -1)[..., 0] - np.take_along_axis(d2, o[..., :1], -1)[..., 0]) / (2 * np.linalg.norm(A - B, axis=-1)); sid = o[..., 0].astype(float)
    rim = .835; mar = au > rim; bm = np.minimum(np.abs(au - rim) * w * .9, np.minimum(arc, 1 - arc) / NM * 1.05); bd = np.where(mar, bm, np.minimum(gap, np.abs(au - rim) * w * .9)); sid = np.where(mar, 20 + np.floor(vv * NM) + 20 * (U > 0), sid)
    plate = 1 - np.exp(-bd / .020); z = z + (.013 - .005 * adult) * plate * (1 - .5 * mar) - .0075 * np.exp(-(bd / .0042) ** 2)
    saw = np.zeros_like(x)
    for cx, cy in VERT: t = np.clip((cy + .09 - y) / .18, 0, 1); saw = np.maximum(saw, np.where((y < cy + .09) & (y > cy - .11), t ** 1.4 * np.clip((y - cy + .11) / .03, 0, 1), 0))
    z = z + (1 - .8 * adult) * .030 * saw * np.exp(-(x / .020) ** 2); cl = np.interp(y, [-.36, -.13, .055, .245, .40], [.135, .205, .225, .205, .13]); z = z + (1 - .95 * adult) * .014 * np.exp(-((np.abs(x) - cl) / .018) ** 2) * ss(-y, -.38, -.2)
    z = z + .0016 * fbm(x, y, 26, 3, 4) * (1 + adult); top = np.stack([x, y, z], -1).reshape(-1, 3); bz = -.062 * (1 - au ** 3.2) ** .5 * np.interp(vv, [0, .06, .3, .7, .95, 1], [.2, .7, 1, .95, .4, .1]) - .006 * np.exp(-(np.abs(np.abs(x) - .0) / .006) ** 2); bot = np.stack([x * .985, y * .985, bz], -1).reshape(-1, 3)
    i = np.arange(nu * nv).reshape(nv, nu); q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); n = nu * nv; e = []
    for L in (i[:, 0], i[:, -1][::-1], i[0, ::-1], i[-1]): e.append(np.stack([L[:-1], L[1:], L[1:] + n, L[:-1] + n], -1))
    F = np.concatenate([q, q[:, ::-1] + n] + e); V_ = np.concatenate([top, bot]); return V_, F, dict(bd=np.r_[bd.ravel(), np.full(n, .03)], sid=np.r_[sid.ravel(), np.full(n, 50.)], under=np.r_[np.zeros(n), np.ones(n)], rim=np.r_[au.ravel(), au.ravel()], rest=V_)


# ---------------------------------------------------------------- flippers
def flipper(kind="fore", res=(56, 110), adult=0.0):
    """Root at the origin, reaching along +X, leading edge towards +Y."""
    na, ns = res; s = np.linspace(0, 1, ns); fore = kind == "fore"; L = (.86 if fore else .40) * (1 - .26 * adult * fore); c = np.interp(s, [0, .10, .30, .48, .68, .86, .95, 1], [.100, .140, .148, .168, .142, .096, .058, .006] if fore else [.070, .090, .130, .172, .182, .145, .095, .008]); k = np.ones(7) / 7; c[3:-3] = np.convolve(c, k, "valid"); th = np.interp(s, [0, .15, .5, .9, 1], [.046, .034, .017, .007, .002]) * (1 if fore else .85); mid = (.10 * np.sin(np.pi * np.clip(s * 1.15, 0, 1)) - .30 * s ** 2.1) if fore else (-.10 * s ** 1.6); x = s * L - (.05 * s ** 4 if fore else 0)
    a = np.linspace(0, 2 * np.pi, na, endpoint=False); ca, sa = np.cos(a), np.sin(a); yy = np.sign(ca) * np.abs(ca) ** .9; zz = np.sign(sa) * np.abs(sa) ** 1.0 * (.55 + .45 * np.clip(ca * .9 + .35, 0, 1)); X = np.repeat(x[:, None], na, 1); edge = .5 + .5 * yy; scal = .010 * np.sin(s[:, None] * 74) * (ca < -.6) * s[:, None] * 0.6; Y = mid[:, None] + c[:, None] * .5 * yy + scal * .6; Z = th[:, None] * zz
    V_ = np.stack([X, Y, Z], -1).reshape(-1, 3); f = [(i * na + k_, i * na + (k_ + 1) % na, (i + 1) * na + (k_ + 1) % na, (i + 1) * na + k_) for i in range(ns - 1) for k_ in range(na)]; S = np.repeat(s[:, None], na, 1).ravel(); E = np.repeat(edge[None], ns, 0).ravel()
    return V_, np.array(f), dict(span=S, lead=E, rest=V_, under=np.clip(-np.repeat(sa[None], ns, 0).ravel() * 2, 0, 1)), L


def flex(V_, L, ang):
    """Bend along the span: positive lifts the tip."""
    s = np.clip(V_[:, 0] / L, 0, 1); n = 200; u = np.linspace(0, 1, n); th = ang * u ** 1.6; cx, cz = np.r_[0, np.cumsum(np.cos(th[:-1]))] / (n - 1) * L, np.r_[0, np.cumsum(np.sin(th[:-1]))] / (n - 1) * L; t = ang * s ** 1.6; o = V_.copy(); x0 = np.interp(s, u, cx); z0 = np.interp(s, u, cz); o[:, 0] = x0 - V_[:, 2] * np.sin(t); o[:, 2] = z0 + V_[:, 2] * np.cos(t); return o


def twist(V_, L, ang): t = ang * np.clip(V_[:, 0] / L, 0, 1) ** 1.3; o = V_.copy(); o[:, 1] = V_[:, 1] * np.cos(t) - V_[:, 2] * np.sin(t); o[:, 2] = V_[:, 1] * np.sin(t) + V_[:, 2] * np.cos(t); return o


# ---------------------------------------------------------------- materials
def at(g, n): return g.n("Attribute", {"attribute_name": n})
def _mixs(a, b, t): return [(pa, tuple((1 - t) * x + t * y for x, y in zip(ca, cb))) for (pa, ca), (_, cb) in zip(a, b)]
def _mixc(a, b, t): return tuple((1 - t) * x + t * y for x, y in zip(a, b))


def shell_mat(adult=0.0, wet=0.3, name="shell", sandy=0.0):
    m, g = mat(name, (.05, .03, .02), .5); p = at(g, "rest")["Vector"]; bd, sid, un, rim = (at(g, k)["Fac"] for k in ("bd", "sid", "under", "rim")); rnd = g.n("TexWhiteNoise", {"noise_dimensions": "1D"}, W=sid)[0]; n = g.n("TexNoise", Vector=p, Scale=9.0, Detail=9.0, Roughness=.62)[0]; n2 = g.n("TexNoise", Vector=g.n("Mapping", Vector=p, Scale=(1, 1, 1))[0], Scale=46.0, Detail=6.0, Roughness=.6)[0]; gr = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=bd, From_Min=.001, From_Max=.010)[0]
    if adult < .5: base = g.ramp(g.m("ADD", g.m("MULTIPLY", n, .75), g.m("MULTIPLY", rnd, .25)), [(.25, (.020, .013, .010)), (.55, (.060, .037, .024)), (.80, (.120, .075, .046))])
    else: base = g.ramp(g.m("ADD", g.m("MULTIPLY", n, .8), g.m("MULTIPLY", rnd, .22)), [(.25, (.060, .025, .012)), (.50, (.180, .078, .030)), (.68, (.300, .150, .055)), (.85, (.42, .27, .11))])
    rings = g.m("SINE", g.m("ADD", g.m("MULTIPLY", bd, 620.0 if adult < .5 else 900.0), g.m("MULTIPLY", n, 9.0))); ray = g.n("TexNoise", Vector=g.n("Mapping", Vector=p, Scale=(60, 9, 9))[0], Scale=1.0, Detail=5.0)[0]
    c = g.mix(gr, (.012, .008, .006, 1) if adult < .5 else (.30, .20, .09, 1), base); edge = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=rim, From_Min=.90, From_Max=1.0)[0]; c = g.mix(g.m("MULTIPLY", edge, .75), c, (.30, .20, .12, 1)); c = g.mix(un, c, (.42, .31, .20, 1) if adult < .5 else (.62, .48, .26, 1))
    h = g.m("ADD", g.m("MULTIPLY", rings, .16), g.m("ADD", g.m("MULTIPLY", n2, .8), g.m("MULTIPLY", ray, .25))); rough = g.m("ADD", .62 - .34 * wet, g.m("MULTIPLY", n2, .22))
    if adult > .5: al = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.n("TexNoise", Vector=p, Scale=5.0, Detail=10.0, Roughness=.7)[0], From_Min=.56, From_Max=.70)[0]; c = g.mix(g.m("MULTIPLY", al, .65), c, (.085, .095, .030, 1))
    if sandy: c, rough = sand_on(g, p, c, rough, sandy, gr)
    g.set(Base_Color=c, Roughness=rough, Specular_IOR_Level=.5, Coat_Weight=.15 + .55 * wet, Coat_Roughness=.18, Subsurface_Weight=.06, Subsurface_Radius=(.03, .015, .008), Normal=g.bump(h, .55, .006)); return m


def sand_on(g, p, c, rough, k, gr=None):
    """Grains stuck to the skin and packed in the grooves."""
    v = g.n("TexVoronoi", Vector=p, Scale=70.0, Randomness=1.0); blob = g.n("TexNoise", Vector=p, Scale=6.0, Detail=5.0, Roughness=.65)[0]; f = g.m("MULTIPLY", g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=v["Distance"], From_Min=.34, From_Max=.20)[0], g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.m("ADD", blob, g.m("MULTIPLY", g.m("SUBTRACT", 1.0, gr), .25) if gr is not None else 0.0), From_Min=.66 - .22 * k, From_Max=.74 - .18 * k)[0]); col = g.mix(v["Color"], (.34, .27, .19, 1), (.62, .53, .41, 1)); return g.mix(f, c, col), g.mix(f, g.n("CombineXYZ", X=rough, Y=rough, Z=rough)[0], (.9, .9, .9, 1))


def skin_mat(adult=0.0, wet=.3, name="skin", sandy=0.0, fl=False):
    m, g = mat(name, (.05, .035, .025), .5); p = at(g, "rest")["Vector"]; n = g.n("TexNoise", Vector=p, Scale=7.0, Detail=8.0, Roughness=.6)[0]; un = at(g, "under")["Fac"]
    q = vm(g, "ADD", p, vm(g, "SCALE", vm(g, "SUBTRACT", g.n("TexNoise", Vector=p, Scale=12.0, Detail=2.0)["Color"], (.5, .5, .5)), scale=.020)); S = (26.0, 62.0) if not fl else (30.0, 58.0); de = [g.n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=q, Scale=s, Randomness=.85)[0] for s in S]; cid = g.n("TexVoronoi", Vector=q, Scale=S[0], Randomness=.85)["Color"]
    big = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=at(g, "lead")["Fac"], From_Min=.55, From_Max=.80)[0] if fl else g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.n("SeparateXYZ", _0=p)[1], From_Min=.56, From_Max=.66)[0]
    e = g.mix(big, g.n("CombineXYZ", X=g.m("MULTIPLY", de[1], 2.2))[0], g.n("CombineXYZ", X=de[0])[0]); e = g.n("SeparateXYZ", _0=e)[0]; pl = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=e, From_Min=.012, From_Max=.10)[0]; cr = g.n("SeparateXYZ", _0=cid)[0]
    dark = g.ramp(g.m("ADD", g.m("MULTIPLY", n, .7), g.m("MULTIPLY", cr, .3)), _mixs([(.25, (.018, .012, .010)), (.55, (.055, .036, .026)), (.85, (.13, .088, .060))], [(.25, (.085, .038, .016)), (.55, (.21, .105, .040)), (.85, (.36, .22, .095))], adult)); lightc = _mixc((.24, .165, .11, 1), (.52, .40, .21, 1), adult); c = g.mix(pl, lightc, dark)
    if fl: s = at(g, "span")["Fac"]; tr = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=at(g, "lead")["Fac"], From_Min=.16, From_Max=.02)[0]; c = g.mix(g.m("MULTIPLY", tr, .8), c, lightc)
    c = g.mix(g.m("MULTIPLY", un, .8), c, (.40, .29, .19, 1) if adult < .5 else (.66, .54, .33, 1)); rough = g.m("ADD", .60 - .30 * wet, g.m("MULTIPLY", n, .2)); mi = g.n("TexNoise", Vector=p, Scale=95.0, Detail=8.0, Roughness=.72)[0]; mv = g.n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=vm(g, "ADD", p, vm(g, "SCALE", g.n("TexNoise", Vector=p, Scale=60.0, Detail=3.0)["Color"], scale=.008)), Scale=170.0)[0]; mv = g.n("MapRange", Value=mv, From_Min=0.0, From_Max=.18)[0]; c = g.mix(1.0, c, g.n("CombineXYZ", X=g.m("ADD", .55, g.m("MULTIPLY", mi, .9)), Y=g.m("ADD", .55, g.m("MULTIPLY", mi, .9)), Z=g.m("ADD", .55, g.m("MULTIPLY", mi, .9)))[0], "MULTIPLY"); rough = g.m("ADD", rough, g.m("MULTIPLY", g.m("SUBTRACT", mi, .5), .5), clamp=True); fine = g.m("ADD", g.m("MULTIPLY", mi, .38), g.m("MULTIPLY", mv, .10))
    if sandy: c, rough = sand_on(g, p, c, rough, sandy)
    g.set(Base_Color=c, Roughness=rough, Coat_Weight=.10 + .5 * wet, Coat_Roughness=.2, Subsurface_Weight=.12, Subsurface_Radius=(.05, .02, .01), Normal=g.bump(g.m("ADD", g.m("ADD", g.m("MULTIPLY", pl, .7), fine), g.m("MULTIPLY", n, .3)), .48, .0065)); return m


def eye_mat(adult=0.0):
    """Nearly black, with a brown iris that shows when the light is strong."""
    m, g = mat("eye%02d" % int(adult * 100), (.006, .005, .005), .04, Coat_Weight=1.0, Coat_Roughness=.01, IOR=1.45); q = g.n("SeparateXYZ", _0=g.obj()); r = vm(g, "LENGTH", g.n("CombineXYZ", X=0.0, Y=q[1], Z=q[2])[0]); an = g.m("ARCTAN2", q[2], q[1]); st = g.n("TexNoise", Vector=g.n("CombineXYZ", X=g.m("MULTIPLY", g.m("SINE", an), 9.0), Y=g.m("MULTIPLY", g.m("COSINE", an), 9.0), Z=g.m("MULTIPLY", r, 1.6))[0], Scale=2.2, Detail=6.0, Roughness=.65)[0]; k = .25 + .75 * adult; ir = g.ramp(st, [(.3, (.030 * k, .014 * k, .006 * k)), (.52, (.15 * k, .072 * k, .024 * k)), (.72, (.36 * k, .20 * k, .07 * k))]); mk = g.m("MULTIPLY", g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=r, From_Min=.47, From_Max=.53)[0], g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=r, From_Min=.90, From_Max=.76)[0]); g.set(Base_Color=g.mix(mk, (.004, .0035, .003, 1), ir)); return m


# ---------------------------------------------------------------- build and place
KIT = {}
PIV = dict(FL=(-.285, .255, -.012), FR=(.285, .255, -.012), RL=(-.205, -.365, -.018), RR=(.205, -.365, -.018))


def build(key_="hero", adult=0.0, wet=.3, sandy=.5, low=False):
    """Makes the shared meshes for one kind of turtle."""
    mats_ = dict(shell=shell_mat(adult, wet, "shell_" + key_, sandy), skin=skin_mat(adult, wet, "skin_" + key_, sandy), fl=skin_mat(adult, wet, "flip_" + key_, sandy, fl=True), eye=eye_mat(adult)); K = {}
    v, f, a = shell((240, 300) if not low else (64, 78), adult); o = fastmesh("t_shell", v, f, mats_["shell"]); attrs(o, **a); K["shell"] = o.data
    hv, hf = npz("head"); sv, sf = npz("stump"); hs = 1.0 - .16 * adult; hv = (hv - [0, .40, 0]) * hs + [0, .40, 0]
    if adult > .5: sv = np.array(sv); k_ = sv[:, 1] < -.43; sv[k_, 1] = -.43 + (sv[k_, 1] + .43) * .34     # a grown female's tail barely clears her shell
    for nm, v, f in (("head", hv, hf), ("stump", sv, sf)):
        if low: me = bpy.data.meshes.new("x"); me.from_pydata(v.tolist(), [], f.tolist()); ob = link(bpy.data.objects.new("x", me)); md = ob.modifiers.new("d", "DECIMATE"); md.ratio = .035 if nm == "head" else .05; dg = bpy.context.evaluated_depsgraph_get(); ev = ob.evaluated_get(dg).to_mesh(); v = np.array([q.co[:] for q in ev.vertices]); f = np.array([tuple(q.vertices) for q in ev.polygons]); bpy.data.objects.remove(ob)
        o = fastmesh("t_" + nm, v, f, mats_["skin"]); attrs(o, rest=v, under=ss(-v[:, 2], .005, .05)); K[nm] = o.data; bpy.data.objects.remove(o) if False else None
    for nm in ("fore", "hind"):
        v, f, a, L = flipper(nm, (56, 110) if not low else (14, 26), adult)
        for sd in (1, -1): vv = v * [sd, 1, 1]; o = fastmesh(f"t_{nm}{sd}", vv, f if sd > 0 else f[:, ::-1], mats_["fl"]); attrs(o, **{**a, "rest": v}); o.shape_key_add(name="b"); [o.shape_key_add(name=n_).data.foreach_set("co", (q * [sd, 1, 1]).astype(np.float32).ravel()) for n_, q in (("up", flex(v, L, .9)), ("down", flex(v, L, -.9)), ("tw", twist(v, L, .6)))]; [setattr(q, "slider_min", -2) for q in o.data.shape_keys.key_blocks[1:]]; K[f"{nm}{sd}"] = o.data
    ev_, ef = lathe([(0, -1)] + [(math.sin(t), -math.cos(t)) for t in np.linspace(.06, math.pi - .06, 18 if low else 44)] + [(0, 1)], 32 if low else 72); K["eye"] = mesh("t_eye", ev_, ef, mats_["eye"]).data; K["hs"] = hs; K["lid"] = None
    if adult > .2 and not low:
        # one piece of skin round the eye: a wet rim, two soft folds, then down into the head
        t, r_ = np.meshgrid(np.linspace(0, 2 * np.pi, 180, endpoint=False), np.linspace(0, 1, 46)); ra = .86 + .93 * r_; wv = .010 * np.sin(t * 7 + 1) + .007 * np.sin(t * 16 + 2) + .004 * np.sin(t * 31); up_ = np.clip(np.sin(t), 0, 1); q = ra * (1 + wv * np.clip(r_ * 3, 0, 1)) * (1 + .10 * up_ * r_); fold = .0024 * np.cos((q - 1.03) * 2 * np.pi / .30) * np.exp(-((q - 1.14) / .30) ** 2); x = .0325 * np.sqrt(1 - np.clip(.88 * q, 0, .93) ** 2) - .0140 + .0060 * np.clip(-np.cos(t), 0, 1) + .0070 * ss(q, .93, 1.07) - .030 * np.clip(q - 1.07, 0, 2) ** 1.35 + fold + .0016 * np.sin(t * 23 + q * 9) * np.clip(q - 1.05, 0, .3); P = np.stack([x, .0330 * q * np.cos(t), .0298 * q * np.sin(t)], -1); i_ = np.arange(t.size).reshape(t.shape); i_ = np.concatenate([i_, i_[:, :1]], 1); ml, gl = mat("lid%02d" % int(adult * 100), (.2, .12, .07), .5, Subsurface_Weight=.12, Subsurface_Radius=(.03, .012, .008), Coat_Weight=.25 + .5 * wet, Coat_Roughness=.25); pl_ = gl.obj(); nl = gl.n("TexNoise", Vector=pl_, Scale=60.0, Detail=9.0, Roughness=.7)[0]; cr_ = gl.n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=vm(gl, "ADD", pl_, vm(gl, "SCALE", gl.n("TexNoise", Vector=pl_, Scale=80.0)["Color"], scale=.006)), Scale=230.0)[0]; cr_ = gl.n("MapRange", Value=cr_, From_Max=.14)[0]; rr = gl.n("AttributeVal") if False else at(gl, "ring")["Fac"]; c0, c1 = _mixc((.030, .020, .015), (.115, .056, .026), adult), _mixc((.085, .058, .040), (.34, .20, .095), adult); cc = gl.mix(gl.m("ADD", gl.m("MULTIPLY", nl, .8), gl.m("MULTIPLY", rr, .35), clamp=True), (*c0, 1), (*c1, 1)); gl.set(Base_Color=gl.mix(gl.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=rr, From_Min=.10, From_Max=.02)[0], cc, (.014, .009, .007, 1)), Normal=gl.bump(gl.m("ADD", gl.m("MULTIPLY", nl, .5), gl.m("MULTIPLY", cr_, .5)), .5, .006)); o = fastmesh("t_lid", P.reshape(-1, 3), np.stack([i_[:-1, :-1], i_[1:, :-1], i_[1:, 1:], i_[:-1, 1:]], -1).reshape(-1, 4), ml); attrs(o, ring=r_.ravel()); K["lid"] = o.data
    for o in list(bpy.context.scene.collection.objects):
        if o.name.startswith("t_"): bpy.data.objects.remove(o)
    KIT[key_] = K; return K


def spawn(key_, loc=(0, 0, 0), yaw=0.0, size=.45, parent=None, keys=True):
    """A turtle: root empty -> body empty -> shell, stump, head (on a neck pivot), eyes, four flippers."""
    K = KIT[key_]; r = empty("turtle", loc, parent); r.rotation_euler = (0, 0, math.radians(yaw)); r.scale = (size,) * 3; b = empty("body", (0, 0, 0), r); T = dict(root=r, body=b, size=size); mk = lambda n, me, pr: link(bpy.data.objects.new(n, me), pr); mk("shell", K["shell"], b); mk("stump", K["stump"], b); h = empty("neck", (0, .40, .0), b); T["neck"] = h; o = mk("head", K["head"], h); o.location = (0, -.40, 0)
    for s in (-1, 1): e = mk("eye", K["eye"], h); e.scale = (.0325, .0375, .0345); e.location = (s * .0850 * K["hs"] - s * .0030, (.742 - .40) * K["hs"], .066 * K["hs"])
    if K["lid"]:
        for s in (-1, 1): l = mk("lid", K["lid"], h); l.scale = (s, .90, .85); l.location = (s * (.0850 * K["hs"] + .012), (.742 - .40) * K["hs"], .066 * K["hs"])
    for n_, me in (("FR", "fore1"), ("FL", "fore-1"), ("RR", "hind1"), ("RL", "hind-1")):
        md = K[me].copy() if keys else K[me]; o = mk(n_, md, b); o.location = PIV[n_]; o.rotation_mode = "XYZ"; T[n_] = o
    return T


def _fc(o, path, idx, F, V_):
    o.keyframe_insert(path, index=idx, frame=float(F[0]))
    for f, v in zip(F, V_):
        if idx >= 0: getattr(o, path)[idx] = v
        else: setattr(o, path, v)
        o.keyframe_insert(path, index=idx, frame=float(f))


def sk(o, n_, F, V_):
    kb = o.data.shape_keys.key_blocks[n_]
    for f, v in zip(F, V_): kb.value = float(v); kb.keyframe_insert("value", frame=float(f))


def crawl(T, F, rate=2.6, ph=0.0, path=None, zfn=None, lift=.13, wob=1.0, k=1.0):
    """Scramble over sand: diagonal pairs, like a hatchling's run. path(f) -> (x, y, yaw degrees); zfn(x, y) -> ground. F: frames to key."""
    F = np.asarray(F, float); w = 2 * math.pi * rate / 30; r, b = T["root"], T["body"]
    for f in F:
        t = w * f + ph
        if path: x, y, yaw = path(f); z = zfn(x, y) if zfn else 0.0; r.location = (x, y, z + T["size"] * lift); r.rotation_euler[2] = math.radians(yaw); r.keyframe_insert("location", frame=f); r.keyframe_insert("rotation_euler", frame=f)
        b.location[2] = .020 * k * math.cos(2 * t); b.rotation_euler = (math.radians(3 + 3.5 * k * math.cos(2 * t + .6)), math.radians(6 * wob * k * math.sin(t)), math.radians(5 * wob * k * math.sin(t + .5))); b.keyframe_insert("location", index=2, frame=f); b.keyframe_insert("rotation_euler", frame=f)
        n = T["neck"]; n.rotation_euler = (math.radians(9 - 3 * k * math.cos(2 * t + .6)), 0, math.radians(-4 * k * math.sin(t + .5))); n.keyframe_insert("rotation_euler", frame=f)
        for q, sd, off in (("FR", 1, 0), ("RL", -1, .35), ("FL", -1, math.pi), ("RR", 1, math.pi + .35)):
            o = T[q]; fore = q[0] == "F"; s, c = math.sin(t + off), math.cos(t + off); sw = (34 if fore else 26) * k * s; up = max(0.0, c) * (26 if fore else 20) * k; rest = (2 if fore else -34); o.rotation_euler = (math.radians(-14 * sd * 0 + (10 if fore else 0) * c * k), math.radians(-sd * (up - (10 if fore else 12))), math.radians(sd * (rest + sw))); o.keyframe_insert("rotation_euler", frame=f)
            if o.data.shape_keys: kb = o.data.shape_keys.key_blocks; kb["down"].value = .18 + .45 * max(0, c) * k; kb["up"].value = .35 * max(0, -c) * k; kb["down"].keyframe_insert("value", frame=f); kb["up"].keyframe_insert("value", frame=f)


def swim(T, F, rate=1.6, ph=0.0, k=1.0, adult=0.0, path=None):
    """Underwater flight: both front flippers beat together, tips lagging; hind flippers steer. path(f) -> (loc, (pitch, roll, yaw) degrees)."""
    w = 2 * math.pi * rate / 30; r, b = T["root"], T["body"]
    for f in np.asarray(F, float):
        t = w * f + ph
        if path: L_, R_ = path(f); r.location = L_; r.rotation_euler = [math.radians(q) for q in R_]; r.keyframe_insert("location", frame=f); r.keyframe_insert("rotation_euler", frame=f)
        b.location[2] = -.035 * k * math.sin(t - .5); b.rotation_euler[0] = math.radians(3.5 * k * math.sin(t + .4)); b.keyframe_insert("location", index=2, frame=f); b.keyframe_insert("rotation_euler", index=0, frame=f); n = T["neck"]; n.rotation_euler[0] = math.radians(5 - 3 * k * math.sin(t + .2)); n.keyframe_insert("rotation_euler", index=0, frame=f)
        el = (8 + 46 * k * math.sin(t)); lag = math.sin(t - .95); fwd = 12 + 20 * k * math.cos(t); tw_ = -30 * k * math.cos(t)
        for q, sd in (("FR", 1), ("FL", -1)):
            o = T[q]; o.rotation_euler = (math.radians(tw_), math.radians(-sd * el), math.radians(sd * (fwd - 10))); o.keyframe_insert("rotation_euler", frame=f); d = math.sin(t) - lag; kb = o.data.shape_keys.key_blocks; kb["up"].value = max(0, -d) * .75 * k; kb["down"].value = max(0, d) * .75 * k; kb["tw"].value = -.5 * math.cos(t) * k; [kb[z].keyframe_insert("value", frame=f) for z in ("up", "down", "tw")]
        for q, sd in (("RR", 1), ("RL", -1)): o = T[q]; o.rotation_euler = (0, math.radians(-sd * (6 * k * math.sin(t - 1.4) - 4)), math.radians(sd * (-58 + 7 * k * math.sin(t * .5)))); o.keyframe_insert("rotation_euler", frame=f)
