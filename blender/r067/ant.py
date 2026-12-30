"""A wood ant (Formica rufa type), sculpted from its anatomy: smooth-joined body, 11-piece antennae, faceted eyes, toothed jaws, jointed legs with claws, about 9,000 hairs.
Built in millimetres (x forward, z up, about 6 mm long) under a root scaled by 0.1 to scene units (cm)."""
from kit import *


HEAD = (1.72, 0, .20)                                       # neck joint; the head is modelled level and tipped down by its own object


def sculpted(name):
    d = np.load(os.path.join(AS, "ant067", name + ".npz")); return d["v"].astype(float), d["f"]


def chitin(name, base, deep, rough=.20, gloss=1.0, spec=.55):
    """Insect cuticle: dark lacquer over amber, a fine leathery net, glows red-brown when lit from behind."""
    m, g = mat(name, base, rough, 0.0, Coat_Weight=gloss * .8, Coat_Roughness=.07, Coat_IOR=1.56, Specular_IOR_Level=spec, Subsurface_Weight=.35, Subsurface_Radius=(1.0, .28, .08), Subsurface_Scale=.022); ob = g.obj()
    net = g.n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=g.n("Mapping", Vector=ob, Scale=(1.0, 2.2, 1.6))[0], Scale=17.0, Randomness=.8)[0]; fine = g.n("TexNoise", Vector=ob, Scale=70.0, Detail=4.0)[0]; blot = g.n("TexNoise", Vector=ob, Scale=1.7, Detail=5.0, Roughness=.6)[0]
    g.set(Base_Color=g.mix(g.m("MULTIPLY", g.m("SUBTRACT", blot, .32), 2.2, clamp=True), base, deep), Normal=g.bump(g.m("ADD", g.m("MULTIPLY", g.m("MINIMUM", g.m("MULTIPLY", net, 9.0), 1.0), .8), g.m("MULTIPLY", fine, .35)), .22, .0012), Roughness=g.m("ADD", rough - .05, g.m("MULTIPLY", fine, .16))); return m


def hairs(v, f, n, L, r, lean, rng, keep=None, stiff=.35):
    """Tapered, slightly bent hairs rooted on a mesh, combed towards -x."""
    v = np.asarray(v); f = np.array([q[:3] for q in f], np.int64); a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; N = np.cross(b - a, c - a); A = np.linalg.norm(N, axis=1); N /= A[:, None].clip(1e-12); i = rng.choice(len(f), n, p=A / A.sum()); w = rng.dirichlet((1, 1, 1), n); P = (a[i] * w[:, :1] + b[i] * w[:, 1:2] + c[i] * w[:, 2:]); N = N[i]
    if keep is not None: k = keep(P); P, N = P[k], N[k]
    n = len(P); comb = np.array((-1.0, 0, -.12)); T = comb - (N @ comb)[:, None] * N; D = N * (1 - lean) + T * lean + rng.normal(0, .16, (n, 3)); D /= np.linalg.norm(D, axis=1)[:, None]; bend = T * stiff; ln = rng.uniform(L[0], L[1], n)[:, None]; S = np.cross(D, rng.normal(size=(n, 3))); S /= np.linalg.norm(S, axis=1)[:, None]; U = np.cross(D, S); rows = []
    for t, w_ in ((0, 1), (.4, .75), (.75, .42)): c_ = P + D * ln * t + bend * ln * t * t; rows += [c_ + r * w_ * (S * math.cos(q) + U * math.sin(q)) for q in (0, 2.094, 4.189)]
    tip = P + D * ln + bend * ln; V_ = np.stack(rows + [tip], 1).reshape(-1, 3); B = np.array([(3 * j + k, 3 * j + (k + 1) % 3, 3 * j + 3 + (k + 1) % 3, 3 * j + 3 + k) for j in (0, 1) for k in range(3)]); Tt = np.array([(6 + k, 6 + (k + 1) % 3, 9) for k in range(3)]); o = (np.arange(n) * 10)[:, None, None]; return V_, [tuple(q) for q in (B[None] + o).reshape(-1, 4)] + [tuple(q) for q in (Tt[None] + o).reshape(-1, 3)]


def leg_parts(rng, k):
    """(coxa, femur, tibia, tarsus) meshes, each from its own joint along +X. k scales the length (hind legs are longest)."""
    out = []; v, f = tube([(0, 0, 0), (.16, 0, 0), (.34, 0, 0), (.44, 0, 0)], [.12, .145, .115, .075], 24); w, h = tube([(.42, 0, 0), (.50, 0, 0), (.58, 0, 0)], [.06, .078, .058], 20); out.append((merge([(v, f, 0), (w, h, 0)]), .56, 60))
    L = 1.30 * k; v, f = tube([(L * t, 0, .05 * math.sin(math.pi * t)) for t in np.linspace(0, 1, 22)], lambda u: .058 + .060 * math.sin(math.pi * min(1, u * 1.35)) ** 1.2 * (1 - .35 * u), 24); w, h = lathe([(0, -.07), (.055, -.055), (.074, 0), (.055, .055), (0, .07)], 20); w = w[:, [2, 1, 0]] + (L, 0, 0); out.append((merge([(v, f, 0), (w, h, 0)]), L, 150))
    L = 1.22 * k; v, f = tube([(L * t, 0, .03 * math.sin(math.pi * t)) for t in np.linspace(0, 1, 20)], lambda u: .040 + .034 * math.sin(math.pi * (.12 + .75 * u)) ** 1.1, 20); P = [(v, f, 0)]
    for s in (-1, 1): w, h = tube([(L - .02, s * .03, -.03), (L + .10, s * .055, -.10), (L + .20, s * .05, -.15)], [.014, .010, .002], 8); P.append((w, h, 0))
    out.append((merge(P), L, 230)); P = []; x = 0
    for i, l in enumerate((.62 * k, .20, .15, .12, .22)): v, f = tube([(x + .012, 0, 0), (x + .04, 0, 0), (x + l * .7, 0, 0), (x + l * .96, 0, -.004), (x + l, 0, 0)], [.018, .026, .030, .037, .022], 14); P.append((v, f, 0)); x += l
    for s in (-1, 1): w, h = tube([(x - .02, s * .012, 0), (x + .05, s * .05, .012), (x + .11, s * .075, -.03), (x + .125, s * .075, -.085)], [.016, .015, .009, .001], 8); P.append((w, h, 0))
    w, h = tube([(x - .01, 0, -.01), (x + .05, 0, -.02), (x + .075, 0, -.02)], [.018, .032, .004], 12, flat=.5); P.append((w, h, 0)); out.append((merge(P), x, 170)); return out


def build(hair=True, parent=None):
    """Returns dict(root, head, gaster, legs=[[coxa, femur, tibia, tarsus] x 6], ant=[scape, funiculus x 2], jaws)."""
    rng = np.random.default_rng(12); R = empty("ant", parent=parent); R.scale = (.1,) * 3; red = chitin("cut_red", (.105, .020, .006), (.22, .052, .013), .20); blk = chitin("cut_black", (.010, .006, .005), (.030, .012, .007), .15); leg = chitin("cut_leg", (.060, .014, .006), (.15, .040, .012), .20)
    hm, g = mat("hair", (.80, .52, .22), .30, 0.0, Specular_IOR_Level=.8, Transmission_Weight=.35); g.set(Emission_Color=(.8, .5, .2), Emission_Strength=0.0); out = dict(root=R, legs=[], ant=[], jaws=[])
    def put(name, m, par, off=(0, 0, 0), n=(0, 0), L=(.12, .26)):
        v, f = sculpted(name); o = mesh(name, v - np.array(off), f, m, parent=par); s = o.modifiers.new("s", "SMOOTH"); s.factor = .5; s.iterations = 3
        if hair and n[0]: a = hairs(v, f, n[0], L, .0062, .25, rng); b = hairs(v, f, n[1], (.05, .10), .0030, .72, rng); V_, F_, _ = merge([(*a, 0), (*b, 0)]); mesh(name + "_hair", V_ - np.array(off), F_, hm, parent=o)
        return o
    out["thorax"] = put("thorax", red, R, n=(170, 1300)); put("petiole", red, R, n=(26, 60)); G = empty("gast", (-1.34, 0, .02), R); out["gaster"] = G; put("gaster", blk, G, (-1.34, 0, .02), n=(300, 3600), L=(.13, .24))
    H = empty("head", HEAD, R); H.rotation_euler = (0, math.radians(26), 0); out["head"] = H; put("head", red, H, n=(150, 1300), L=(.08, .20)); em, g = mat("eye", (.006, .005, .006), .20, 0.0, Coat_Weight=.30, Coat_Roughness=.08, Specular_IOR_Level=.30)
    P = []; e0 = np.array((.60, .555, .165)); er = np.array((.185, .085, .150)); N = 420; i = np.arange(N) + .5; ph = np.arccos(1 - 2 * i / N); th = math.pi * (1 + 5 ** .5) * i; D = np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], 1); v, f = lathe([(0, 1.0), (.5, .87), (.87, .5), (1.0, 0)], 8)      # every facet is its own tiny lens
    for d in D[D[:, 1] > -.15]: nn = d / er; nn /= np.linalg.norm(nn); q = np.array(V(nn).to_track_quat("Z", "Y").to_matrix()); P.append((v * np.array((.0175, .0175, .012)) @ q.T + d * er, f, 0))
    v, f, _ = merge(P + [(lambda a: (a[0][:, [0, 2, 1]] * er / 1.0, [q[::-1] for q in a[1]], 0))(lathe([(max(1e-4, math.sin(t)), math.cos(t)) for t in np.linspace(0, math.pi, 24)], 40))]); 
    for s in (1, -1): mesh("eye", (v + e0) * (1, s, 1), f if s > 0 else [q[::-1] for q in f], em, parent=H)
    for s in (1, -1):                                         # jaws: broad curved blades with teeth
        J = empty("jaw", (1.24, s * .26, -.13), H); v, f = tube([(0, 0, 0), (.16, -s * .00, -.03), (.33, -s * .07, -.07), (.46, -s * .20, -.10), (.50, -s * .31, -.11)], [.12, .135, .13, .085, .012], 22, flat=.52, up=(0, 1, 0)); P = [(v, f, 0)]
        for k, t in enumerate(np.linspace(.0, 1, 6)): b = np.array((.24 + .22 * t, -s * (.165 + .10 * t), -.075 - .03 * t)); w, q = tube([b, b + (.012, -s * .045, -.008), b + (.03, -s * (.075 + .02 * (k == 5)), -.012)], [.026, .018, .002], 8); P.append((w, q, 0))
        v, f, _ = merge(P); o = mesh("jawm", v, f, leg, parent=J); out["jaws"].append((J, s))
        if hair: a = hairs(v, f, 60, (.06, .13), .0040, .3, rng); mesh("jaw_hair", *a, hm, parent=o)
        A = empty("scape", (1.00, s * .215, .30), H); v, f = tube([(0, 0, 0), (.04, 0, .0), (.10, 0, .01), (.6, 0, .05), (1.12, 0, .03), (1.20, 0, .02)], [.034, .026, .034, .038, .052, .028], 18); o = mesh("scapem", v, f, leg, parent=A); B = empty("funic", (1.19, 0, .02), A); P = []; x = 0
        for k in range(11): l = (.17, .13, .135, .135, .13, .13, .13, .13, .135, .14, .22)[k]; r = .030 + .0016 * k; bend = np.array((0, 0, 0)); v, f = tube([(x + .004, 0, 0), (x + .02, 0, 0), (x + l * .75, 0, 0), (x + l * .95, 0, 0), (x + l, 0, 0)] if k < 10 else [(x, 0, 0), (x + .02, 0, 0), (x + .12, 0, 0), (x + .19, 0, 0), (x + .225, 0, 0)], [r * .55, r * .85, r * 1.12, r, r * .6] if k < 10 else [r * .55, r, r * 1.05, r * .7, .004], 14); c = lambda p: p + np.c_[np.zeros(len(p)), np.zeros(len(p)), -.055 * p[:, 0] ** 2]; P.append((c(v), f, 0)); x += l
        v, f, _ = merge(P); q = mesh("funicm", v, f, leg, parent=B); out["ant"].append((A, B, s))
        if hair: tri = [t for t in f if len(t) >= 3]; a = hairs(v, tri, 900, (.022, .045), .0022, .35, rng); mesh("fun_hair", *a, hm, parent=q)
    for s in (1, -1):
        for (x, y, z, k) in ((1.04, .30, -.24, .90), (.36, .29, -.30, 1.0), (-.28, .27, -.24, 1.22)):
            par, ch = R, []; pos = (x, s * y, z)
            for (V_, F_, _), L, nh in leg_parts(rng, k):
                J = empty("j", pos, par); J.rotation_mode = "XYZ"; o = mesh("leg", V_, F_, leg, parent=J); ch.append(J)
                if hair: a = hairs(V_, F_, nh, (.05, .12), .0042, .45, rng, stiff=.6); a = (a[0] * 1.0, a[1]); mesh("leg_hair", *a, hm, parent=o)
                par, pos = J, (L, 0, 0)
            out["legs"].append((ch, s, k, x))
    return out


def pose(a, f, t, run=1.0, look=0.0, seed=0.0, clear=0.0):
    """Key one frame. t in seconds: the legs run on nothing (two sets of three, out of step), feelers sweep, tail flexes."""
    for i, (ch, s, k, x) in enumerate(a["legs"]):
        j = i % 3; w = 2 * math.pi * 2.1 * (1 + .05 * math.sin(i * 2.1)); p = w * t + math.pi * ((j + (s > 0)) % 2) + .5 * math.sin(i * 3.3) + seed; sw = math.sin(p); up = max(0, math.cos(p)); base = (52 + 26 * clear, 88 + 10 * clear, 128)[j]; amp = (24, 20, 22)[j] * run
        ch[0].rotation_euler = (0, math.radians(18), s * math.radians(base + .35 * amp * sw)); ch[1].rotation_euler = (0, math.radians(-46 - 16 * up * run), s * math.radians(.65 * amp * sw)); ch[2].rotation_euler = (0, math.radians(82 + 22 * up * run + 6 * math.sin(p * .5 + i)), 0); ch[3].rotation_euler = (0, math.radians(-14 + 26 * up * run), s * math.radians(4 * math.sin(p + 1)))
        for c in ch: c.keyframe_insert("rotation_euler", frame=f)
    for i, (A, B, s) in enumerate(a["ant"]):
        q = 2 * math.pi * 1.35 * t + i * 1.9 + seed; A.rotation_euler = (0, math.radians(-26 - 22 * clear + 10 * math.sin(q)), s * math.radians(52 + 34 * clear + 11 * math.sin(q * .83 + 1))); B.rotation_euler = (0, math.radians(52 + 15 * math.sin(q * 1.21 + 2)), -s * math.radians(44 + 14 * math.sin(q * .9))); A.keyframe_insert("rotation_euler", frame=f); B.keyframe_insert("rotation_euler", frame=f)
    for J, s in a["jaws"]: J.rotation_euler = (0, 0, s * math.radians(9 + 8 * math.sin(2 * math.pi * .9 * t + seed))); J.keyframe_insert("rotation_euler", frame=f)
    H, G = a["head"], a["gaster"]; H.rotation_euler = (math.radians(4 * math.sin(2.3 * t + seed)), math.radians(26 + 6 * math.sin(3.1 * t + seed)), math.radians(look + 9 * math.sin(1.9 * t + seed))); H.keyframe_insert("rotation_euler", frame=f); G.rotation_euler = (0, math.radians(-4 + 7 * math.sin(2.7 * t + 1 + seed)), math.radians(5 * math.sin(2.1 * t + seed))); G.keyframe_insert("rotation_euler", frame=f)
