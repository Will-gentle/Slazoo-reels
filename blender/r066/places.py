"""Where the turtles go: a moonlit beach, and clear water with a reef. Metres. The sea is at y > 0, the land rises towards -y; the camera mostly looks along +y."""
from beasts import *
import beasts as B_
from land import _lin
MOON = (6, 17)


def night(sc, moon=MOON, k=1.0, stars=1.0, glow=1.0, moon_k=1.0, moon_size=.9, lampg=True, lamp=1.25, lampc=(.66, .80, 1.0), fill=.0, below=(.010, .018, .028), cloud=.35, warm=0.0, size=1.0):
    """Clear night with a low Moon over the sea. The horizon over the water is the brightest part of the sky, which is what hatchlings run for."""
    w = bpy.data.worlds.new("night"); sc.world = w; w.node_tree.nodes.clear(); g = NT(w); M = g.m; d = g.n("TexCoord")["Generated"]; s = g.n("SeparateXYZ", _0=d); up = M("MAXIMUM", s[2], 0.0); L = direction(*moon); K = dict(S=L, k=g.value(k))
    sea = M("ADD", .5, M("MULTIPLY", s[1], .5)); hz = M("EXPONENT", M("MULTIPLY", up, -5.5)); hz2 = M("EXPONENT", M("MULTIPLY", up, -17.0)); base = vm(g, "ADD", vm(g, "SCALE", (.0042, .0105, .0260), scale=1.0), vm(g, "SCALE", (.012, .034, .062), scale=hz)); base = vm(g, "ADD", base, vm(g, "SCALE", (.060, .100, .115), scale=M("MULTIPLY", M("MULTIPLY", hz2, M("POWER", sea, 3.0)), glow)))
    ca = vm(g, "DOT_PRODUCT", d, L); ang = M("ARCCOSINE", M("MINIMUM", ca, .9999999)); r = math.radians(.26 * moon_size * 4.2 * size); MC = tuple(a * (1 - warm) + b * warm for a, b in zip((.62, .78, 1.0), (1.0, .50, .20))); DC = tuple(a * (1 - warm) + b * warm for a, b in zip((1.0, .96, .88), (1.0, .62, .30))); halo = M("ADD", M("DIVIDE", .00075, M("ADD", .0030, M("POWER", ang, 2.0))), M("DIVIDE", .010, M("ADD", .10, ang))); base = vm(g, "ADD", base, vm(g, "SCALE", MC, scale=M("MULTIPLY", halo, .30 * moon_k)))
    env = g.t.nodes.new("ShaderNodeTexEnvironment"); env.image = bpy.data.images.load(lib.A("planets", "8k_stars_milky_way.jpg"), check_existing=True); g.put(env.inputs[0], g.n("Mapping", Vector=d, Rotation=(.95, .25, 1.15))[0]); base = vm(g, "ADD", base, vm(g, "SCALE", vm(g, "MULTIPLY", env.outputs[0], env.outputs[0]), scale=M("MULTIPLY", M("MULTIPLY", up, 3.4, clamp=True), 1.25 * stars)))
    rx = L.cross(V((0, 0, 1))).normalized(); ry = rx.cross(L); a, b = M("DIVIDE", vm(g, "DOT_PRODUCT", d, rx), math.sin(r)), M("DIVIDE", vm(g, "DOT_PRODUCT", d, ry), math.sin(r)); rr = M("ADD", M("MULTIPLY", a, a), M("MULTIPLY", b, b)); im = g.t.nodes.new("ShaderNodeTexImage"); im.image = bpy.data.images.load(lib.A("planets", "8k_moon.jpg"), check_existing=True); h = M("SQRT", M("MAXIMUM", M("SUBTRACT", 1.0, rr), 0.0)); g.put(im.inputs[0], g.n("CombineXYZ", X=M("ADD", .5, M("DIVIDE", M("ARCTAN2", a, h), 2 * math.pi)), Y=M("ADD", .5, M("DIVIDE", M("ARCSINE", M("MINIMUM", M("MAXIMUM", b, -1.0), 1.0)), math.pi)), Z=0.0)[0]); disc = M("MULTIPLY", M("MULTIPLY", M("SUBTRACT", 1.0, rr), 9.0, clamp=True), M("GREATER_THAN", ca, 0.0)); base = g.mix(disc, base, vm(g, "SCALE", vm(g, "MULTIPLY", im.outputs[0], DC), scale=2.3 * moon_k))
    if cloud:
        inv = M("DIVIDE", 1.0, M("ADD", up, .05)); xy = g.n("CombineXYZ", X=M("MULTIPLY", s[0], inv), Y=M("MULTIPLY", inv, .5), Z=3.3)[0]; cn = g.n("TexNoise", Vector=xy, Scale=.55, Detail=9.0, Roughness=.6, Distortion=.8)[0]; den = M("MULTIPLY", M("MULTIPLY", g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=cn, From_Min=.50, From_Max=.76)[0], M("MULTIPLY", up, 22.0, clamp=True)), M("MULTIPLY", cloud, M("SUBTRACT", 1.0, M("MULTIPLY", disc, .8)))); base = g.mix(den, base, vm(g, "ADD", (.018, .034, .055), vm(g, "SCALE", tuple(.9 * q for q in MC), scale=M("MULTIPLY", halo, .55))))
    base = g.mix(M("MULTIPLY", s[2], -30.0, clamp=True), base, (*below, 1)); g.n("OutputWorld", Surface=g.n("Background", Color=base, Strength=K["k"])[0]); w.cycles.sampling_method = "MANUAL"; w.cycles.sample_map_resolution = 1024
    l = bpy.data.lights.new("moonlight", "SUN"); l.energy = lamp; l.angle = math.radians(1.2); l.color = lampc; o = link(bpy.data.objects.new("moonlight", l)); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = L.to_track_quat("Z", "Y"); K["lamp"] = l; o.visible_glossy = lampg
    if fill: l2 = bpy.data.lights.new("fill", "SUN"); l2.energy = fill; l2.angle = 1.2; l2.color = (.55, .70, 1.0); o = link(bpy.data.objects.new("fill", l2)); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = direction(200, 50).to_track_quat("Z", "Y"); o.visible_glossy = False
    K["g"] = g; return K


# ------------------------------------------------------------------------------------------------ the beach
SL = .055
def lanes(X, Y, n=9, w=.62, seed=2):
    """Hatchling tracks: shallow double rows of commas, all heading for the water."""
    r = np.random.default_rng(seed); z = np.zeros(np.broadcast(X, Y).shape)
    for i in range(n):
        x0 = (i + r.uniform(.15, .85) - n / 2) * w; cx = x0 + .07 * np.sin(Y * r.uniform(.8, 2.0) + r.uniform(0, 6)) + r.normal(0, .035) * Y * .2; u = X - cx; ph = r.uniform(0, 6); z -= .0036 * np.exp(-(u / .012) ** 2) ; z -= .0050 * np.exp(-((np.abs(u) - .034) / .011) ** 2) * (.5 + .5 * np.sin(Y * 2 * np.pi / .058 + ph + np.pi * (u > 0))) ** 1.5; z += .0022 * np.exp(-((np.abs(u) - .056) / .012) ** 2)
    return z


def beach_h(X, Y, rough=1.0, tr=None):
    """Height of the beach. Dry sand is lumpy, the strip the waves reach is smooth."""
    dry = np.clip((-Y - .6) / 2.5, 0, 1); z = -Y * SL * np.where(Y > 0, 1.5, 1.0) + .55 * np.clip((-Y - 24) / 9, 0, 1) ** 2 * 3.0; z = z + dry * rough * (.016 * fbm(X, Y, 1.9, 11, 5) + .034 * fbm(X, Y, .55, 12, 3) + .0036 * fbm(X, Y, 15, 13, 4)) + .0011 * fbm(X, Y, 9, 14, 3) * (1 - dry)
    return z + (lanes(X, Y, **tr) * (.35 + .65 * dry) if tr is not None else 0)


def grain_sand(wet_y=-.9, name="nightsand", tint=(1.0, .95, .86), fine=True, k=1.0, wall=False):
    """Sand seen from centimetres away: grains of different colours, the odd glinting one; dark and glossy where the sea has been."""
    m, g = mat(name, (.5, .42, .32), .9); p = g.obj(); p = g.n("Mapping", Vector=p, Rotation=(math.pi / 2, 0, 0))[0] if wall else p; q = g.n("Mapping", Vector=p, Scale=(.9,) * 3)[0]; c = g.mix(1.0, g.mix(.5, tex(g, "coast_sand_01", "diff", q), tex(g, "coast_sand_02", "diff", g.n("Mapping", Vector=p, Scale=(.37,) * 3, Rotation=(0, 0, .8))[0])), (*[t * 1.25 * k for t in tint], 1), "MULTIPLY"); y = g.n("SeparateXYZ", _0=g.obj())[1]; n0 = g.n("TexNoise", Vector=p, Scale=.9, Detail=4.0)[0]; wy = g.value(wet_y); g.wety = wy; g.near = None; wet = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.m("SUBTRACT", g.m("ADD", y, g.m("MULTIPLY", g.m("SUBTRACT", n0, .5), .7)), wy), From_Min=-.28, From_Max=.16)[0]; h = tex(g, "coast_sand_01", "disp", q); dist = .0035
    if fine:
        v = g.n("TexVoronoi", Vector=p, Scale=1750.0, Randomness=1.0); v2 = g.n("TexVoronoi", Vector=p, Scale=900.0, Randomness=1.0); near = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.n("CameraData")[2], From_Min=.9, From_Max=.25)[0]; gc = g.ramp(g.n("SeparateXYZ", _0=v["Color"])[0], [(.0, (.34, .22, .13)), (.35, (.74, .58, .40)), (.75, (1.0, .88, .70)), (.93, (1.5, 1.45, 1.35)), (1, (.16, .10, .07))]); c = g.mix(g.m("MULTIPLY", near, .62), c, g.mix(1.0, c, vm(g, "SCALE", gc, scale=1.25), "MULTIPLY")); gh = g.m("ADD", g.m("MULTIPLY", v["Distance"], -.9), g.m("MULTIPLY", v2["Distance"], -1.1)); h = g.m("ADD", h, g.m("MULTIPLY", g.m("MULTIPLY", gh, near), .42))
    rip = g.n("TexNoise", Vector=p, Scale=60.0, Detail=6.0, Roughness=.6)[0]; h = g.m("ADD", h, g.m("MULTIPLY", rip, g.m("SUBTRACT", .45, g.m("MULTIPLY", wet, .40)))); g.set(Base_Color=g.mix(wet, c, g.mix(1.0, c, (.30, .30, .31, 1), "MULTIPLY")), Roughness=g.m("SUBTRACT", .92, g.m("MULTIPLY", wet, .74)), Coat_Weight=g.m("MULTIPLY", wet, .8), Coat_Roughness=.07, Specular_IOR_Level=.4, Normal=g.bump(h, .8, dist)); return m, g


def beach(sc, cx=0.0, cy=-8.0, near=(1.0, 2.2), tr=None, wet_y=-.9, rough=1.0, res=(360, 560), k=1.0, extra=None, far_y=(-60, 14), fine=True):
    """A dense patch of sand round (cx, cy) set in a coarse beach. extra(X, Y) adds holes and mounds. Returns the height function."""
    m, g = grain_sand(wet_y, k=k, fine=fine); f = lambda X, Y: beach_h(np.asarray(X, float), np.asarray(Y, float), rough, tr) + (extra(np.asarray(X, float), np.asarray(Y, float)) if extra else 0); x0, x1, y0, y1 = cx - near[0], cx + near[0], cy - near[1], cy + near[1]; xs = np.concatenate([np.linspace(-90, x0 - 6, 46)[:-1], np.linspace(x0 - 6, x0, 60)[:-1], np.linspace(x0, x1, res[0]), np.linspace(x1, x1 + 6, 60)[1:], np.linspace(x1 + 6, 90, 46)[1:]]); ya = np.linspace(min(far_y[0], y0 - 7), y0 - 6, 40)[:-1]; yb = np.linspace(y0 - 6, y0, 70)[:-1]; yc = np.linspace(y1, max(y1 + .1, min(y1 + 6, far_y[1])), 70)[1:]; yd = np.linspace(min(y1 + 6, far_y[1]), far_y[1] + .01, 50)[1:]; grid("sand", xs, np.unique(np.concatenate([ya, yb, np.linspace(y0, y1, res[1]), yc, yd])), f, m); return f, g


def surf(wet=True, near=26, scale=.13, wind=3.6, chop=.5, lift=0.0, foam=1.0, sea_z=0.0, far=True):
    """Night sea with lace foam where it runs thin over the sand, and low breakers rolling in."""
    wm, wg = water("nsea", deep=(.003, .010, .016), shallow=(.018, .050, .060), rough=.05, chop=chop, foam=foam, bed=(-SL * 1.0, 0, 0)); ocean(wm, sea_z, near=near, scale=scale, wind=wind, rep=4, centre=(0, 0), res=15, far=far); return wm, wg


def breaker(y0, v, h=.45, width=60, a=0, b=100, seed=1, curl=.5, foamy=.6, glow=0.0):
    """A small breaking wave moving towards the sand at v metres a second: curved face, white crest."""
    s = np.linspace(0, 1, 46); C = np.array([(-1.9, -.02), (-1.0, .10), (-.42, .42), (-.18, .78), (-.30 * curl - .10, .98), (-.42 * curl, 1.04), (.05, 1.03), (.55, .78), (1.3, .36), (2.6, 0)], float); q = np.linspace(0, 1, len(C)); k = np.linspace(0, 1, 46); P = np.stack([np.interp(k, q, C[:, 0]), np.interp(k, q, C[:, 1])], -1); P = np.stack([np.convolve(np.pad(P[:, i], 2, "edge"), np.ones(5) / 5, "valid") for i in range(2)], -1); xs = np.linspace(-width / 2, width / 2, 420); X, S_ = np.meshgrid(xs, s); var = np.clip(.55 + .75 * fbm(X, X * 0, .10, seed, 4), .1, 1.2); Y = P[:, :1] * h * (1.4) + .5 * fbm(X, X * 0, .12, seed + 3, 4) + .10 * fbm(X, S_ * 2, 1.0, seed + 4, 4); Z = P[:, 1:] * h * var + .035 * fbm(X, S_ * 3, 2.6, seed + 5, 5) * (P[:, 1:] > .3); n = X.shape; i = np.arange(X.size).reshape(n); f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); m, g = mat("breaker", (.004, .016, .022), .06); g.set(IOR=1.333); p = g.obj(); fo = at(g, "foam")["Fac"]; n1 = g.n("TexNoise", Vector=p, Scale=3.2, Detail=10.0, Roughness=.7)[0]; n2 = g.n("TexNoise", Vector=p, Scale=16.0, Detail=6.0)[0]; ff = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.m("ADD", fo, g.m("MULTIPLY", g.m("SUBTRACT", n1, .5), 1.9)), From_Min=.38, From_Max=.72)[0]; sx = g.n("TexNoise", Vector=g.n("Mapping", Vector=vm(g, "ADD", p, vm(g, "SCALE", g.n("TexNoise", Vector=p, Scale=3.0)["Color"], scale=.10)), Scale=(13, 1.5, 1.5))[0], Scale=1.0, Detail=8.0, Roughness=.62)[0]; hi_ = at(g, "hi")["Fac"]; stk = g.m("MULTIPLY", g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.m("ADD", sx, g.m("MULTIPLY", hi_, .16)), From_Min=.58, From_Max=.74)[0], g.m("MULTIPLY", hi_, 2.2, clamp=True)); ff = g.m("MAXIMUM", ff, g.m("MULTIPLY", stk, .55)); lace = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.m("ADD", g.m("MULTIPLY", n2, .6), g.m("MULTIPLY", g.n("TexNoise", Vector=p, Scale=42.0, Detail=5.0)[0], .5)), From_Min=.42, From_Max=.66)[0]; fcol = g.mix(lace, (.30, .40, .45, 1), (.86, .91, .94, 1)); g.set(Base_Color=g.mix(ff, (.004, .020, .028, 1), fcol), Roughness=g.m("ADD", .05, g.m("MULTIPLY", ff, .8)), Normal=g.bump(g.m("ADD", n1, g.m("MULTIPLY", n2, .4)), .6, .05), Emission_Color=g.mix(ff, (.05, .42, .46, 1), (.55, .75, .88, 1)), Emission_Strength=g.m("ADD", g.m("MULTIPLY", ff, .018 + .10 * glow), g.m("MULTIPLY", g.m("POWER", at(g, "hi")["Fac"], 2.2), .22 * glow))); o = fastmesh("breaker", np.stack([X, Y, Z], -1).reshape(-1, 3), f, m); cr = np.clip((P[:, 1] - .62) / .3, 0, 1) * (P[:, 0] > -.7); cr = np.maximum(cr, np.where(P[:, 0] > .1, .42 * np.exp(-P[:, 0]), 0)); attrs(o, hi=np.repeat(np.clip(P[:, 1] * (P[:, 0] < .3), 0, 1)[:, None], n[1], 1).ravel(), foam=(np.repeat(cr[:, None], n[1], 1) * foamy * (.6 + .5 * var)).ravel())
    for fr in (a - 2, b + 2): o.location = (0, y0 - v * (fr - a) / 30, 0); o.keyframe_insert("location", frame=fr)
    for fc in [fc for la in o.animation_data.action.layers for st in la.strips for cb in st.channelbags for fc in cb.fcurves]:
        for kp in fc.keyframe_points: kp.interpolation = "LINEAR"
    return o


_g = (1 + 5 ** .5) / 2
ICO = (np.array([(-1, _g, 0), (1, _g, 0), (-1, -_g, 0), (1, -_g, 0), (0, -1, _g), (0, 1, _g), (0, -1, -_g), (0, 1, -_g), (_g, 0, -1), (_g, 0, 1), (-_g, 0, -1), (-_g, 0, 1)], float) / 1.9, np.array([(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]))
def litter(f, c, rx, ry, n=5000, seed=7, shells=10, twigs=5, big=(.00022, .00068)):
    """Loose grains, bits of shell and dry weed lying on the sand near the lens."""
    r = np.random.default_rng(seed); ok, tri = ICO; X, Y = c[0] + r.normal(0, .5, n) * rx, c[1] + r.normal(0, .5, n) * ry; R = np.exp(r.uniform(np.log(big[0]), np.log(big[1]), n)); Z = f(X, Y) + R * .5; V_ = np.stack([X, Y, Z], -1)[:, None] + ok[None] * R[:, None, None] * r.uniform(.6, 1.15, (n, 12, 1)) * r.uniform(.6, 1.3, (n, 1, 3)); m, g = mat("loose", (.6, .5, .38), .55, Specular_IOR_Level=.5); rn = at(g, "rn")["Fac"]; g.set(Base_Color=g.ramp(rn, [(0, (.10, .07, .05)), (.12, (.40, .27, .17)), (.5, (.66, .52, .37)), (.82, (.62, .50, .36)), (1, (.74, .66, .54))])); o = fastmesh("loose", V_.reshape(-1, 3), (tri[None] + 12 * np.arange(n)[:, None, None]).reshape(-1, 3), m); attrs(o, rn=np.repeat(r.random(n), 12))
    sm_, gs = mat("shellbit", (.80, .70, .60), .35, Coat_Weight=.3); gs.set(Base_Color=gs.ramp(gs.n("TexWave", {"wave_type": "RINGS"}, Vector=gs.obj(), Scale=1.6, Distortion=2.0)[0], [(0, (.50, .30, .22)), (.5, (.80, .68, .55)), (1, (.90, .84, .76))]))
    for i in range(shells):
        u, w = np.meshgrid(np.linspace(-1.1, 1.1, 30), np.linspace(.05, 1, 16)); P = np.stack([np.sin(u) * w * (1 + .03 * np.cos(u * 26)), np.cos(u) * w, .34 * np.sin(w * 2.6) * np.cos(u * .8) + .018 * np.cos(u * 26) * w], -1); j = np.arange(u.size).reshape(u.shape); q = fastmesh("bit", P.reshape(-1, 3), np.stack([j[:-1, :-1], j[:-1, 1:], j[1:, 1:], j[1:, :-1]], -1).reshape(-1, 4), sm_); x, y = c[0] + r.uniform(-.6, .6) * rx, c[1] + r.uniform(-.7, .7) * ry; q.location = (x, y, float(f(np.array(x), np.array(y))) + .0005); q.scale = (r.uniform(.003, .010),) * 3; q.rotation_euler = (r.normal(0, .35), r.normal(0, .35), r.uniform(0, 6))
    tm, _ = mat("twig", (.10, .065, .035), .8)
    for i in range(twigs): x, y, an, L = c[0] + r.uniform(-.6, .6) * rx, c[1] + r.uniform(-.7, .7) * ry, r.uniform(0, 6), r.uniform(.02, .07); q = np.linspace(-.5, .5, 7); px, py = x + np.cos(an) * q * L + r.normal(0, .002, 7), y + np.sin(an) * q * L + r.normal(0, .002, 7); v, fa = tube(curve(np.stack([px, py, f(px, py) + .0012], -1), 4), .0009, 7); mesh("twig", v, fa, tm)
    return o


def dune_grass(f, y=(-31, -24), x=(-22, 22), n=130, seed=3, h=(.5, 1.15), skip=None):
    """Tufts of beach grass along the top of the beach, for the skyline."""
    r = np.random.default_rng(seed); m, g = mat("bgrass", (.16, .18, .07), .6, Subsurface_Weight=.0); me = []
    for k in range(4):
        P = []
        for b in range(34): a, L, bd = r.uniform(0, 6.28), r.uniform(.5, 1), r.uniform(.15, .75); b0 = r.normal(0, .06, 2); q = np.linspace(0, 1, 7); c = np.stack([b0[0] + np.cos(a) * bd * L * q ** 2, b0[1] + np.sin(a) * bd * L * q ** 2, L * (q - .35 * bd * q ** 3)], -1); v, fa = tube(c, lambda u: .006 * (1 - u) + .0008, 4, cap=False); P.append((v, fa, 0))
        v, fa, _ = merge(P); o = mesh("tuft", v, fa, m); me.append(o.data); bpy.data.objects.remove(o)
    for i in range(n):
        o = link(bpy.data.objects.new("tuft", me[i % 4])); px, py = r.uniform(*x), r.uniform(*y); s = r.uniform(*h); o.location = (px, py, float(f(np.array(px), np.array(py))) - .03); o.scale = (s, s, s); o.rotation_euler.z = r.uniform(0, 6)


# ------------------------------------------------------------------------------------------------ under water
def fogcol(g, d, deep, mid, top): z = g.n("SeparateXYZ", _0=d)[2]; return g.ramp(g.n("MapRange", Value=z, From_Min=-1.0, From_Max=1.0)[0], [(0, deep), (.42, tuple(.5 * (a + b) for a, b in zip(deep, mid))), (.60, mid), (1, top)])


SEA = dict(deep=(.0012, .012, .030), mid=(.010, .105, .175), top=(.060, .36, .46))
def under(sc, sun=(20, 62), k=1.0, lamp=3.2, col=None, caust=True, fill=.5):
    """Clear blue water. The distance haze is added to every material by fog(), so it is free of noise."""
    col = col or SEA; w = bpy.data.worlds.new("blue"); sc.world = w; w.node_tree.nodes.clear(); g = NT(w); d = g.n("TexCoord")["Generated"]; g.n("OutputWorld", Surface=g.n("Background", Color=fogcol(g, d, **col), Strength=k)[0]); L = direction(*sun); l = bpy.data.lights.new("sunlight", "SUN"); l.energy = lamp; l.angle = math.radians(2.0); l.color = (.80, .97, 1.0); o = link(bpy.data.objects.new("sunlight", l)); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = L.to_track_quat("Z", "Y"); o.visible_glossy = False
    if fill: l2 = bpy.data.lights.new("fill", "SUN"); l2.energy = fill; l2.angle = 2.0; l2.color = (.45, .80, 1.0); o2 = link(bpy.data.objects.new("fill", l2)); o2.rotation_euler = (math.radians(160), 0, 0); o2.visible_glossy = False
    return dict(S=L, col=col, k=k, lamp=l)


def caustics(g, p, t, S, scale=1.0):
    """Dancing web of light for a material: two warped cell patterns seen along the Sun."""
    q = g.n("Mapping", Vector=p, Scale=(scale,) * 3)[0]; n = g.n("TexNoise", Vector=q, Scale=.8, Detail=2.0)["Color"]; q = vm(g, "ADD", q, vm(g, "SCALE", n, scale=1.1)); q = vm(g, "MULTIPLY", q, (1, 1, .25)); f = None
    for s, o_ in ((1.0, 0), (.63, 4.0)): v = g.n("TexVoronoi", {"voronoi_dimensions": "4D", "feature": "DISTANCE_TO_EDGE"}, Vector=q, W=g.m("ADD", g.m("MULTIPLY", t, .9), o_), Scale=s)[0]; e = g.m("POWER", g.n("MapRange", Value=v, From_Min=0.0, From_Max=.20, To_Min=1.0, To_Max=0.0)[0], 3.2); f = e if f is None else g.m("ADD", f, e)
    return f


def fog(U, dens=.07, caust=.9, cs=1.6, skip=(), light=(.55, .95, 1.0)):
    """Blue distance haze and caustic light on everything in the scene."""
    for m in list(bpy.data.materials):
        if m.name in skip or not m.node_tree or m.get("nofog"): continue
        o = next((n for n in m.node_tree.nodes if n.type == "OUTPUT_MATERIAL"), None)
        if o is None or not o.inputs[0].links: continue
        src = o.inputs[0].links[0].from_socket; g = NT(m); geo = g.n("NewGeometry"); inc = vm(g, "SCALE", geo["Incoming"], scale=-1.0); f = g.m("SUBTRACT", 1.0, g.m("EXPONENT", g.m("MULTIPLY", g.n("CameraData")[2], -dens))); cam_ = g.n("LightPath")["Is Camera Ray"]; em = g.n("Emission", Color=fogcol(g, inc, **U["col"]), Strength=U["k"])[0]
        if caust and g.p is not None and not m.get("nocaust"):
            t = g.value(0.0); key(t, [(0, 0), (3000, 100.0)]); _lin(m); up = g.m("MAXIMUM", vm(g, "DOT_PRODUCT", geo["Normal"], U["S"]), 0.0); c = g.m("MULTIPLY", caustics(g, geo["Position"], t, U["S"], cs), g.m("MULTIPLY", up, caust)); bc = g.p.inputs["Base Color"]; col = bc.links[0].from_socket if bc.links else tuple(bc.default_value); src = g.n("AddShader", _0=src, _1=g.n("Emission", Color=g.mix(1.0, col, (*light, 1), "MULTIPLY"), Strength=c)[0])[0]
        g.t.links.new(g.n("MixShader", _0=g.m("MULTIPLY", f, cam_), _1=src, _2=em)[0], o.inputs[0])


def ceiling(U, z=6.0, k=1.0, chop=.55, size=240, sc_=.5, sunk=1.0, col=(.75, .97, 1.0), wide=0.0):
    """The surface seen from below: a bright window overhead, broken by waves, and a dark mirror beyond it."""
    m, g = mat("ceiling", (0, 0, 0), 1.0); p = g.n("NewGeometry")["Position"]; t = g.value(0.0); key(t, [(0, 0), (3000, 100.0)]); _lin(m); w = g.n("TexNoise", {"noise_dimensions": "4D"}, Vector=p, W=g.m("MULTIPLY", t, .55), Scale=sc_, Detail=6.0, Roughness=.58)["Color"]; w2 = g.n("TexNoise", {"noise_dimensions": "4D"}, Vector=p, W=g.m("MULTIPLY", t, .9), Scale=sc_ * 4.2, Detail=4.0)["Color"]; n = vm(g, "ADD", vm(g, "SCALE", vm(g, "SUBTRACT", w, (.5, .5, .5)), scale=chop * 2), vm(g, "SCALE", vm(g, "SUBTRACT", w2, (.5, .5, .5)), scale=chop * .7)); n = vm(g, "NORMALIZE", vm(g, "MULTIPLY", vm(g, "ADD", n, (0, 0, 1)), (1, 1, 1))); inc = vm(g, "SCALE", g.n("NewGeometry")["Incoming"], scale=-1.0); cz = vm(g, "DOT_PRODUCT", inc, n); win = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=cz, From_Min=.60, From_Max=.74)[0]; sp = g.m("POWER", g.m("MAXIMUM", vm(g, "DOT_PRODUCT", vm(g, "NORMALIZE", vm(g, "ADD", inc, vm(g, "SCALE", vm(g, "MULTIPLY", n, (1, 1, 0)), scale=.55))), U["S"]), 0.0), 60.0); c = vm(g, "ADD", g.mix(win, fogcol(g, vm(g, "MULTIPLY", inc, (1, 1, -.35)), **U["col"]), (*[q * k for q in col], 1)), vm(g, "SCALE", (1.0, .98, .86), scale=g.m("ADD", g.m("MULTIPLY", sp, 6.0 * sunk), g.m("MULTIPLY", g.m("MULTIPLY", win, g.m("POWER", g.m("MAXIMUM", vm(g, "DOT_PRODUCT", vm(g, "NORMALIZE", vm(g, "ADD", inc, vm(g, "SCALE", vm(g, "MULTIPLY", n, (1, 1, 0)), scale=.35))), U["S"]), 0.0), 9.0)), wide)))); g.t.links.new(g.n("Emission", Color=c, Strength=U["k"])[0], next(n_ for n_ in g.t.nodes if n_.type == "OUTPUT_MATERIAL").inputs[0]); m["nocaust"] = 1; m.cycles.emission_sampling = "NONE"; o = mesh("surface", [(-size, -size, z), (size, -size, z), (size, size, z), (-size, size, z)], [(0, 1, 2, 3)], m); o.visible_shadow = False; return o


def rays(U, n=16, top=6.0, depth=12, spread=(9, 6), centre=(0, 8), k=.10, seed=4, w=(.3, 1.3)):
    """Shafts of sunlight: soft cards slanting down from the surface, shimmering."""
    r = np.random.default_rng(seed); m, g = mat("rays", (0, 0, 0), 1.0); m["nofog"] = 1; u = at(g, "ru")["Fac"]; v = at(g, "rv")["Fac"]; i_ = at(g, "rid")["Fac"]; t = g.value(0.0); key(t, [(0, 0), (3000, 100.0)]); _lin(m); n1 = g.n("TexNoise", Vector=g.n("CombineXYZ", X=g.m("MULTIPLY", u, 1.3), Y=g.m("ADD", g.m("MULTIPLY", i_, 7.7), g.m("MULTIPLY", t, .35)), Z=0.0)[0], Scale=1.6, Detail=3.0)[0]; e = g.m("MULTIPLY", g.m("SINE", g.m("MULTIPLY", u, math.pi)), g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=n1, From_Min=.38, From_Max=.72)[0]); e = g.m("MULTIPLY", e, g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.n("CameraData")[2], From_Min=w[1] * .5, From_Max=w[1] * 4)[0]); e = g.m("MULTIPLY", e, g.m("MULTIPLY", g.m("POWER", g.m("SUBTRACT", 1.0, v), 1.5), g.m("MULTIPLY", v, 14.0, clamp=True))); o_ = next(n_ for n_ in g.t.nodes if n_.type == "OUTPUT_MATERIAL"); g.t.links.new(g.n("AddShader", _0=g.n("BsdfTransparent")[0], _1=g.n("Emission", Color=(.55, .93, 1.0, 1), Strength=g.m("MULTIPLY", e, k * U["k"]))[0])[0], o_.inputs[0]); m.cycles.emission_sampling = "NONE"; V_, F_, A, B2, I = [], [], [], [], []; S = np.array(U["S"]); d = -S / S[2]
    for q in range(n):
        x, y = centre[0] + r.uniform(-1, 1) * spread[0], centre[1] + r.uniform(-1, 1) * spread[1]; ww = r.uniform(*w); o = len(V_); P0 = np.array([x, y, top]); P1 = P0 + d * depth
        for c, a in ((P0, 0), (P1, 1)):
            for s in (0, 1): V_.append(c + np.array([(s - .5) * ww * (1 + 1.0 * a), 0, 0])); A.append(s); B2.append(a); I.append(q)
        F_.append((o, o + 1, o + 3, o + 2))
    o = mesh("rays", V_, F_, m, smooth=False); attrs(o, ru=A, rv=B2, rid=I); o.visible_shadow = False; o.visible_glossy = False; return o


def motes(centre, size, n=900, r_=(.0012, .004), seed=3, col=(.5, .8, .9), k=.5, drift=(.02, .0, -.01), a=0, b=120):
    r = np.random.default_rng(seed); m, g = mat("motes", (0, 0, 0), 1); m["nocaust"] = 1; g.t.links.new(g.n("Emission", Color=(*col, 1), Strength=k)[0], next(n_ for n_ in g.t.nodes if n_.type == "OUTPUT_MATERIAL").inputs[0]); m.cycles.emission_sampling = "NONE"; t = np.array([(1, 1, 1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1)], float) * .7; P = np.array(centre) + (r.random((n, 3)) - .5) * np.array(size); R = r.uniform(*r_, n) ; V_ = (P[:, None] + t[None] * R[:, None, None]).reshape(-1, 3); F_ = [(4 * i + x, 4 * i + y, 4 * i + z) for i in range(n) for x, y, z in ((0, 1, 2), (0, 2, 3), (0, 3, 1), (1, 3, 2))]; o = mesh("motes", V_, F_, m); o.visible_shadow = False
    for fr in (a - 2, b + 2): o.location = V(drift) * ((fr - a) / 30); o.keyframe_insert("location", frame=fr)
    return o


def coral_mats():
    C = {}
    for nm, c0, c1, s in (("brain", (.26, .17, .06), (.52, .40, .18), 26), ("stag", (.34, .20, .12), (.70, .52, .34), 40), ("fan", (.24, .05, .16), (.46, .14, .30), 60), ("sponge", (.42, .13, .03), (.72, .30, .08), 22), ("rockc", (.10, .085, .07), (.24, .20, .17), 9)):
        m, g = mat("c_" + nm, c0, .75, Subsurface_Weight=.1, Subsurface_Radius=(.04, .02, .01)); p = g.obj(); n = g.n("TexNoise", Vector=p, Scale=s * .12, Detail=8.0, Roughness=.65)[0]; v = g.n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=vm(g, "ADD", p, vm(g, "SCALE", g.n("TexNoise", Vector=p, Scale=s * .3)["Color"], scale=.10)), Scale=s)[0]; g.set(Base_Color=g.mix(g.m("MULTIPLY", g.m("ADD", n, g.m("MULTIPLY", v, 2.0)), .85, clamp=True), (*c0, 1), (*c1, 1)), Normal=g.bump(g.m("ADD", g.m("MULTIPLY", v, 1.6), n), .8, .02)); C[nm] = m
    return C


def staghorn(seed=0, h=.6, n=46):
    """Branching coral."""
    r = np.random.default_rng(seed); parts = []; tips = [(np.array([0, 0, 0.0]), np.array([0, 0, 1.0]), h * .5, .045)]
    for q in range(n):
        if not tips: break
        p, d, L, w = tips.pop(0); d2 = d + r.normal(0, .18, 3); d2[2] = abs(d2[2]) * .9 + .2; d2 /= np.linalg.norm(d2); P = curve([p, p + d * L * .5, p + (d * .5 + d2 * .5) * L], 5); parts.append((*tube(P, lambda u: w * (1 - .35 * u), 8), 0))
        for _ in range(2 if len(parts) < n * .5 else 1): e = d2 + r.normal(0, .55, 3); e[2] = abs(e[2]) * .8 + .15; e /= np.linalg.norm(e); tips.append((P[-1] - d2 * w, e, L * r.uniform(.68, .88), w * .74))
    return merge(parts)


def reef(f, cm, spots, seed=5, big=True):
    """Corals on the bottom. spots: [(kind, x, y, size, rot)]; f(x, y) is the sea floor."""
    r = np.random.default_rng(seed); cache = {}
    for kind, x, y, s, ro in spots:
        z = float(f(np.array(float(x)), np.array(float(y)))); k = (kind, int(r.integers(3)))
        if k not in cache:
            if kind == "stag": v, fa, _ = staghorn(k[1] + 3); cache[k] = mesh("coral", v, fa, cm["stag"]).data
            elif kind == "brain": u, w = np.meshgrid(np.linspace(0, 2 * np.pi, 72, endpoint=False), np.linspace(0, .62 * np.pi, 34)); R = .5 * (1 + .10 * fbm(u * 1.2 + 9 * k[1], w * 2, 1.0, 7, 4)); P = np.stack([R * np.sin(w) * np.cos(u), R * np.sin(w) * np.sin(u), R * np.cos(w) * .8], -1).reshape(-1, 3); i = np.arange(u.size).reshape(u.shape); i = np.concatenate([i, i[:, :1]], 1); cache[k] = mesh("coral", P, np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4), cm["brain"]).data
            elif kind == "sponge": rr = .11; pr = [(rr * .8, 0), (rr * 1.05, .25), (rr * .95, .55), (rr * 1.2, .86), (rr * 1.05, .90), (rr * .8, .84), (rr * .65, .4)]; A = [(*lathe(pr, 22), 0), *[((lambda vf, a_: (np.array(vf[0]) * [.8, .8, .5 + .12 * a_] + [.24 * math.cos(a_ * 2.1), .24 * math.sin(a_ * 2.1), 0], vf[1], 0))(lathe(pr, 20), a_)) for a_ in range(1, 4)]]; v, fa, _ = merge(A); cache[k] = mesh("coral", v, fa, cm["sponge"]).data
            else:
                P, F_ = [], []; o_ = 0; qs = [(0, 0.0, 0.0, .30, .0)]
                for j in range(150):
                    d_, x_, z_, L_, a_ = qs.pop(0); x2, z2 = x_ + math.sin(a_) * L_, z_ + math.cos(a_) * L_; v, fa = tube([(x_, .02 * math.sin(x_ * 9), z_), (x2, .02 * math.sin(x2 * 9), z2)], [.014 * .86 ** d_ + .002, .014 * .86 ** (d_ + 1) + .002], 5, cap=False); P.append((v, fa, 0)); [qs.append((d_ + 1, x2, z2, L_ * r.uniform(.66, .88), a_ + r.normal(da, .14))) for da in (-.42, .36)]
                v, fa, _ = merge(P); cache[k] = mesh("coral", v, fa, cm["fan"]).data
        o = link(bpy.data.objects.new("coral", cache[k])); o.location = (x, y, z - .04 * s); o.scale = (s, s, s * r.uniform(.85, 1.15)); o.rotation_euler = (r.normal(0, .06), r.normal(0, .06), math.radians(ro))
    for o in list(bpy.context.scene.collection.objects):
        if o.name.startswith("coral") and o.location.length == 0: bpy.data.objects.remove(o)


def bubbles(c, n=240, spread=(.10, .06, .10), size=(.0008, .0065), v=(.25, .6), a=0, b=90, seed=3, k=1.0, U=None):
    """A burst of air rising: bright rims, clear middles."""
    r = np.random.default_rng(seed); th = np.linspace(0, 2 * np.pi, 12, endpoint=False); ph = np.linspace(0, np.pi, 8)[1:-1]; S_ = [(0, 0, 1)] + [(math.sin(p) * math.cos(t), math.sin(p) * math.sin(t), math.cos(p)) for p in ph for t in th] + [(0, 0, -1)]; F_ = [(0, 1 + i, 1 + (i + 1) % 12) for i in range(12)] + [(1 + 12 * j + i, 1 + 12 * (j + 1) + i, 1 + 12 * (j + 1) + (i + 1) % 12) for j in range(5) for i in range(12)] + [(1 + 12 * j + i, 1 + 12 * (j + 1) + (i + 1) % 12, 1 + 12 * j + (i + 1) % 12) for j in range(5) for i in range(12)] + [(73, 61 + (i + 1) % 12, 61 + i) for i in range(12)]; S_ = np.array(S_, float); F_ = np.array(F_); m, g = mat("bubble", (1, 1, 1), .02); m["nofog"] = 1; fz = g.n("LayerWeight", Blend=.38)["Facing"]; rim = g.m("POWER", fz, 2.6); o_ = next(q for q in g.t.nodes if q.type == "OUTPUT_MATERIAL"); gl = g.n("BsdfGlossy", Color=(.9, .97, 1, 1), Roughness=.03)[0]; em = g.n("Emission", Color=(.45, .85, 1.0, 1), Strength=.55 * k)[0]; g.t.links.new(g.n("MixShader", _0=g.m("ADD", .05, g.m("MULTIPLY", rim, .9), clamp=True), _1=g.n("BsdfTransparent")[0], _2=g.n("AddShader", _0=gl, _1=em)[0])[0], o_.inputs[0]); R = np.exp(r.uniform(np.log(size[0]), np.log(size[1]), n)); P0 = np.array(c) + r.normal(0, 1, (n, 3)) * spread; vz = r.uniform(*v, n) * (.6 + .4 * R / size[1]); ph_ = r.uniform(0, 6, n); wb = r.uniform(.3, 1, n)
    def at_(t): P = P0.copy(); P[:, 2] += vz * t; P[:, 0] += .006 * wb * np.sin(t * 9 + ph_); P[:, 1] += .006 * wb * np.cos(t * 8 + ph_); return (P[:, None] + S_[None] * R[:, None, None] * [1, 1, .82]).reshape(-1, 3)
    o = fastmesh("bubbles", at_(0), (F_[None] + 74 * np.arange(n)[:, None, None]).reshape(-1, 3), m); o.visible_shadow = False; o.shape_key_add(name="b"); fs = list(range(0, b - a + 7, 6))
    for q in fs: o.shape_key_add(name=f"t{q}").data.foreach_set("co", at_(q / 30).astype(np.float32).ravel())
    for q in fs:
        k_ = o.data.shape_keys.key_blocks[f"t{q}"]
        for fr, v_ in ((a + q - 6, 0), (a + q, 1), (a + q + 6, 0)): k_.value = v_; k_.keyframe_insert("value", frame=fr)
    for fc in [fc for la in o.data.shape_keys.animation_data.action.layers for st in la.strips for cb in st.channelbags for fc in cb.fcurves]:
        for kp in fc.keyframe_points: kp.interpolation = "LINEAR"
    return o


def seabed(h, xs, ys, name="bed", sandy=.5):
    """Reef rock with pale sand in the hollows and a coat of coralline pink and weed."""
    m, g = mat(name, (.2, .17, .14), .85); p = g.obj(); n = g.n("TexNoise", Vector=p, Scale=3.2, Detail=10.0, Roughness=.66)[0]; n2 = g.n("TexNoise", Vector=p, Scale=17.0, Detail=8.0, Roughness=.7)[0]; c = g.ramp(n, [(.30, (.045, .050, .035)), (.44, (.14, .12, .085)), (.56, (.24, .15, .14)), (.68, (.30, .27, .19))]); c = g.mix(g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=n2, From_Min=.56, From_Max=.70)[0], c, (.10, .14, .05, 1)); nz = g.n("SeparateXYZ", _0=g.n("NewGeometry")["Normal"])[2]; s_ = g.m("MULTIPLY", g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=nz, From_Min=.90, From_Max=.97)[0], g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=n, From_Min=.52 - .2 * (sandy - .5), From_Max=.42 - .2 * (sandy - .5))[0]); g.set(Base_Color=g.mix(s_, c, (.66, .60, .47, 1)), Normal=g.bump(g.m("ADD", n, g.m("MULTIPLY", n2, .5)), g.m("SUBTRACT", 1.0, g.m("MULTIPLY", s_, .8)), .06)); return grid(name, xs, ys, h, m)


def timesky(sc, E, AZ, a, b, clouds=1.0):
    """A sky that runs through a whole day. E(f), AZ(f): height and bearing of the Sun in degrees. Below the horizon it is the sea, lit to match."""
    w = bpy.data.worlds.new("day"); sc.world = w; w.node_tree.nodes.clear(); g = NT(w); M = g.m; d = g.n("TexCoord")["Generated"]; s = g.n("SeparateXYZ", _0=d); up = M("MAXIMUM", s[2], 0.0); D, K, N, t = (g.value(v) for v in (0.0, 0.0, 1.0, 0.0)); S = g.n("CombineXYZ"); l = bpy.data.lights.new("sun", "SUN"); l.angle = math.radians(1.5); lo = link(bpy.data.objects.new("sun", l)); lo.visible_glossy = False; lo.rotation_mode = "QUATERNION"; F = range(a - 1, b + 2); ss_ = lambda x, p, q: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - p) / (q - p)))); fac = {}
    for f in F: e = E(f); fac[f] = (ss_(e, -3, 14), math.exp(-((e - 1.5) / 7.0) ** 2), 1 - ss_(e, -11, -1))
    for sock, i in ((D, 0), (K, 1), (N, 2)): key(sock, [(f, fac[f][i]) for f in F])
    key(t, [(a, 0), (b, 1)]); node = next(n for n in g.t.nodes if n.type == "COMBXYZ")
    for f in F:
        v = direction(AZ(f), E(f))
        for i in range(3): node.inputs[i].default_value = v[i]; node.inputs[i].keyframe_insert("default_value", frame=f)
        q, k_, n_ = fac[f]; lo.rotation_quaternion = direction(AZ(f), max(4, E(f))).to_track_quat("Z", "Y"); lo.keyframe_insert("rotation_quaternion", frame=f); l.energy = 3.2 * q + 1.4 * k_ + .28 * n_; l.color = tuple(np.array((1.0, .93, .84)) * q + np.array((1.0, .50, .22)) * k_ * (1 - q) + np.array((.5, .7, 1.0)) * n_) if True else None; l.keyframe_insert("energy", frame=f); l.keyframe_insert("color", frame=f)
    Sv = S[0]; ca = vm(g, "DOT_PRODUCT", d, Sv); near = M("MAXIMUM", ca, 0.0); hz = M("EXPONENT", M("MULTIPLY", up, -4.0)); hz2 = M("EXPONENT", M("MULTIPLY", up, -11.0))
    env = g.t.nodes.new("ShaderNodeTexEnvironment"); env.image = bpy.data.images.load(lib.A("planets", "8k_stars_milky_way.jpg"), check_existing=True); mp = g.n("Mapping", Vector=d, Rotation=(.95, .25, 1.15)); mn = next(n for n in g.t.nodes if n.type == "MAPPING"); [(setattr(mn.inputs["Rotation"], "default_value", (.95, .25 + (f - a) / (b - a) * 2.4, 1.15)), mn.inputs["Rotation"].keyframe_insert("default_value", frame=f)) for f in (a, b)]; g.put(env.inputs[0], mp[0])
    night_ = vm(g, "ADD", vm(g, "ADD", (.004, .010, .024), vm(g, "SCALE", (.012, .034, .060), scale=hz)), vm(g, "SCALE", vm(g, "MULTIPLY", env.outputs[0], env.outputs[0]), scale=9.0)); day = g.mix(hz, (.045, .17, .46, 1), (.42, .66, .86, 1)); dusk = vm(g, "ADD", vm(g, "SCALE", (.05, .10, .24), scale=1.0), vm(g, "SCALE", vm(g, "ADD", vm(g, "SCALE", (1.0, .33, .10), scale=M("POWER", near, 3.0)), (.36, .17, .16)), scale=hz2))
    c = vm(g, "ADD", vm(g, "SCALE", night_, scale=N), vm(g, "ADD", vm(g, "SCALE", day, scale=D), vm(g, "SCALE", dusk, scale=M("MULTIPLY", K, 1.15)))); disc = M("ADD", M("MULTIPLY", g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=ca, From_Min=math.cos(math.radians(2.3)), From_Max=math.cos(math.radians(1.9)))[0], 4.5), M("MULTIPLY", M("POWER", near, 180.0), .9)); c = vm(g, "ADD", c, vm(g, "SCALE", g.mix(D, (1.0, .42, .13, 1), (1.0, .90, .72, 1)), scale=M("MULTIPLY", disc, M("SUBTRACT", 1.0, N))))
    inv = M("DIVIDE", 1.0, M("ADD", up, .06)); xy = g.n("CombineXYZ", X=M("ADD", M("MULTIPLY", s[0], inv), M("MULTIPLY", t, 5.0)), Y=M("MULTIPLY", inv, .8), Z=M("MULTIPLY", t, 1.6))[0]; cn = g.n("TexNoise", Vector=xy, Scale=.55, Detail=10.0, Roughness=.58, Distortion=.5)[0]; den = M("MULTIPLY", g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=cn, From_Min=.50, From_Max=.72)[0], M("MULTIPLY", M("MULTIPLY", up, 14.0, clamp=True), .85 * clouds)); cc = vm(g, "ADD", vm(g, "SCALE", (.95, .97, 1.0), scale=M("MULTIPLY", D, 1.05)), vm(g, "ADD", vm(g, "SCALE", vm(g, "ADD", (.28, .14, .16), vm(g, "SCALE", (1.4, .50, .18), scale=M("POWER", near, 4.0))), scale=K), vm(g, "SCALE", (.018, .030, .050), scale=N))); c = g.mix(den, c, cc)
    lit = M("ADD", M("MULTIPLY", D, 1.0), M("ADD", M("MULTIPLY", K, .30), M("MULTIPLY", N, .16))); sea = vm(g, "SCALE", fogcol(g, d, **SEA), scale=lit); c = g.mix(M("MULTIPLY", s[2], -60.0, clamp=True), c, sea); g.n("OutputWorld", Surface=g.n("Background", Color=c, Strength=1.0)[0]); return dict(fac=fac, lit=lambda f: fac[f][0] + .30 * fac[f][1] + .16 * fac[f][2], S=V((0, 0, 1)), col=SEA, k=1.0)


def waves(m, a, b, comps=((.9, .006, 5.0), (.34, .0026, 9.0), (.13, .0009, 15.0)), xs=None, ys=None, seed=2, name="waves"):
    """A sheet of water whose waves travel: two shape keys (sine, cosine) per wave train. comps: (wavelength m, height m, speed rad/s)."""
    r = np.random.default_rng(seed); X, Y = np.meshgrid(xs, ys); n = X.shape; i = np.arange(X.size).reshape(n); base_ = np.stack([X, Y, X * 0], -1).reshape(-1, 3); o = fastmesh(name, base_, np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4), m); o.shape_key_add(name="b"); F = range(a - 1, b + 2)
    for q, (L_, h_, w_) in enumerate(comps):
        S_ = [X * 0, X * 0]; J = 7
        for j in range(J): an, kk, p0, am = r.normal(1.4, .55), 2 * np.pi / (L_ * r.uniform(.75, 1.3)), r.uniform(0, 6.28), r.uniform(.5, 1); ph = kk * (np.cos(an) * X + np.sin(an) * Y) + p0; fade = np.exp(-(np.hypot(X, Y) * .012 / L_) ** 2) * (.22 + .78 * ss(Y - ys[0], 0, .16)); S_[0] = S_[0] + am * np.cos(ph) * fade; S_[1] = S_[1] + am * np.sin(ph) * fade
        for z, nm in zip(S_, ("c", "s")): P = base_.copy(); P[:, 2] = (z * h_ / J ** .5).ravel(); k_ = o.shape_key_add(name=f"{nm}{q}"); k_.data.foreach_set("co", P.astype(np.float32).ravel()); k_.slider_min = -1
        for f in F: t = w_ * (f - a) / 30; kb = o.data.shape_keys.key_blocks; kb[f"c{q}"].value = math.cos(t); kb[f"s{q}"].value = math.sin(t); [kb[f"{nm}{q}"].keyframe_insert("value", frame=f) for nm in "cs"]
    return o
