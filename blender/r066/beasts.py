"""The hunters in reel 066: ghost crab, night heron, grouper, jacks, shark; plus weed and eggs."""
from turtle import *


def tint(g, p, s, stops, d=8.0, r=.6): return g.ramp(g.n("TexNoise", Vector=p, Scale=s, Detail=d, Roughness=r)[0], stops)


# ---------------------------------------------------------------- ghost crab: shell 1 wide
def crab(loc, yaw=0.0, size=.5):
    m, g = mat("crab", (.6, .5, .36), .45, Subsurface_Weight=.25, Subsurface_Radius=(.10, .05, .03), Subsurface_Scale=.3, Coat_Weight=.35, Coat_Roughness=.25); p = g.obj(); n = g.n("TexNoise", Vector=p, Scale=5.0, Detail=9.0, Roughness=.68)[0]; sp = g.n("TexVoronoi", Vector=p, Scale=42.0)["Distance"]; c = g.ramp(n, [(.30, (.30, .20, .11)), (.48, (.58, .45, .28)), (.66, (.80, .70, .52))]); g.set(Base_Color=g.mix(g.n("MapRange", Value=sp, From_Min=.28, From_Max=.16)[0], c, (.20, .12, .06, 1)), Normal=g.bump(g.m("ADD", g.m("MULTIPLY", sp, -.6), n), .5, .012))
    w, gw = mat("claw", (.84, .76, .62), .38, Subsurface_Weight=.2, Subsurface_Radius=(.1, .05, .03), Coat_Weight=.4, Coat_Roughness=.2); q = gw.obj(); gw.set(Normal=gw.bump(gw.n("TexVoronoi", Vector=q, Scale=30.0)["Distance"], .5, .02)); ek, _ = mat("crabeye", (.012, .010, .008), .06, Coat_Weight=1.0)
    e = empty("crab", loc); e.rotation_euler.z = math.radians(yaw); e.scale = (size,) * 3; b = empty("cb", (0, 0, .14), e); v, f = npz("crab"); fastmesh("carapace", v, f, m, b); C = dict(root=e, body=b, legs=[], claws=[])
    for s in (-1, 1):
        v, f = tube([(0, 0, 0), (0, .01, .12), (s * .01, .015, .25)], [.030, .026, .030], 12); st = empty("stalk", (s * .19, .34, .24), b); st.rotation_euler = (math.radians(-12), math.radians(s * 10), 0); mesh("st", v, f, m, parent=st); o = lib.obj_from_bm if False else None; ev, ef = lathe([(0, -1)] + [(math.sin(t), -math.cos(t)) for t in np.linspace(.15, math.pi - .15, 12)] + [(0, 1)], 20); ey = mesh("ey", ev, ef, ek, parent=st); ey.scale = (.058, .058, .095); ey.location = (s * .01, .015, .30)
        for i in range(4):
            a = math.radians((52, 18, -14, -44)[i]); L = (.78, .92, .90, .74)[i]; r = empty("leg", (s * .42, .20 - .17 * i, .14), b); r.rotation_euler.z = s * a if s > 0 else math.pi - a; k0 = curve([(0, 0, 0), (.30 * L, 0, .26), (.52 * L, 0, .30)], 8); k1 = curve([(.52 * L, 0, .30), (.78 * L, 0, .02), (1.02 * L, 0, -.29)], 10)
            v, f = tube(k0, lambda u: .056 - .012 * u, 12, flat=.55, up=(0, 1, 0)); mesh("l0", v, f, m, parent=r); v, f = tube(k1, lambda u: .042 * (1 - u) ** .7 + .004, 10, flat=.6, up=(0, 1, 0)); mesh("l1", v, f, w if i % 2 else m, parent=r); C["legs"].append((r, s, i, r.rotation_euler.z))
        big = 1.25 if s > 0 else .85; cl = empty("arm", (s * .34, .30, .14), b); v, f = tube(curve([(0, 0, 0), (s * .24, .14, .05), (s * .22, .36, .02)], 8), [.070, .078, .085], 14); mesh("a0", v, f, m, parent=cl); h = empty("hand", (s * .20, .38, .02), cl); h.scale = (big,) * 3; v, f = tube(curve([(0, -.02, 0), (-s * .02, .12, .01), (-s * .05, .26, .015), (-s * .09, .44, -.01)], 8), [.07, .135, .11, .012], 18, flat=.62); mesh("palm", v, f, w, parent=h); th = empty("thumb", (s * .045, .20, .04), h); v, f = tube(curve([(0, 0, 0), (s * .035, .12, .02), (-s * .04, .28, -.02)], 8), [.050, .046, .008], 12, flat=.7); mesh("finger", v, f, w, parent=th); C["claws"].append((cl, h, th, s))
    return C


def crab_walk(C, F, rate=3.2, ph=0.0, path=None, zfn=None, grab=None):
    """Sideways run. path(f) -> (x, y, yaw). grab(f) -> 0..1 how far the claws reach and close."""
    w = 2 * math.pi * rate / 30
    for f in np.asarray(F, float):
        t = w * f + ph
        if path: x, y, yaw = path(f); C["root"].location = (x, y, zfn(x, y) if zfn else 0); C["root"].rotation_euler.z = math.radians(yaw); C["root"].keyframe_insert("location", frame=f); C["root"].keyframe_insert("rotation_euler", frame=f)
        C["body"].location.z = .14 + .018 * math.sin(2 * t); C["body"].keyframe_insert("location", index=2, frame=f)
        for r, s, i, z0 in C["legs"]: a = t + math.pi * (i % 2) + (0 if s > 0 else math.pi * .5); r.rotation_euler = (0, math.radians(-16 * max(0, math.cos(a))) , z0 + math.radians(13 * math.sin(a)) * s); r.keyframe_insert("rotation_euler", frame=f)
        g_ = grab(f) if grab else .2 + .1 * math.sin(t * .4)
        for cl, h, th, s in C["claws"]: cl.rotation_euler = (math.radians(14 * (1 - g_) - 10 * g_), 0, math.radians(s * (-6 + 20 * g_) + 2 * math.sin(t))); h.rotation_euler.z = math.radians(s * 12 * (1 - g_)); th.rotation_euler.z = math.radians(-s * (34 * (1 - g_))); [q.keyframe_insert("rotation_euler", frame=f) for q in (cl, h, th)]


# ---------------------------------------------------------------- night heron (units: 1 = its leg length, about 25 cm)
def feather_mat(name, c0, c1, scale=(5, 5, 1.6)):
    m, g = mat(name, c0, .75, Sheen_Weight=.35, Sheen_Roughness=.4); p = g.obj(); q = vm(g, "ADD", g.n("Mapping", Vector=p, Scale=scale)[0], vm(g, "SCALE", vm(g, "SUBTRACT", g.n("TexNoise", Vector=p, Scale=9.0, Detail=5.0)["Color"], (.5, .5, .5)), scale=.55)); qz = g.n("SeparateXYZ", _0=q); row = g.m("FLOOR", g.m("MULTIPLY", qz[1], 2.6)); cx = g.m("SUBTRACT", g.m("FRACT", g.m("ADD", g.m("MULTIPLY", g.m("ADD", qz[0], g.m("MULTIPLY", qz[2], 1.1)), 2.2), g.m("MULTIPLY", row, .5))), .5); cy = g.m("FRACT", g.m("MULTIPLY", qz[1], 2.6)); v = g.m("MULTIPLY", g.m("SUBTRACT", g.m("ADD", cy, g.m("MULTIPLY", g.m("MULTIPLY", cx, cx), -1.6)), .0), .26); n = g.n("TexNoise", Vector=g.n("Mapping", Vector=p, Scale=(60, 60, 7))[0], Scale=1.0, Detail=5.0)[0]; f = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=v, From_Min=-.02, From_Max=.10)[0]; g.set(Base_Color=g.mix(g.m("ADD", .35, g.m("MULTIPLY", f, g.m("ADD", .2, n))), (*c1, 1), (*c0, 1)), Normal=g.bump(g.m("ADD", f, g.m("MULTIPLY", n, .6)), .45, .02)); return m


NECKS = dict(rest=[(0, .42, 1.50), (0, .62, 1.62), (0, .60, 1.84), (0, .72, 2.02)], aim=[(0, .44, 1.46), (0, .70, 1.50), (0, .88, 1.66), (0, 1.02, 1.62)], strike=[(0, .46, 1.34), (0, .78, 1.20), (0, 1.02, .84), (0, 1.14, .46)])
HEADP = dict(rest=12, aim=52, strike=82)
def heron(loc, yaw=0.0, size=1.0):
    """Yellow-crowned night heron: slate body, pale streaks, black face, orange eye, heavy dark bill. Poses are shape keys on the neck."""
    e = empty("heron", loc); e.rotation_euler.z = math.radians(yaw); e.scale = (size,) * 3; body = feather_mat("slate", (.085, .10, .135), (.17, .19, .23)); pale = feather_mat("palef", (.12, .14, .17), (.22, .24, .27), (7, 7, 3)); dark, _ = mat("bill", (.020, .020, .024), .32, Coat_Weight=.4); leg, gl = mat("hleg", (.42, .30, .085), .55); gl.set(Normal=gl.bump(gl.n("TexVoronoi", Vector=gl.n("Mapping", Vector=gl.obj(), Scale=(8, 8, 26))[0], Scale=1.6)["Distance"], .6, .02)); eye, _ = mat("heye", (.55, .11, .01), .05, Coat_Weight=1.0); blk, _ = mat("hpupil", (.004, .004, .004), .1); cap_, _ = mat("hface", (.018, .020, .026), .7, Sheen_Weight=.3); crown, _ = mat("hcrown", (.72, .64, .40), .8)
    v, f = tube(curve([(0, -.72, 1.14), (0, -.35, 1.24), (0, .05, 1.34), (0, .36, 1.46), (0, .50, 1.56)], 10), [.05, .22, .30, .25, .13], 36, flat=1.15); mesh("hb", v, f, body, parent=e)
    for s in (-1, 1):
        v, f = tube(curve([(s * .11, .36, 1.47), (s * .215, .02, 1.33), (s * .165, -.50, 1.16), (s * .05, -.90, 1.03)], 10), [.13, .225, .15, .02], 24, flat=.42, up=(0, 0, 1)); mesh("wing", v, f, body, parent=e)
        L = empty("hl", (s * .13, .02, 1.14), e); kn = (s * .01, -.06, -.54); v, f = tube(curve([(0, 0, 0), (0, .03, -.26), kn], 8), [.085, .05, .036], 14); mesh("th", v, f, leg, parent=L); v, f = tube([kn, (s * .012, -.03, -.84), (s * .015, .01, -1.12)], [.037, .028, .030], 14); mesh("sh", v, f, leg, parent=L)
        for a, q in ((-26, .34), (0, .40), (26, .34), (180, .20)): a = math.radians(a); P = curve([(s * .015, .01, -1.10), (s * .015 + math.sin(a) * q * .5, .01 + math.cos(a) * q * .5, -1.075), (s * .015 + math.sin(a) * q, .01 + math.cos(a) * q, -1.125)], 6); v, f = tube(P, [.028, .024, .008], 10); mesh("toe", v, f, leg, parent=L)
    F0 = None; o = None
    for nm, P in NECKS.items():
        v, f = tube(curve(P, 12), [.16, .12, .095, .105], 26)
        if o is None: o = mesh("neck", v, f, pale, parent=e); o.shape_key_add(name="b"); base_ = v
        else: o.shape_key_add(name=nm).data.foreach_set("co", v.astype(np.float32).ravel())
    h = empty("hhead", NECKS["rest"][-1], e); h.rotation_euler.x = -math.radians(HEADP["rest"]); hv, hf = tube(curve([(0, -.15, -.02), (0, -.06, .02), (0, .08, .03), (0, .20, .0)], 8), [.06, .128, .125, .062], 28); mesh("hh", hv, hf, cap_, parent=h); v, f = tube(curve([(0, -.16, .07), (0, -.02, .14), (0, .13, .09)], 8), [.03, .07, .02], 18, flat=.5); mesh("cr", v, f, crown, parent=h)
    for s, z, nm in ((1, .018, "up"), (-1, -.030, "lo")): v, f = tube(curve([(0, .14, z), (0, .36, z * 1.05 + .004 * s), (0, .60, -.012 + .002 * s)], 10), [.062, .044, .004], 18, flat=.60); j = empty("jaw" + nm, (0, 0, 0), h); mesh("bill", v, f, dark, parent=j)
    for s in (-1, 1): ev, ef = lathe([(0, -1)] + [(math.sin(t), -math.cos(t)) for t in np.linspace(.15, math.pi - .15, 12)] + [(0, 1)], 20); q = mesh("he", ev, ef, eye, parent=h); q.scale = (.020, .042, .042); q.location = (s * .112, .085, .045); q = mesh("hp", ev, ef, blk, parent=h); q.scale = (.012, .022, .022); q.location = (s * .124, .090, .045)
    for i in range(3): v, f = tube(curve([(0, -.10, .10), (0, -.34, .10 - .02 * i), (0, -.58, -.06 - .05 * i)], 8), [.008, .005, .001], 6); mesh("plume", v, f, crown, parent=h)
    return dict(root=e, neck=o, head=h)


def heron_pose(H, keys):
    """keys: [(frame, {pose: weight})], weights over rest/aim/strike adding to 1."""
    kb = H["neck"].data.shape_keys.key_blocks
    for f, W in keys:
        for n in ("aim", "strike"): kb[n].value = W.get(n, 0); kb[n].keyframe_insert("value", frame=f)
        L = sum(np.array(NECKS[n][-1]) * w for n, w in W.items()); H["head"].location = L; H["head"].rotation_euler.x = -math.radians(sum(HEADP[n] * w for n, w in W.items())); H["head"].keyframe_insert("location", frame=f); H["head"].keyframe_insert("rotation_euler", frame=f)


# ---------------------------------------------------------------- fish
def finmesh(P, Q, mt, par, n=14, wav=.02, seed=0):
    """A rayed fin between a base line P and an edge line Q."""
    P, Q = curve(P, n), curve(Q, n); m_ = 8; G = np.array([P + (Q - P) * t for t in np.linspace(0, 1, m_)]); G[..., 0] += wav * np.sin(np.linspace(0, 1, m_))[:, None] * np.sin(np.arange(G.shape[1]) * .9 + seed) * .3; h, w = G.shape[:2]; i = np.arange(h * w).reshape(h, w); q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); o = fastmesh("fin", G.reshape(-1, 3), q, mt, par); attrs(o, ray=np.tile(np.linspace(0, 1, w), h), out=np.repeat(np.linspace(0, 1, h), w)); return o


def fin_mat(c0, c1, name="fin", rays=34):
    m, g = mat(name, c0, .4); r, o_ = at(g, "ray")["Fac"], at(g, "out")["Fac"]; s = g.m("ADD", .5, g.m("MULTIPLY", g.m("SINE", g.m("MULTIPLY", r, rays * 6.28)), .5)); g.set(Base_Color=g.mix(s, (*c1, 1), (*c0, 1)), Alpha=g.m("SUBTRACT", .97, g.m("MULTIPLY", o_, g.m("SUBTRACT", .55, g.m("MULTIPLY", s, .45)))), Transmission_Weight=0.0, Subsurface_Weight=.3, Subsurface_Radius=(.03, .02, .01), Normal=g.bump(s, .5, .004)); return m


def bend_keys(o, amp, k=5.2, head=.35, L=1.0):
    """Two shape keys (sine, cosine) of a wave running down the body: drive them to swim."""
    me = o.data; n = len(me.vertices); P = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", P); P = P.reshape(-1, 3); W = P + np.array(o.location) if o.parent else P; y = W[:, 1]; A = amp * np.clip((head - y) / (head + .5), 0, 1) ** 1.5; o.shape_key_add(name="b")
    for nm, ph in (("s", 0), ("c", math.pi / 2)): q = P.copy(); q[:, 0] += A * np.sin(k * y + ph); k_ = o.shape_key_add(name=nm); k_.data.foreach_set("co", q.ravel()); k_.slider_min = -2


def fish_swim(parts, F, rate=1.4, ph=0.0, k=1.0):
    w = 2 * math.pi * rate / 30
    for o in parts:
        kb = o.data.shape_keys.key_blocks
        for f in np.asarray(F, float): A = k(f) if callable(k) else k; kb["s"].value = A * math.cos(w * f + ph); kb["c"].value = A * math.sin(w * f + ph); kb["s"].keyframe_insert("value", frame=f); kb["c"].keyframe_insert("value", frame=f)


def grouper(loc=(0, 0, 0), rot=(0, 0, 0), size=6.0):
    e = empty("grouper", loc); e.rotation_euler = [math.radians(q) for q in rot]; e.scale = (size,) * 3; m, g = mat("grouper", (.2, .12, .07), .52, Coat_Weight=.16, Coat_Roughness=.3, Subsurface_Weight=.08, Subsurface_Radius=(.03, .02, .01)); p = at(g, "rest")["Vector"]; n = g.n("TexNoise", Vector=g.n("Mapping", Vector=p, Scale=(1, 1, 1.5))[0], Scale=6.5, Detail=8.0, Roughness=.6, Distortion=.6)[0]; v = g.n("TexVoronoi", Vector=p, Scale=34.0, Randomness=.8)["Distance"]; z = g.n("SeparateXYZ", _0=p); sc_ = g.n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=g.n("Mapping", Vector=p, Scale=(.6, 1.0, 1.35))[0], Scale=135.0, Randomness=.55)[0]
    bars = g.m("SINE", g.m("ADD", g.m("MULTIPLY", z[1], 27.0), g.m("MULTIPLY", n, 5.0))); c = g.ramp(g.m("ADD", g.m("MULTIPLY", n, .75), g.m("MULTIPLY", bars, .13)), [(.24, (.022, .012, .009)), (.44, (.085, .042, .024)), (.60, (.20, .115, .062)), (.78, (.36, .25, .16))]); c = g.mix(g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=v, From_Min=.17, From_Max=.10)[0], c, (.17, .050, .025, 1)); belly = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=z[2], From_Min=-.04, From_Max=-.13)[0]; c = g.mix(g.m("MULTIPLY", belly, .6), c, (.34, .27, .20, 1)); g.set(Base_Color=c, Normal=g.bump(g.m("ADD", g.n("MapRange", Value=sc_, From_Max=.10)[0], g.m("MULTIPLY", n, .4)), .45, .006))
    v, f = npz("grouper"); b = fastmesh("gb", v, f, m, e); attrs(b, rest=v); fm = fin_mat((.16, .075, .04), (.42, .26, .15), "gfin"); parts = [b]
    parts.append(finmesh([(0, .20, .150), (0, .0, .150), (0, -.22, .095), (0, -.34, .050)], [(0, .17, .205), (0, .0, .225), (0, -.22, .195), (0, -.38, .150)], fm, e)); parts.append(finmesh([(0, -.18, -.115), (0, -.28, -.080), (0, -.34, -.050)], [(0, -.24, -.195), (0, -.33, -.175), (0, -.39, -.105)], fm, e)); parts.append(finmesh([(0, -.475, .052), (0, -.495, .0), (0, -.475, -.050)], [(0, -.625, .125), (0, -.675, .0), (0, -.625, -.125)], fm, e))
    for s in (-1, 1):
        pf = finmesh([(s * (.100 - .008 * q * q), .176 - .028 * q, .004 - .066 * q) for q in np.linspace(0, 1, 9)], [(s * (.10 + .125 * math.sin(.35 + q * 2.3) ** .8), .105 - .125 * math.sin(q * math.pi * .9 + .25), .045 - .185 * q) for q in np.linspace(0, 1, 9)], fm, e, wav=.0); parts.append(pf); ev, ef = lathe([(0, -1)] + [(math.sin(t), -math.cos(t)) for t in np.linspace(.1, math.pi - .1, 16)] + [(0, 1)], 28); em, eg = mat("geye", (.5, .3, .1), .05, Coat_Weight=1.0); q = eg.obj(); rr = vm(eg, "LENGTH", eg.n("CombineXYZ", X=0.0, Y=eg.n("SeparateXYZ", _0=q)[1], Z=eg.n("SeparateXYZ", _0=q)[2])[0]); eg.set(Base_Color=eg.ramp(rr, [(.0, (.003, .003, .004)), (.46, (.003, .003, .004)), (.52, (.30, .17, .05)), (.72, (.14, .065, .020)), (.90, (.030, .014, .006))])); q = mesh("ge", ev, ef, em, parent=e); q.scale = (.0120, .0220, .0210); q.location = (s * .0775, .378, .056); lt, _ = tube(np.stack([.0045 - .0018 * np.cos(np.linspace(0, 2 * np.pi, 60) * 2), .0222 * np.cos(np.linspace(0, 2 * np.pi, 60)), .0212 * np.sin(np.linspace(0, 2 * np.pi, 60))], -1), lambda u: .0044, 10, cap=False); lt = np.asarray(lt); o_ = fastmesh("glid", lt * [s, 1, 1] + [s * .0775, .378, .056], np.array(_), m, e); attrs(o_, rest=lt + [.08, .30, .10])
    # thick lips, laid along the mouth line of the sculpted head
    ya = lambda y: -.026 + .9 * (y - .5) * np.abs(y - .5) * 2.2 * (y < .5); S_ = v[(v[:, 1] > .335) & (np.abs(v[:, 2] - ya(v[:, 1])) < .010)]; an = np.arctan2(S_[:, 0], S_[:, 1] - .36); ph = np.linspace(-1.62, 1.62, 27); L_ = []
    for p0 in ph: k = np.abs(an - p0) < .09; K_ = S_[k]; L_.append(K_[np.argmax(np.hypot(K_[:, 0], K_[:, 1] - .36))] if len(K_) else L_[-1])
    L_ = np.array(L_); L_[:, 2] = ya(L_[:, 1]); L_ = np.stack([np.convolve(np.pad(L_[:, q], 2, "edge"), np.ones(5) / 5, "valid") for q in range(3)], -1)
    for dz, rr_ in ((.0080, .0066), (-.0105, .0090)): lv, lf = tube(curve(L_ + [0, 0, dz], 4), lambda u, rr_=rr_: rr_ * (.35 + .65 * math.sin(math.pi * min(1, max(0, u))) ** .5), 14); lv = np.asarray(lv); o = fastmesh("lip", lv, np.array(lf) if len({len(q) for q in lf}) == 1 else lf, m, e) if len({len(q) for q in lf}) == 1 else mesh("lip", lv, lf, m, parent=e); attrs(o, rest=lv * [1, 1, 1] + [0, -.02, .03]); parts.append(o)
    for o in parts: bend_keys(o, .11)
    return dict(root=e, parts=parts)


def jack_mesh():
    """A silver jack: slim oval body, forked tail, in one light mesh."""
    y = np.linspace(.5, -.40, 30); hh = np.interp(y, [-.40, -.30, -.05, .2, .40, .5], [.016, .030, .135, .155, .090, .008]); w = hh * np.interp(y, [-.4, .2, .5], [.5, .36, .5]); a = np.linspace(0, 2 * np.pi, 20, endpoint=False); V_ = np.stack([np.outer(w, np.cos(a)), np.repeat(y[:, None], 20, 1), np.outer(hh, np.sin(a))], -1).reshape(-1, 3); F_ = [(i * 20 + k, i * 20 + (k + 1) % 20, (i + 1) * 20 + (k + 1) % 20, (i + 1) * 20 + k) for i in range(29) for k in range(20)]; n = len(V_)
    T_ = []
    def fin(O):
        O = np.array(O, float); c = O.mean(0); o = n + len(T_); T_.append((c[0], c[1], c[2])) if O.shape[1] == 3 else T_.append((0, c[0], c[1])); [T_.append(tuple(q) if len(q) == 3 else (0, q[0], q[1])) for q in O]; k = len(O); F_.extend((o, o + 1 + q, o + 1 + (q + 1) % k) for q in range(k))
    def arc(p, q, b_, k=7): t = np.linspace(0, 1, k)[:, None]; p, q = np.array(p, float), np.array(q, float); return list(p * (1 - t) + q * t + np.array(b_) * 4 * t * (1 - t))
    fin(arc((-.38, .016), (-.66, .215), (.035, .035)) + arc((-.655, .205), (-.46, .0), (.035, -.035))[1:] + [(-.38, .0)]); fin(arc((-.38, -.016), (-.66, -.215), (.035, -.035)) + arc((-.655, -.205), (-.46, .0), (.035, .035))[1:] + [(-.38, .0)]); fin(arc((.10, .145), (-.06, .255), (.03, .03)) + arc((-.05, .24), (-.32, .028), (.03, -.05))[1:]); fin(arc((-.02, -.140), (-.13, -.240), (.03, -.02)) + arc((-.12, -.225), (-.32, -.028), (.03, .05))[1:]); [fin([(s_ * (.078 + .05 * math.sin(t * 3)), .20 - .26 * t - .03 * math.sin(t * math.pi) * d_, -.02 - .07 * t ** 1.5 + .022 * math.sin(t * math.pi) * d_) for t, d_ in [(t, 1) for t in np.linspace(0, 1, 7)] + [(t, -1) for t in np.linspace(.85, .1, 6)]]) for s_ in (-1, 1)]; T_ = np.array(T_)
    return np.concatenate([V_, T_]), F_


def jack_mat():
    m, g = mat("jack", (.55, .58, .60), .34, .30, Coat_Weight=.15); p = g.obj(); z = g.n("SeparateXYZ", _0=p); n = g.n("TexNoise", Vector=p, Scale=9.0, Detail=5.0)[0]; c = g.ramp(g.n("MapRange", Value=g.m("ADD", z[2], g.m("MULTIPLY", g.m("SUBTRACT", n, .5), .06)), From_Min=-.13, From_Max=.14)[0], [(.0, (.42, .45, .43)), (.50, (.22, .28, .30)), (.72, (.045, .085, .10)), (1, (.018, .040, .050))]); D = lambda cy, cz: vm(g, "DISTANCE", g.n("CombineXYZ", X=0.0, Y=z[1], Z=z[2])[0], (0, cy, cz)); ring = lambda q, a, b_: g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.m("ABSOLUTE", g.m("SUBTRACT", q, a)), From_Min=b_, From_Max=b_ * .3)[0]; e_ = D(.385, .028); c = g.mix(g.m("MULTIPLY", g.n("MapRange", Value=e_, From_Min=.036, From_Max=.030)[0], .8), c, (.34, .32, .20, 1)); ed = g.n("MapRange", Value=e_, From_Min=.024, From_Max=.020)[0]; gill = g.m("MULTIPLY", ring(D(.40, .0), .165, .009), g.m("LESS_THAN", z[1], .36)); mouth = g.m("MULTIPLY", ring(g.m("ADD", z[2], g.m("MULTIPLY", g.m("SUBTRACT", .5, z[1]), .45)), -.004, .007), g.m("GREATER_THAN", z[1], .452)); lat = g.m("MULTIPLY", ring(g.m("SUBTRACT", z[2], g.m("MULTIPLY", g.m("MAXIMUM", g.m("SUBTRACT", z[1], .0), 0.0), .16)), .006, .006), .22); dk = g.m("MAXIMUM", ed, g.m("MAXIMUM", g.m("MULTIPLY", gill, .35), g.m("MAXIMUM", mouth, lat))); g.set(Base_Color=g.mix(dk, c, (.006, .007, .008, 1)), Normal=g.bump(g.m("ADD", g.n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=g.n("Mapping", Vector=p, Scale=(1, .7, 1))[0], Scale=70.0)[0], g.m("MULTIPLY", gill, -1.5)), .10, .006)); return m


def shark(loc=(0, 0, 0), rot=(0, 0, 0), size=34.0, belly=(.34, .38, .38)):
    e = empty("shark", loc); e.rotation_euler = [math.radians(q) for q in rot]; e.scale = (size,) * 3; m, g = mat("shark", (.16, .18, .19), .42, Coat_Weight=.15); p = at(g, "rest")["Vector"]; z = g.n("SeparateXYZ", _0=p); n = g.n("TexNoise", Vector=p, Scale=14.0, Detail=9.0, Roughness=.62)[0]; bars = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.m("ADD", g.m("SINE", g.m("ADD", g.m("MULTIPLY", z[1], 95.0), g.m("MULTIPLY", n, 9.0))), g.m("MULTIPLY", z[2], 9.0)), From_Min=.45, From_Max=1.1)[0]; c = g.mix(g.m("MULTIPLY", bars, .55), g.mix(n, (.045, .058, .066, 1), (.11, .13, .14, 1)), (.030, .038, .044, 1)); w_ = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.m("ADD", z[2], g.m("MULTIPLY", n, .02)), From_Min=.004, From_Max=-.016)[0]; w_ = g.m("MULTIPLY", w_, g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.n("SeparateXYZ", _0=g.n("NewGeometry")["Normal"])[2], From_Min=.25, From_Max=-.35)[0]); gl = g.m("LESS_THAN", g.m("ABSOLUTE", g.m("SUBTRACT", g.m("FRACT", g.m("MULTIPLY", g.m("SUBTRACT", z[1], .20), 48.0)), .5)), .07); gl = g.m("MULTIPLY", gl, g.m("MULTIPLY", g.m("GREATER_THAN", z[1], .215), g.m("LESS_THAN", z[1], .318))); gl = g.m("MULTIPLY", gl, g.m("LESS_THAN", g.m("ABSOLUTE", g.m("ADD", z[2], -.002)), .030)); g.set(Base_Color=g.mix(gl, g.mix(w_, c, (*belly, 1)), (.02, .02, .025, 1)), Normal=g.bump(g.n("TexNoise", Vector=p, Scale=160.0, Detail=3.0)[0], .2, .002))
    v, f = npz("shark"); b = fastmesh("sb", v, f, m, e); attrs(b, rest=v); ek, _ = mat("seye", (.006, .006, .006), .08, Coat_Weight=1.0); parts = [b]; ev, ef = lathe([(0, -1)] + [(math.sin(t), -math.cos(t)) for t in np.linspace(.15, math.pi - .15, 12)] + [(0, 1)], 20)
    for s in (-1, 1): q = mesh("se", ev, ef, ek, parent=e); q.scale = (.004, .0085, .0085); q.location = (s * .0405, .435, .011)
    bend_keys(b, .085, 5.6, .30); return dict(root=e, parts=parts)


# ---------------------------------------------------------------- floating weed
def weed_mat():
    m, g = mat("sargassum", (.36, .22, .03), .45, Coat_Weight=.2); p = g.obj(); n = g.n("TexNoise", Vector=p, Scale=2.2, Detail=6.0)[0]; c = g.ramp(n, [(.3, (.16, .085, .010)), (.5, (.38, .22, .025)), (.7, (.62, .42, .075))]); g.set(Base_Color=c, Normal=g.bump(g.n("TexNoise", Vector=p, Scale=24.0, Detail=4.0)[0], .4, .01)); tr = g.n("BsdfTranslucent", Color=g.mix(.4, c, (.85, .58, .06, 1)))[0]; mx = g.n("MixShader", _0=.45, _1=g.p.outputs[0], _2=tr)[0]; o = next(n_ for n_ in g.t.nodes if n_.type == "OUTPUT_MATERIAL"); g.t.links.new(mx, o.inputs[0]); return m


def sprig(seed=0, L=1.6):
    """One branch of sargassum: wavy stem, toothed leaves, round gas bladders."""
    r = np.random.default_rng(seed); P = curve([(0, 0, 0)] + [(r.normal(0, .22) * i, r.normal(0, .22) * i, L * i / 4) for i in range(1, 5)], 8); parts = [(*tube(P, lambda u: .018 * (1 - .6 * u), 6), 0)]; n = 26; bl = lathe([(0, -1), (.5, -.86), (.86, -.5), (1, 0), (.86, .5), (.5, .86), (0, 1)], 10)
    for i in range(n):
        k = int((i + .5) / n * (len(P) - 1)); a = i * 2.4 + r.normal(0, .3); d = np.array([math.cos(a), math.sin(a), .55 + r.normal(0, .2)]); d /= np.linalg.norm(d); ln = r.uniform(.26, .46); w = r.uniform(.045, .075); sd = np.cross(d, [0, 0, 1.0]); sd /= np.linalg.norm(sd); up = np.cross(sd, d); u = np.linspace(0, 1, 9); wd = w * np.sin(np.pi * np.clip(u * .92 + .06, 0, 1)) ** .8 * (1 + .22 * (np.arange(9) % 2)); mid = P[k] + np.outer(u * ln, d) + np.outer(.10 * np.sin(u * 5 + i) * ln, up) - np.outer(u ** 2 * .07, [0, 0, 1]); V_ = np.concatenate([mid + np.outer(wd, sd), mid - np.outer(wd, sd)]); parts.append((V_, [(j, j + 1, j + 10, j + 9) for j in range(8)], 0))
        if i % 2 == 0: q = P[k] + d[::-1] * .10 + r.normal(0, .03, 3); parts.append((bl[0] * r.uniform(.030, .048) + q, bl[1], 0))
    return merge(parts)


def egg_mat():
    m, g = mat("egg", (.86, .82, .74), .42, Subsurface_Weight=.5, Subsurface_Radius=(.14, .09, .06), Subsurface_Scale=.6, Coat_Weight=.45, Coat_Roughness=.15); p = g.obj(); g.set(Normal=g.bump(g.n("TexNoise", Vector=p, Scale=3.0, Detail=5.0)[0], .35, .03)); return m
