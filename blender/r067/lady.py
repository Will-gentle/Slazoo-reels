"""A seven-spot ladybird (Coccinella septempunctata), about 6.5 mm: lacquered wing cases that hinge open, folded see-through hind wings with veins, legs that kick.
Millimetres under a root scaled 0.1 (x forward, z up)."""
from kit import *
import ant as AN

SPOTS = ((1.62, .0, .62), (.62, 1.05, .50), (-.55, 1.62, .52), (-1.35, .78, .50))      # x, sideways distance, radius (first one is shared across the seam)


def lacquer(name, side):
    m, g = mat(name, (.50, .012, .004), .22, 0.0, Coat_Weight=1.0, Coat_Roughness=.03, Coat_IOR=1.58, Subsurface_Weight=.25, Subsurface_Radius=(1, .15, .05), Subsurface_Scale=.03); ob = g.obj(); s = g.n("SeparateXYZ", _0=ob); w = g.m("MULTIPLY", g.m("SUBTRACT", g.n("TexNoise", Vector=ob, Scale=2.6, Detail=3.0)[0], .5), .16); blk = 0.0
    ya = g.m("ABSOLUTE", s[1])
    for x, y, r in SPOTS:
        d = g.m("SQRT", g.m("ADD", g.m("POWER", g.m("SUBTRACT", s[0], x), 2.0), g.m("POWER", g.m("SUBTRACT", ya, y), 2.0))); k = g.m("SUBTRACT", 1.0, g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.m("ADD", d, w), From_Min=r - .05, From_Max=r + .05)[0]); blk = g.m("MAXIMUM", blk, k)
    pale = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.m("SQRT", g.m("ADD", g.m("POWER", g.m("SUBTRACT", s[0], 2.05), 2.0), g.m("POWER", g.m("SUBTRACT", ya, .78), 2.0))), From_Min=.55, From_Max=.28)[0]; blot = g.n("TexNoise", Vector=ob, Scale=.9, Detail=5.0)[0]
    pits = g.n("TexVoronoi", Vector=ob, Scale=9.5, Randomness=1.0)[0]; pit = g.m("SUBTRACT", 1.0, g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=pits, From_Min=.0, From_Max=.30)[0])
    red = g.mix(blot, (.62, .022, .004), (.40, .006, .003)); red = g.mix(g.m("MULTIPLY", pale, .85), red, (.85, .55, .30)); red = g.mix(g.m("MULTIPLY", pit, .35), red, (.16, .004, .002)); g.set(Base_Color=g.mix(blk, red, (.006, .005, .006)), Normal=g.bump(g.m("SUBTRACT", 1.0, pit), .25, .0012), Coat_Normal=g.bump(g.m("SUBTRACT", 1.0, pit), .10, .0010)); return m


def elytron(s):
    """One wing case as a thick shell; s = +1 left, -1 right. Origin stays in body space, the hinge does the opening."""
    nu, nv = 90, 60; U = np.linspace(.03, 1, nu); W = np.linspace(0, 1, nv); V_ = []
    for u in U:
        th = math.pi * u; cx = -.45 + 2.95 * math.cos(th) * (1.0 if math.cos(th) < 0 else .94); r = abs(math.sin(th)) ** (.62 if math.cos(th) > 0 else .86)
        for w in W: a = w * math.radians(104); fl = .16 * max(0, (w - .88) / .12) ** 1.5 * r; V_.append((cx, s * (.012 + 2.42 * r * math.sin(a) + fl), .05 + 2.05 * r * max(math.cos(a), -.10) - .12 * fl))
    F = [(i * nv + j, i * nv + j + 1, (i + 1) * nv + j + 1, (i + 1) * nv + j) for i in range(nu - 1) for j in range(nv - 1)]; F = F if s > 0 else [q[::-1] for q in F]; return np.array(V_), F


def wing(s):
    """Hind wing lying flat to the side (+y for s=1), hinge at the origin: membrane plus raised veins."""
    out = [(.0, .0), (.35, .5), (.62, 1.8), (.70, 3.4), (.55, 5.0), (.20, 6.3), (-.35, 6.9), (-1.0, 6.6), (-1.55, 5.6), (-1.95, 4.2), (-2.1, 2.8), (-1.9, 1.6), (-1.3, .7), (-.5, .15)]; E = curve([(*p, 0) for p in out] + [(0, 0, 0)], 10)[:, :2]; c = np.array((-.55, 3.0)); V_, F = [], []; n = len(E) - 1; K = 16
    wr = lambda x, y: .05 * math.sin(2.1 * y + 1.5 * x) + .035 * math.sin(4.7 * x + .8 * y) - .010 * (y - 3) ** 2 + .10 * math.sin(.9 * y)
    for k in range(K):
        for i in range(n): p = c + (E[i] - c) * ((k + .02) / (K - .98)); V_.append((p[0], s * p[1], wr(*p)))
    F = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(K - 1) for i in range(n)]; P = []
    for q, r in (([(0, 0), (.33, .5), (.60, 1.8), (.68, 3.4), (.54, 4.9)], .060), ([(0, 0), (.20, .7), (.38, 2.0), (.42, 3.4), (.30, 4.6)], .040), ([(-.05, .1), (-.10, 1.2), (-.12, 2.6), (-.35, 4.4), (-.75, 5.9)], .034), ([(-.1, .15), (-.55, 1.2), (-.95, 2.5), (-1.45, 3.9)], .028), ([(-.15, .15), (-1.0, .95), (-1.55, 1.9)], .022), ([(.54, 4.9), (.10, 5.3), (-.35, 4.4)], .026), ([(.40, 2.9), (.1, 2.85), (-.13, 2.6)], .020), ([(.20, 6.2), (-.1, 5.6), (-.30, 4.7)], .018)): c3 = curve([(a, s * b, wr(a, b)) for a, b in q], 8); v, f = tube(c3, lambda u: r * (1 - .65 * u), 8); P.append((v, f, 1))
    rim = np.array([(p[0], s * p[1], wr(*p)) for p in E]); v, f = tube(rim, .014, 6, False); P.append((v, f, 1)); return merge([(np.array(V_), F, 0)] + P)


def build(parent=None, hair=True):
    rng = np.random.default_rng(4); R = empty("lady", parent=parent); R.scale = (.1,) * 3; out = dict(root=R, legs=[], ely=[], wing=[], ant=[])
    blk = AN.chitin("lady_black", (.008, .007, .008), (.018, .013, .012), .16); leg = AN.chitin("lady_leg", (.010, .008, .008), (.05, .022, .010), .20); inn, g = mat("lady_inner", (.20, .035, .012), .35, 0.0, Subsurface_Weight=.4, Subsurface_Scale=.02)
    hd = AN.chitin("lady_headm", (.008, .007, .008), (.018, .013, .012), .16); g = NT(hd); s = g.n("SeparateXYZ", _0=g.obj()); d = g.m("SQRT", g.m("ADD", g.m("POWER", g.m("MULTIPLY", g.m("SUBTRACT", s[0], .44), .75), 2.0), g.m("POWER", g.m("SUBTRACT", g.m("ABSOLUTE", s[1]), .27), 2.0))); k = g.m("MULTIPLY", g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=d, From_Min=.115, From_Max=.075)[0], g.m("GREATER_THAN", s[2], .10)); pr = next(n for n in g.t.nodes if n.type == "BSDF_PRINCIPLED"); old = pr.inputs["Base Color"].links[0].from_socket; g.t.links.new(g.mix(k, old, (.80, .72, .52)), pr.inputs["Base Color"])      # the two pale marks are pigment
    hm, g = mat("lady_hair", (.75, .66, .52), .35, 0.0, Transmission_Weight=.3)
    v, f = np.load(os.path.join(AS, "ant067", "ladybody.npz")).values(); b = mesh("ladybody", v, f, blk, parent=R)
    if hair: a = AN.hairs(v, f, 2600, (.05, .13), .0045, .6, rng, keep=lambda p: p[:, 2] < .35); mesh("ladyhair", *a, hm, parent=b)
    pm, g = mat("pronotum", (.008, .007, .008), .18, 0.0, Coat_Weight=1.0, Coat_Roughness=.05); s = g.n("SeparateXYZ", _0=g.obj()); ya = g.m("ABSOLUTE", s[1]); d = g.m("ADD", g.m("SQRT", g.m("ADD", g.m("POWER", g.m("MULTIPLY", g.m("SUBTRACT", s[0], 3.12), .8), 2.0), g.m("POWER", g.m("SUBTRACT", ya, 1.12), 2.0))), g.m("MULTIPLY", g.n("TexNoise", Vector=g.obj(), Scale=2.5)[0], .1)); g.set(Base_Color=g.mix(g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=d, From_Min=.50, From_Max=.42)[0], (.008, .007, .008), (.88, .80, .62)), Normal=g.bump(g.n("TexVoronoi", Vector=g.obj(), Scale=13.0)[0], .12, .001))
    v, f = np.load(os.path.join(AS, "ant067", "ladypro.npz")).values(); mesh("pronotum", v, f, pm, parent=R); v, f = np.load(os.path.join(AS, "ant067", "ladyhead.npz")).values(); H = empty("lhead", (3.05, 0, .10), R); mesh("lhead", v, f, hd, parent=H); out["head"] = H; em, g = mat("leye", (.010, .009, .010), .10, 0.0, Coat_Weight=1.0); wm, g = mat("lwhite", (.85, .80, .66), .3, 0.0, Coat_Weight=.6)
    for s in (1, -1):
        e = lathe([(max(1e-4, math.sin(t)), math.cos(t)) for t in np.linspace(0, math.pi, 20)], 28); mesh("eye", e[0] * (.17, .13, .17) + (.36, s * .50, .12), e[1], em, parent=H)
        A = empty("lant", (.55, s * .38, .0), H); v, f = tube(curve([(0, 0, 0), (.25, s * .16, .02), (.50, s * .28, .0), (.72, s * .34, -.05), (.86, s * .36, -.08)], 8), [.035, .028, .026, .05, .075, .03], 12); mesh("lantm", v, f, leg, parent=A); out["ant"].append((A, s))
        v, f = elytron(s); E = empty("ehinge", (2.02, s * .42, 1.00), R); o = mesh("elytron", v - np.array(E.location), f, [lacquer("lacquer" + "LR"[s < 0], s), inn], parent=E); so = o.modifiers.new("so", "SOLIDIFY"); so.thickness = .10; so.offset = -1; so.material_offset = 1; so.material_offset_rim = 0; bv = o.modifiers.new("b", "BEVEL"); bv.width = .025; bv.segments = 2; bv.limit_method = "ANGLE"; bv.angle_limit = math.radians(50)
        m0 = o.data.materials[0]; tc = [n for n in m0.node_tree.nodes if n.type == "TEX_COORD"]; ref = empty("bodyspace" + str(s), (0, 0, 0), E); ref.location = -E.location                                  # spots stay painted on while the case swings
        for n in tc: n.object = ref
        out["ely"].append((E, s)); W = empty("whinge", (1.15, s * .85, .62), R); v, f, i = wing(s); mm, g = mat("membrane", (.9, .8, .6), .12); g.t.nodes.clear(); O = g.t.nodes.new("ShaderNodeOutputMaterial"); nr = g.n("TexNoise", Vector=g.obj(), Scale=2.2, Detail=4.0)[0]; bn = g.bump(nr, .5, .03); gl = g.n("BsdfPrincipled", Base_Color=(.35, .24, .12), Roughness=.13, Specular_IOR_Level=1.0, Thin_Film_Thickness=g.m("ADD", 260.0, g.m("MULTIPLY", nr, 420.0)), Thin_Film_IOR=1.56, Normal=bn, Coat_Weight=.5)[0]; tr = g.n("BsdfTransparent", Color=(.93, .86, .74))[0]; fr = g.n("LayerWeight", Blend=.35, Normal=bn)["Facing"]; g.t.links.new(g.n("MixShader", _0=g.m("ADD", .36, g.m("MULTIPLY", g.m("POWER", fr, 2.0), .60)), _1=tr, _2=gl)[0], O.inputs[0])
        vm, g = mat("vein", (.10, .035, .012), .28, 0.0, Coat_Weight=.5); mesh("wing", v, f, [mm, vm], parent=W, idx=i); out["wing"].append((W, s))
    for s in (1, -1):
        for (x, y, z, k) in ((1.75, .55, -.55, .80), (.65, .75, -.62, .92), (-.50, .72, -.60, 1.0)):
            par, ch, pos = R, [], (x, s * y, z)
            for q, ((V_, F_, _), L, nh) in enumerate(AN.leg_parts(rng, k)):
                sc_ = (1.0, 1.25, 1.25); J = empty("j", pos, par); o = mesh("lleg", V_ * sc_, F_, leg, parent=J); ch.append(J)
                if hair: a = AN.hairs(V_ * sc_, F_, nh, (.04, .10), .0042, .5, rng); mesh("lleg_hair", *a, hm, parent=o)
                par, pos = J, (L, 0, 0)
            out["legs"].append((ch, s, k, x))
    return out


def pose(a, f, t, open_=0.0, beat=0.0, run=1.0, seed=0.0, tuck=0.0):
    """open_ 0..1 lifts the cases and unfolds the wings; beat is the wing stroke angle in degrees (signed)."""
    for i, (ch, s, k, x) in enumerate(a["legs"]):
        j = i % 3; p = 2 * math.pi * 1.7 * t + math.pi * ((j + (s > 0)) % 2) + .6 * math.sin(i * 3.3) + seed; sw = math.sin(p); up = max(0, math.cos(p)); base = (48, 88, 130)[j]; amp = 18 * run
        ch[0].rotation_euler = (0, math.radians(14 + 10 * tuck), s * math.radians(base + .4 * amp * sw)); ch[1].rotation_euler = (0, math.radians(-26 - 14 * up * run), s * math.radians(.6 * amp * sw)); ch[2].rotation_euler = (0, math.radians(74 + 30 * up * run + 40 * tuck), 0); ch[3].rotation_euler = (0, math.radians(-22 + 26 * up * run), 0)
        for c in ch: c.keyframe_insert("rotation_euler", frame=f)
    e = open_; q = e * e * (3 - 2 * e)
    for E, s in a["ely"]: E.rotation_mode = "XYZ"; E.rotation_euler = (s * math.radians(-40 * q), math.radians(40 * q), s * math.radians(-72 * q)); E.keyframe_insert("rotation_euler", frame=f)
    u = max(0, min(1, (e - .55) / .45)); u = u * u * (3 - 2 * u)
    for W, s in a["wing"]: W.rotation_mode = "XYZ"; W.rotation_euler = (s * math.radians((.56 * beat - 20) * u), math.radians(38 * u + .10 * beat * u), s * math.radians(78 * (1 - u) + 4 * u)); W.scale = (.42 + .58 * u, .36 + .64 * u, 1); W.keyframe_insert("rotation_euler", frame=f); W.keyframe_insert("scale", frame=f)
    for A, s in a["ant"]: A.rotation_euler = (0, math.radians(8 * math.sin(7 * t + s)), s * math.radians(10 * math.sin(5.3 * t + s))); A.keyframe_insert("rotation_euler", frame=f)
    H = a["head"]; H.rotation_euler = (0, math.radians(8 + 6 * math.sin(2.7 * t + seed)), math.radians(6 * math.sin(2.1 * t + seed))); H.keyframe_insert("rotation_euler", frame=f)
