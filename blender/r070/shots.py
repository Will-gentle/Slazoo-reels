"""Reel 070: What if Jupiter was as close as the Moon? One function per shot, cut to the words. Metres.
blender -b -P r070/shots.py -- S01 <out> [preview pct=30 samples=24 still=20+60 every=6]"""
import json, math, os, sys
sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]
from land import *
from land import _curves, _lin
import orb
FPS = 30
T = dict(S01=(0, 2.8), S02=(2.8, 4.8), S03=(4.8, 7.0), S04=(7.0, 9.6), S05=(9.6, 11.4), S06=(11.4, 15.0), S07=(15.0, 16.6), S08=(16.6, 18.6), S09=(18.6, 20.0), S10=(20.0, 22.0), S11=(22.0, 25.4), S12=(25.4, 28.0), S13=(28.0, 32.0), S14=(32.0, 33.6), S15=(33.6, 35.0), S16=(35.0, 38.6), S17=(38.6, 40.4), S18=(40.4, 43.4), S19=(43.4, 46.4), S20=(29.6, 32.0), S21=(13.4, 15.0), S22=(36, 38)); CUE = {}
_p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "timing.json")
if os.path.exists(_p): _t = json.load(open(_p)); T.update({k: tuple(v) for k, v in _t["T"].items()}); CUE.update(_t["CUE"])
Fr = lambda s: int(round(s * FPS))
def rng(s): return Fr(T[s][0]), Fr(T[s][1])
END = Fr(max(b for a, b in T.values()))
sm = lambda x, a=0.0, b=1.0: (lambda t: t * t * (3 - 2 * t))(max(0.0, min(1.0, (x - a) / (b - a))))


def post(sc, bloom=.35, threshold=1.3, gain=(1.02, 1.0, .985), lift=(.99, 1.0, 1.012)):
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "r028")); import env; env.post(sc, bloom=bloom, threshold=threshold, gain=gain, lift=lift)


def base(sc, pv, samples=112, **kw):
    lib.setup_render(sc, samples=samples, preview=pv); c = sc.cycles; c.max_bounces = 14; c.transparent_max_bounces = 24; c.volume_step_rate = 1.0 if not pv else 2.5; c.sample_clamp_indirect = 5; c.use_light_tree = True; post(sc, **kw)


# ------------------------------------------------------------------------------------------------ the beach (S01, S07, S08)
H0 = ((0, -14, 2.15), 8.0); WL = 8.0                                               # hero camera: place, pitch; S19 ends on the same framing
SLOPE = -.035
def beach_z(X, Y): return (Y - WL) * SLOPE + .035 * fbm(X, Y, .20, 3, 4) * np.clip((WL + 1 - Y) / 6, .12, 1)


def aim(p, pitch, az=0.0, dist=100): return V(p) + direction(az, pitch) * dist


def beach(sc, a, b, sun=(118, 5), jup=(0, 13.4), people=True, wet=.50, sea_z=0.0, **kw):
    kw = {**dict(sky_k=.034, jup_k=2.1, sun_lamp=1.1, lon=.60, tilt=-16, cloud=.85), **kw}; K = sky(sc, sun=sun, jup=jup, **kw); m, g = sand(wet); xs = np.linspace(-60, 60, 420); ys = np.concatenate([np.linspace(-20, 12, 560), np.linspace(12.3, 60, 80)]); grid("beach", xs, ys, beach_z, m)
    wm, wg = water(bed=(SLOPE, WL, 0)); K["sea"] = ocean(wm, sea_z, near=60, scale=.34, wind=5.5, rep=4, centre=(0, 0), res=16); K["sand"], K["water"] = g, wg
    if people: K["dad"] = person((-.45, 6.6, beach_z(np.array(-.4), np.array(6.6)).item()), 1.80, rot=180, hand=-1, up=6, shirt=(.05, .10, .17), stance=.03); K["kid"] = person((.462, 6.640, beach_z(np.array(.46), np.array(6.64)).item()), 1.14, rot=180, child=True, hand=1, up=58, shirt=(.62, .10, .05), legs=(.07, .08, .11), stance=.03)
    return K


def S01(sc, a, b, pv):
    K = beach(sc, a, b); p, t = H0; cam(sc, [(a, p, aim(p, t)), (b, (0, -12.2, 2.08), aim((0, -12.2, 2.08), t - .4))], 45, focus=None)


def S02(sc, a, b, pv):
    """Same sky, longer lens: the real Moon crosses in front at the same distance."""
    K = sky(sc, sun=(118, 5), jup=(0, 13.4), sky_k=.030, jup_k=2.1, sun_lamp=0, lon=.60, tilt=-16, cloud=.55, cloud_seed=2.3, moon=(-.235, .035)); wm, wg = water(); ocean(wm, 0, near=60, scale=.34, centre=(0, 40)); key(K["moon_x"], [(a - 5, -.205), (b + 5, .015)]); key(K["moon_y"], [(a - 5, .052), (b + 5, .010)])
    cam(sc, [(a, (0, 0, 2), aim((0, 0, 2), 12.6, -1.6)), (b, (0, 0, 2), aim((0, 0, 2), 13.6, -2.4))], [(a, 50), (b, 66)])


def pine(seed=0):
    """One conifer, about 1 unit tall: tiers of ragged drooping boughs."""
    r = np.random.default_rng(seed); V_, F_ = [], []; o = 0; v, f = lathe([(.014, 0), (.004, .98)], 6); V_.append(v); F_ += [tuple(q) for q in f]; o = len(v)
    for k in range(17):
        z = .10 + .88 * (k / 17) ** .92; R = .21 * (1 - z) ** .8 * r.uniform(.8, 1.12) + .012; n = 13; a0 = r.uniform(0, 6)
        for i in range(n):
            a = a0 + 2 * math.pi * i / n + r.normal(0, .10); q = R * r.uniform(.62, 1.1); c, s = math.cos(a), math.sin(a); w = q * .20; dz = q * .42
            P = [(0, 0, z + .02), (c * q * .55 - s * w, s * q * .55 + c * w, z - dz * .45), (c * q, s * q, z - dz), (c * q * .55 + s * w, s * q * .55 - c * w, z - dz * .45)]; V_.append(np.array(P)); F_ += [(o, o + 1, o + 2, o + 3)]; o += 4
    return np.concatenate(V_), F_


def forest(spots, mt, hs=(9, 17)):
    r = np.random.default_rng(5); P = [mesh(f"pine{i}", *pine(i), mt, smooth=False) for i in range(5)]
    for p in P: p.location = (0, -9999, 0)
    for x, y, z in spots: o = link(bpy.data.objects.new("tree", P[r.integers(5)].data)); h = r.uniform(*hs); o.location = (x, y, z - .3); o.scale = (h * r.uniform(.85, 1.15), h * r.uniform(.85, 1.15), h); o.rotation_euler = (r.normal(0, .02), r.normal(0, .02), r.uniform(0, 6))


def snow_mat(tint=(.86, .89, .95)):
    m, g = mat("snow", tint, .55, Subsurface_Weight=.25, Subsurface_Radius=(.08, .10, .14), Subsurface_Scale=.5); p = g.obj(); n = g.n("TexNoise", Vector=p, Scale=.7, Detail=8.0, Roughness=.6)[0]; q = g.n("TexNoise", Vector=p, Scale=60.0, Detail=3.0)[0]; g.set(Normal=g.bump(g.m("ADD", n, g.m("MULTIPLY", q, .02)), .5, .14)); return m


def cabin(loc, rot=0.0):
    """A log cabin with snow on the roof and one lit window."""
    e = empty("cabin", loc); e.rotation_euler.z = math.radians(rot); wood, g = mat("logs", (.10, .055, .030), .8); n = g.n("TexNoise", Vector=g.n("Mapping", Vector=g.obj(), Scale=(1.2, 1.2, 16))[0], Scale=2.0, Detail=6.0)[0]; g.set(Base_Color=g.mix(n, (.05, .028, .016, 1), (.17, .095, .052, 1)), Normal=g.bump(n, .5, .02)); sn = snow_mat()
    for k in range(9):
        for s_ in (-1, 1): v, f = tube([(-2.75, s_ * 2.1, .16 + .29 * k), (2.75, s_ * 2.1, .16 + .29 * k)], .155, 12); mesh("log", v, f, wood, parent=e); v, f = tube([(s_ * 2.45, -2.4, .30 + .29 * k), (s_ * 2.45, 2.4, .30 + .29 * k)], .155, 12); mesh("log", v, f, wood, parent=e)
    for y in (-2.1, 2.1): mesh("gable", [(-2.45, y, 2.7), (2.45, y, 2.7), (0, y, 4.3)], [(0, 1, 2)], wood, parent=e)
    for s_ in (-1, 1):
        x = np.linspace(0, 1, 24); yy = np.linspace(-2.75, 2.75, 30); X, Y = np.meshgrid(x, yy); top = np.stack([s_ * X * 3.1, Y, 4.42 - X * 2.02 + .24 + .05 * fbm(X * 3, Y, 1.1, 3, 3) - .16 * X ** 6], -1); low = np.stack([s_ * X * 3.1, Y, 4.36 - X * 2.02], -1); P = np.concatenate([top.reshape(-1, 3), low.reshape(-1, 3)]); w, h = 24, 30; F_ = []
        for a_ in range(h - 1):
            for b_ in range(w - 1): q = a_ * w + b_; F_.append((q, q + 1, q + w + 1, q + w)); F_.append((q + w * h, q + w + w * h, q + w + 1 + w * h, q + 1 + w * h))
        ring = [k_ for k_ in range(w)] + [a_ * w + w - 1 for a_ in range(1, h)] + [(h - 1) * w + k_ for k_ in range(w - 2, -1, -1)] + [a_ * w for a_ in range(h - 2, 0, -1)]
        for u_, v_ in zip(ring, ring[1:] + ring[:1]): F_.append((u_, v_, v_ + w * h, u_ + w * h))
        mesh("roof", P, F_, sn, parent=e)
    gl, g = mat("lamp", (1, .6, .25), .4, Emission_Color=(1, .52, .18, 1), Emission_Strength=9.0); fr, _ = mat("frame", (.16, .10, .06), .7)
    for x in (-1.15, .75):
        o = lib.plane("win", .8, .8, (x, -2.27, 1.55), (math.pi / 2, 0, 0), gl); o.parent = e
        for dx, dz, sx, sz in ((0, 0, .06, .86), (0, 0, .86, .06), (-.43, 0, .08, .94), (.43, 0, .08, .94), (0, .43, .94, .08), (0, -.43, .94, .08)): v = [(x + dx + a_ * sx / 2, -2.30 + c_ * .03, 1.55 + dz + b_ * sz / 2) for a_ in (-1, 1) for b_ in (-1, 1) for c_ in (-1, 1)]; mesh("bar", v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], fr, smooth=False, parent=e)
    v, f = tube([(1.2, .6, 3.2), (1.2, .6, 5.0)], .28, 8); mesh("chimney", v, f, mat("stone", (.12, .11, .10), .9)[0], parent=e); return e


def valley(pv, cab=(-3.6, 44, 18), near=26):
    """Snow, pines, a cabin and mountains; returns the height function."""
    hz = lambda X, Y: 1.3 * fbm(X, Y, .018, 5, 4) * np.clip(Y / 40, 0, 1) + .10 * fbm(X, Y, .30, 8, 3) + 16 * np.clip((np.abs(X - 3) - 16 - .10 * Y) / 90, 0, 3) ** 1.15
    grid("snow", np.concatenate([np.linspace(-420, -30, 110)[:-1], np.linspace(-30, 30, 300), np.linspace(30, 420, 110)[1:]]), geo_y(-5, 900, 520, 2.4), hz, snow_mat())
    mt, g = mat("alps", (.05, .05, .052), .9); geo = g.n("NewGeometry"); nz = g.n("SeparateXYZ", _0=geo["Normal"])[2]; q = g.n("Mapping", Vector=geo["Position"], Scale=(.018,) * 3)[0]; rk = tex(g, "aerial_rocks_02", "diff", q, box=True); no = g.n("TexNoise", Vector=geo["Position"], Scale=.02, Detail=11.0, Roughness=.65)[0]
    snow = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.m("ADD", nz, g.m("MULTIPLY", g.m("SUBTRACT", no, .5), .55)), From_Min=.34, From_Max=.56)[0]; g.set(Base_Color=g.mix(snow, g.mix(1.0, rk, (.6, .6, .66, 1), "MULTIPLY"), (.86, .88, .92, 1)), Normal=g.bump(no, .9, 9.0))
    grid("alps", np.linspace(-1500, 1500, 900), np.linspace(1100, 2700, 520), lambda X, Y: ridged(X, Y, .0019, 31, 7) ** 1.3 * 520 * np.clip((Y - 1100) / 600, 0, 1) * (.34 + .66 * np.clip(np.abs(X - 20) / 520, 0, 1) ** 1.2) - 12, mt)
    dk, dg = mat("pine", (.030, .052, .034), .85); up = dg.n("SeparateXYZ", _0=dg.n("NewGeometry")["Normal"])[2]; nn = dg.n("TexNoise", Vector=dg.n("NewGeometry")["Position"], Scale=2.0, Detail=3.0)[0]; dg.set(Base_Color=dg.mix(dg.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=dg.m("ADD", dg.m("ABSOLUTE", up), dg.m("SUBTRACT", nn, .5)), From_Min=.75, From_Max=.95)[0], (.026, .046, .030, 1), (.80, .84, .90, 1)))
    r = np.random.default_rng(2); sp = []
    for _ in range(2600):
        y = near + 520 * r.random() ** 1.5; x = r.uniform(-1, 1) * (30 + .75 * y); e = abs(x - 1.5) - (5.0 + .055 * y)
        if e > 0 and r.random() < min(1, .45 + e / 20): sp.append((x, y, float(hz(np.array([[x]]), np.array([[y]]))[0, 0])))
    forest(sp, dk, (7, 15)); cabin((cab[0], cab[1], float(hz(np.array([[cab[0]]]), np.array([[float(cab[1])]]))[0, 0]) - .1), cab[2])
    return hz


def S03(sc, a, b, pv):
    """A snowy valley at midnight. First by the light of an ordinary full Moon, then by Jupiter's."""
    K = sky(sc, sun=(180, -25), jup=(0, 19.0), jsun=(-.50, -.80, .12), sky_k=0, jup_k=0.0, night=0.0, stars=.5, sun_lamp=0, lon=.56, tilt=-16, moon=(.0, .02, .9), jlamp=.01, jcol=(.84, .91, 1.0)); g_ = CUE.get("bright", a / 30 + .75); f0 = Fr(g_)
    key(K["jup"], [(f0 - 1, 0.0), (f0 + 5, 2.5), (f0 + 16, 1.55)]); key(K["night"], [(f0 - 1, .0014), (f0 + 5, .012), (f0 + 16, .0062)]); [(setattr(K["jlamp"], "energy", v_), K["jlamp"].keyframe_insert("energy", frame=f_)) for f_, v_ in ((f0 - 1, .035), (f0 + 5, 4.0), (f0 + 16, 2.5))]; key(K["moon_k"], [(f0 - 1, .9), (f0 + 1, 0.0)]); key(K["stars"], [(f0 - 1, .8), (f0 + 4, .30)])
    valley(pv)
    p = (.6, 0, 2.1); cam(sc, [(a, p, aim(p, 10.6)), (b, (.4, 1.6, 1.95), aim((.4, 1.6, 1.95), 10.0))], 40)


def clock_to(c, h, m_, k=1.0):
    """Turn the alarm clock's hands (each hand's own mesh is spun about the dial centre). The model shows 10:10-ish; work from where each hand points."""
    for o in c.children:
        if "hand" not in o.name: continue
        Q = np.array([tuple(o.matrix_basis @ v.co) for v in o.data.vertices]); hub = CLOCK_HUB * k; d = Q[:, [0, 2]] - hub; k = np.argmax((d ** 2).sum(1)); now = math.atan2(d[k, 0], d[k, 1]); want = math.radians((h % 12 + m_ / 60) * 30 if "ho" in o.name else m_ * 6 if "minute" in o.name else 200) * CLOCK_SIGN; T = Matrix.Translation(V((hub[0], 0, hub[1]))); o.matrix_basis = T @ Matrix.Rotation(want - now, 4, "Y") @ T.inverted() @ o.matrix_basis


CLOCK_HUB, CLOCK_SIGN = np.array([0.0, .0658]), 1


def S04(sc, a, b, pv):
    """Midnight, no lamp, and you can read. The pages are lit by Jupiter alone."""
    K = sky(sc, sun=(180, -25), jup=(3, 21.5), jsun=(-.50, -.80, .12), sky_k=0, jup_k=1.55, night=.0062, stars=.30, sun_lamp=0, lon=.575, tilt=-16, jlamp=3.9, jcol=(.84, .91, 1.0))
    hz = valley(pv, cab=(5.6, 30, -22)); z0 = float(hz(np.array([[0.]]), np.array([[0.]]))[0, 0]); tb = put("wooden_picnic_table", (0, 0, z0 - .02), 90, height=.75); Z = z0 + .732; sn = snow_mat(); r = np.random.default_rng(1)
    # the open book
    B = empty("book", (0.0, -.10, Z)); B.rotation_euler.z = math.radians(-7); cv, _ = mat("cover", (.09, .018, .020), .55); pe, pg = mat("edges", (.80, .75, .64), .9); ln = pg.n("TexWave", {"bands_direction": "Z"}, Vector=pg.obj(), Scale=700.0, Distortion=1.0)[0]; pg.set(Base_Color=pg.mix(ln, (.60, .55, .45, 1), (.90, .85, .74, 1)))
    W, H = .150, .220
    for s, i in ((-1, 0), (1, 1)):
        u = np.linspace(0, 1, 40); prof = .021 * (1 - (1 - np.clip(u / .30, 0, 1)) ** 2) * (1 - .34 * u ** 1.6) + .001; X = s * (u * W * .985 + .0015); v = np.array([(x, y * H - H / 2, z) for y in np.linspace(0, 1, 24) for x, z in zip(X, prof)]); q = [(k * 40 + j, k * 40 + j + 1, (k + 1) * 40 + j + 1, (k + 1) * 40 + j) for k in range(23) for j in range(39)]; q = q if s > 0 else [t[::-1] for t in q]
        pm, g = mat(f"page{i}", (.9, .86, .77), .85); im = g.t.nodes.new("ShaderNodeTexImage"); im.image = bpy.data.images.load(lib.A("jup070", f"page{i}.jpg"), check_existing=True); im.interpolation = "Cubic"; g.set(Base_Color=im.outputs[0], Normal=g.bump(g.n("TexNoise", Vector=g.obj(), Scale=900.0, Detail=3.0)[0], .05, .001)); o = mesh("page", v, q, pm, parent=B); uv = o.data.uv_layers.new(name="u")
        for l in o.data.loops: c = o.data.vertices[l.vertex_index].co; uu = abs(c.x) / W; uv.data[l.index].uv = ((uu if s > 0 else 1 - uu), (c.y + H / 2) / H)
        for yy in (-1, 1): w_ = [(x, yy * H / 2, z) for x, z in zip(X, prof)] + [(x, yy * H / 2, .0005) for x in X]; mesh("edge", w_, [(j, j + 1, 41 + j, 40 + j) for j in range(39)], pe, parent=B)
        w_ = [(X[-1], y, z) for y in (-H / 2, H / 2) for z in (.0005, prof[-1])]; mesh("edge", w_, [(0, 1, 3, 2)], pe, parent=B); c_ = lib.plane("cov", W + .008, H + .012, (s * (W / 2 + .002), 0, .0002), mat=cv); c_.parent = B
    c = put("alarm_clock_01", (.085, .185, Z), -12, scale=1.15)
    clock_to(c, 12, 0, 1.15)
    sp = put("round_spectacles", (-.155, .10, Z), 170, scale=.95)
    area("fill", (-.9, -1.3, Z + 1.1), (.1, 0, Z), 1.0, 5.5, (.80, .88, 1.0), glossy=False)
    cam(sc, [(a, (-.06, -.58, Z + .34), aim((-.06, -.58, Z + .34), -10.5, 5.5)), (b, (-.03, -.53, Z + .30), aim((-.03, -.53, Z + .30), -7.0, 4.0))], 24, focus=[(a, (-.03, -.08, Z + .02)), (a + (b - a) * .45, (0, -.02, Z + .02)), (b, (.08, .15, Z + .08))], fstop=80)


def S05(sc, a, b, pv):
    """Low on the wet sand: the sea is already running away from us."""
    K = beach(sc, a, b, people=False, wet=.62, sea_z=0.0, jup=(1.5, 13.4), jup_k=1.9, lon=.22)
    for o in K["sea"]:
        z0 = o.location.z
        for f, dz in ((a, .42), (a + 8, .40), (b, -.10)): o.location.z = z0 + dz; o.keyframe_insert("location", index=2, frame=f)
    wm = K["sea"][0].data.materials[0]; r = np.random.default_rng(4); put("lambis_shell", (.10, -5.35, beach_z(np.array(.10), np.array(-5.35)).item() - .006), 60, scale=1.5, tilt=(8, 0))
    for i in range(26): x, y = r.uniform(-1.4, 1.4), -5.9 + 3.2 * r.random(); n_ = ("moon_rock_01", "moon_rock_03", "moon_rock_05", "moon_rock_07")[r.integers(4)]; put(n_, (x, y, beach_z(np.array(x), np.array(y)).item() - .008), r.uniform(0, 360), width=r.uniform(.015, .06), only="LOD0")
    z = beach_z(np.array(0.), np.array(-7.)).item(); cam(sc, [(a, (-.05, -7.0, z + .17), aim((0, -7, z + .17), 5.5, .5)), (b, (0, -6.55, z + .155), aim((0, -6.55, z + .155), 6.5, .5))], 30, focus=[(a, (.1, -5.3, z)), (b, (.1, -4.0, z))], fstop=60)


def seabed(sc, a, b, damp=1.0, puddles=1.0, tint=(.72, .70, .66), sc_=.22, **kw):
    kw = {**dict(sun=(138, 7), jup=(4, 14.5), sky_k=.034, jup_k=2.0, sun_lamp=3.0, lon=.565, tilt=-16, cloud=.7, cloud_seed=4.1), **kw}; K = sky(sc, **kw); m, g = sand(9.0, slug="coast_sand_02", scale=sc_, puddles=puddles, tint=tint, damp=damp); f = lambda X, Y: .55 * fbm(X, Y, .045, 9, 5) + .10 * fbm(X, Y, .4, 12, 3) - .012 * np.clip(Y - 60, 0, 400)
    grid("bed", np.concatenate([np.linspace(-260, -40, 60)[:-1], np.linspace(-40, 40, 520), np.linspace(40, 260, 60)[1:]]), geo_y(-6, 700, 620, 2.6), f, m); K["bed"] = f; K["sand"] = g; return K


def S07(sc, a, b, pv):
    """Where the sea was: a harbour floor with a ship lying on it."""
    K = seabed(sc, a, b, damp=.30, puddles=2.4, sun_lamp=5.0, jlamp=2.2, tint=(1.45, 1.28, 1.02), sc_=.5); f = lambda x, y: float(K["bed"](np.array(float(x)), np.array(float(y)))); put("dutch_ship_medium", (3.5, 47, f(3.5, 47) - 1.5), 152, scale=1.0, tilt=(-19, 3)); put("modular_wooden_pier", (-6.3, 21, f(-6, 24) - 1.2), 4, scale=1.0, only=None) if False else None
    put("lateral_sea_marker", (-7.5, 30, f(-7.5, 30) - .3), 30, scale=1.0, tilt=(0, 14)); put("ocean_buoy", (-1.55, 13.5, f(-1.55, 13.5) - .25), 40, scale=1.0, tilt=(0, 62)); put("coast_rocks_05", (3.9, 13, f(3.9, 13) - .35), 200, scale=1.0); put("coast_rocks_05", (-4.9, 18, f(-4.9, 18) - .4), 20, scale=1.3)
    # the last sheet of water draining off
    wm, wg = water(rough=.03, chop=.18, deep=(.010, .022, .026)); s = lib.plane("sheet", 700, 900, (0, 420, 0), mat=wm)
    for fr, z in ((a - 2, .22), (a + (b - a) * .40, -.12), (a + (b - a) * .78, -.62), (b, -1.25)): s.location.z = z; s.keyframe_insert("location", frame=fr)
    cam(sc, [(a, (-.3, -2, 1.35), aim((-.3, -2, 1.35), 9.6, 2.2)), (b, (.4, 1.2, 1.05), aim((.4, 1.2, 1.05), 10.2, 2.6))], 40)


def wave_mat():
    m, g = mat("wall", (.006, .045, .050), .07); g.set(IOR=1.333); p = g.obj(); at = lambda n: g.n("Attribute", {"attribute_name": n})["Fac"]; h, fo = at("h"), at("foam"); t = g.value(0.0); key(t, [(0, 0), (3000, 100.0)]); _lin(m)
    q = g.n("Mapping", Vector=p, Scale=(1, 1, .35))[0]; n1 = g.n("TexNoise", {"noise_dimensions": "4D"}, Vector=q, W=t, Scale=.30, Detail=9.0, Roughness=.62)[0]; n2 = g.n("TexNoise", {"noise_dimensions": "4D"}, Vector=q, W=t, Scale=1.6, Detail=7.0, Roughness=.65)[0]; n3 = g.n("TexNoise", {"noise_dimensions": "4D"}, Vector=p, W=t, Scale=2.6, Detail=10.0, Roughness=.75)[0]
    n4 = g.n("TexNoise", {"noise_dimensions": "4D"}, Vector=g.n("Mapping", Vector=p, Scale=(.42, .10, .045))[0], W=t, Scale=1.0, Detail=9.0, Roughness=.68, Distortion=.5)[0]; lace = g.m("MULTIPLY", g.m("MAXIMUM", g.m("SUBTRACT", n4, .53), 0.0), 3.4)          # torn foam drawn up the face
    f = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.m("ADD", g.m("ADD", fo, lace), g.m("MULTIPLY", g.m("SUBTRACT", g.m("ADD", g.m("MULTIPLY", n1, .5), g.m("MULTIPLY", n2, .5)), .5), 1.7)), From_Min=.42, From_Max=.72)[0]
    glow = g.ramp(h, [(0, (.002, .012, .016)), (.55, (.010, .075, .080)), (.86, (.06, .30, .28)), (1, (.18, .50, .44))]); g.set(Emission_Color=(.80, .90, .95, 1), Emission_Strength=g.m("MULTIPLY", f, .20), Base_Color=g.mix(f, glow, (.90, .93, .95, 1)), Roughness=g.m("ADD", .06, g.m("MULTIPLY", f, .8)), Normal=g.bump(g.m("ADD", g.m("MULTIPLY", n1, 1.0), g.m("ADD", g.m("MULTIPLY", n2, .35), g.m("MULTIPLY", g.m("MULTIPLY", f, n3), 1.1))), .8, 1.5))
    tr = g.n("BsdfTranslucent", Color=g.mix(f, glow, (.7, .74, .76, 1)))[0]; k = g.m("MULTIPLY", g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=h, From_Min=.45, From_Max=1.0)[0], .62); mx = g.n("MixShader", _0=k, _1=g.p.outputs[0], _2=tr)[0]; o = next(n for n in g.t.nodes if n.type == "OUTPUT_MATERIAL"); g.t.links.new(mx, o.inputs[0]); return m


def wall(H=46.0, width=520, nx=760, ns=330, seed=3):
    """A breaking wall of water. s runs from the trough in front, up the face, over the lip and down the back."""
    s = np.linspace(0, 1, ns); C = np.array([(-46, -1.5), (-26, .5), (-12, 5), (-3.5, 15), (.5, 27), (.0, 37), (-5.5, 43.0), (-15, 43.6), (-11.5, 47.4), (1.0, 48.4), (14, 45), (40, 34), (95, 16), (170, 2)], float); C[:, 1] *= H / 46
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; d /= d[-1]; from scipy.interpolate import PchipInterpolator as PI; w_ = np.interp(s, [0, .62, 1], [0, .50, 1]); Yp, Zp = PI(d, C[:, 0])(w_), PI(d, C[:, 1])(w_)
    X, S = np.meshgrid(np.linspace(-width / 2, width / 2, nx), np.arange(ns)); Y0, Z0 = Yp[S], Zp[S]; var = 1 + .16 * fbm(X, X * 0, .012, seed, 4); adv = 9 * fbm(X, X * 0, .010, seed + 5, 4) + 3.2 * fbm(X, X * 0, .09, seed + 7, 5) * np.clip(Z0 / Z0.max() - .6, 0, 1) * 2.5
    hgt = np.clip(Z0 / Z0.max(), 0, 1); L = w_[S] * 260; n = 2.6 * fbm(X, L, .045, seed + 1, 6) * (.3 + hgt) + 1.5 * np.abs(fbm(X, L, .22, seed + 11, 6)) * np.clip((hgt - .80) / .15, 0, 1) + 1.1 * fbm(X * 1.0, L * .35, .17, seed + 2, 5) * hgt; ty = np.gradient(Yp); tz = np.gradient(Zp); q = np.hypot(ty, tz); ny, nz = -tz / q, ty / q
    Y = Y0 * var + adv + n * ny[S]; Z = Z0 * var + n * nz[S] * .9; lip = np.exp(-((w_[S] - d[7]) / .030) ** 2); foam = 1.05 * lip + .42 * np.clip((w_[S] - d[6]) / .05, 0, 1) * np.exp(-np.clip(w_[S] - d[8], 0, 1) * 7) + .80 * np.exp(-((w_[S] - d[1] - .015) / .036) ** 2) * (.75 + .45 * fbm(X, L, .05, seed + 9, 4)) + .16 * hgt
    return X, Y, Z, hgt, foam


def bake_wall():
    X, Y, Z, h, f = wall(); np.savez_compressed(lib.A("jup070", "wall.npz"), P=np.stack([X, Y, Z], -1).astype(np.float32), h=h.astype(np.float16), foam=f.astype(np.float16))


def S08(sc, a, b, pv):
    """All of it comes back."""
    K = seabed(sc, a, b, jup=(4, 20.5), lon=.56, sun=(158, 9), jup_k=2.0, sun_lamp=4.2, sky_k=.036); f = lambda x, y: float(K["bed"](np.array(float(x)), np.array(float(y)))); D = np.load(lib.A("jup070", "wall.npz")); P = D["P"]; ns, nx = P.shape[:2]; i = np.arange(ns * nx).reshape(ns, nx); q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    o = mesh("wall", P.reshape(-1, 3), q, wave_mat())
    for k in ("h", "foam"): at = o.data.attributes.new(k, "FLOAT", "POINT"); at.data.foreach_set("value", D[k].astype(np.float32).ravel())
    for fr, y, z in ((a - 2, 236, .50), (b + 2, 118, 1.18)): o.location = (0, y, -1.5); o.scale = (1, 1, z); o.keyframe_insert("location", frame=fr); o.keyframe_insert("scale", frame=fr)
    for fc in [fc for la in o.animation_data.action.layers for st in la.strips for cb in st.channelbags for fc in cb.fcurves]:
        for k_ in fc.keyframe_points: k_.interpolation = "LINEAR"
    sh = put("dutch_ship_medium", (6.5, 70, f(6.5, 70) + .3), 160, scale=1.0, tilt=(-12, 4)); z0 = sh.location.z
    for fr in range(a - 2, b + 3): u = sm(fr, a + (b - a) * .45, b + 4); sh.location.z = z0 - .9 + 2.6 * u ** 1.5; sh.rotation_euler = (math.radians(-12 - 9 * u), math.radians(4 + 9 * u + .8 * math.sin(fr * .25)), math.radians(160)); sh.keyframe_insert("location", index=2, frame=fr); sh.keyframe_insert("rotation_euler", frame=fr)
    put("lateral_sea_marker", (-7.5, 34, f(-7.5, 34) - .3), 30, scale=1.0, tilt=(0, 14)); put("coast_rocks_05", (3.6, 14, f(3.6, 14) - .35), 200, scale=1.0)
    # water rushing in ahead of it, spray off the lip
    wm, wg = water(rough=.05, chop=.5, deep=(.012, .03, .032)); s = lib.plane("rush", 700, 900, (0, 470, 0), mat=wm)
    for fr, z in ((a, -.30), (b, .12)): s.location.z = z; s.keyframe_insert("location", frame=fr)
    spray(o, D, a, b)
    # torn water: soft, lit white cards of mist off the lip, along the foot and round the hull
    for i_, (y_, z_, h_, k_) in enumerate(((-19, 36.0, 10, .66), (-13, 41.0, 11, .86), (-4, 43.0, 13, .62))): mist(o, (0, y_, z_), 520, h_, k_, 11 + i_, .085, a)
    for i_, (y_, z_, h_, k_) in enumerate(((-52, -2.5, 9, .72), (-44, -2.0, 14, .60))): mist(o, (0, y_, z_), 520, h_, k_, 21 + i_, .14, a)
    # the foot of the wave reaches the lens on 'back'
    for i_, (y_, w_, h_, k_, z0_, z1_, lag) in enumerate(((26, 90, 13, .74, -13, -3.0, 13), (13, 60, 9.5, .92, -11, -1.6, 9))):
        q_ = mist(None, (0, y_, z0_), w_, h_, k_, 41 + i_, .55, a)
        for fr, z in ((b - lag, z0_), (b + 1, z1_)): q_.location.z = z; q_.keyframe_insert("location", index=2, frame=fr)
    for i_, (y_, h_, k_) in enumerate(((63.5, 4.6, .62), (59, 3.0, .74))):
        q_ = mist(None, (0, y_, -6), 150, h_, k_, 31 + i_, .42, a)
        for fr, z in ((a + (b - a) * .30, -5.5), (a + (b - a) * .62, -2.0), (b + 2, -.7)): q_.location.z = z; q_.keyframe_insert("location", index=2, frame=fr)
    cam(sc, [(a, (0, -2, 1.5), aim((0, -2, 1.5), 12.6, 2.6)), (b, (.2, -4.2, 1.30), aim((.2, -4.2, 1.30), 16.4, 2.6))], 36, shake=.0022)


def mist(parent, loc, w, h, k, seed, sc_, a):
    """A card of flying spray: thick at the bottom, ragged and thin at the top, shaded as if lit from the upper right."""
    m = bpy.data.materials.new("mist"); m.node_tree.nodes.clear(); g = NT(m); p = g.obj(); s = g.n("SeparateXYZ", _0=p); M = g.m; t = g.value(0.0); key(t, [(0, 0), (1500, 50.0)]); _lin(m); v = M("DIVIDE", s[2], h)
    q = g.n("CombineXYZ", X=s[0], Y=M("ADD", M("MULTIPLY", t, .8), seed * 7.3), Z=M("SUBTRACT", s[2], M("MULTIPLY", t, h * .30)))[0]; N = lambda off, sc__, dt: g.n("TexNoise", Vector=vm(g, "ADD", q, off), Scale=sc__, Detail=dt, Roughness=.73, Distortion=.35)[0]
    big = N((0, 0, 0), sc_ * .35, 4.0); n1 = N((0, 0, 0), sc_, 11.0); n2 = N((.9 / sc_ * .12, 0, .9 / sc_ * .16), sc_, 11.0); top = M("ADD", .35, M("MULTIPLY", big, 1.0)); f = M("SUBTRACT", 1.0, M("DIVIDE", v, top))
    al = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=M("ADD", M("MULTIPLY", f, .85), M("MULTIPLY", M("SUBTRACT", n1, .5), 3.6)), From_Min=.10, From_Max=.85)[0]; al = M("MULTIPLY", al, M("MULTIPLY", v, 9.0, clamp=True)); li = M("ADD", .70, M("MULTIPLY", M("SUBTRACT", n1, n2), 3.4)); li = M("MINIMUM", M("MAXIMUM", li, .34), 1.15)
    g.n("OutputMaterial", Surface=g.n("MixShader", _0=M("MULTIPLY", al, .92), _1=g.n("BsdfTransparent")[0], _2=g.n("Emission", Color=(.90, .96, 1.0, 1), Strength=M("MULTIPLY", li, k))[0])[0]); m.cycles.emission_sampling = "NONE"
    o = mesh("mist", [(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, 0, h), (-w / 2, 0, h)], [(0, 1, 2, 3)], m, parent=parent); o.location = loc; o.visible_shadow = False; return o


def spray(o, D, a, b, n=26000):
    """Drops torn off the lip, as one point cloud riding with the wave."""
    r = np.random.default_rng(6); P = D["P"]; f = D["foam"]; ns, nx = f.shape; row = np.argmax(f, 0); j = r.integers(0, nx, n); base_ = P[row[j], j].astype(float); t = r.random(n) ** 1.6; v = np.stack([r.normal(0, 3.0, n), 2 + 26 * t * r.random(n), 1 + 9 * t * r.random(n) - 11 * t * t], -1); Q = base_ + v
    me = bpy.data.meshes.new("spray"); me.from_pydata(Q.tolist(), [], []); s = link(bpy.data.objects.new("spray", me), o); m, g = mat("drops", (.85, .88, .9), .6); tr = me.attributes.new("radius", "FLOAT", "POINT"); tr.data.foreach_set("value", (r.uniform(.015, .065, n) * (1 - .6 * t)).astype(np.float32)); me.materials.append(m)
    ng = bpy.data.node_groups.new("pts", "GeometryNodeTree"); ng.interface.new_socket("G", in_out="INPUT", socket_type="NodeSocketGeometry"); ng.interface.new_socket("G", in_out="OUTPUT", socket_type="NodeSocketGeometry"); N = ng.nodes; I, O = N.new("NodeGroupInput"), N.new("NodeGroupOutput"); mp = N.new("GeometryNodeMeshToPoints"); at = N.new("GeometryNodeInputNamedAttribute"); at.data_type = "FLOAT"; at.inputs[0].default_value = "radius"; sm_ = N.new("GeometryNodeSetMaterial"); sm_.inputs["Material"].default_value = m
    ng.links.new(I.outputs[0], mp.inputs[0]); ng.links.new(at.outputs[0], mp.inputs["Radius"]); ng.links.new(mp.outputs[0], sm_.inputs[0]); ng.links.new(sm_.outputs[0], O.inputs[0]); s.modifiers.new("p", "NODES").node_group = ng; return s


def water_shell(R, loc, e0, e1, a, b, f0, f1):
    """The sea as a glass-clear shell over the globe, drawn out into an egg by the pull from above."""
    m, g = mat("tide", (.012, .11, .24), .10, Coat_Weight=1.0, Coat_Roughness=.04); g.set(IOR=1.333); p = g.obj(); t = g.value(0.0); key(t, [(0, 0), (1500, 22)]); _lin(m); q = g.n("Mapping", Vector=p, Scale=(1, 1, .45))[0]; n = g.n("TexNoise", {"noise_dimensions": "4D"}, Vector=q, W=t, Scale=11.0, Detail=10.0, Roughness=.66)[0]; n2 = g.n("TexNoise", {"noise_dimensions": "4D"}, Vector=q, W=t, Scale=2.2, Detail=6.0, Distortion=.8)[0]; z_ = g.m("DIVIDE", g.n("SeparateXYZ", _0=p)[2], R)
    fo = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.m("ADD", g.m("MULTIPLY", n, .6), g.m("ADD", g.m("MULTIPLY", n2, .5), g.m("MULTIPLY", g.m("MAXIMUM", g.m("SUBTRACT", z_, .75), 0.0), .16))), From_Min=.63, From_Max=.86)[0]; g.set(Normal=g.bump(n, .6, .10), Base_Color=g.mix(fo, g.ramp(z_, [(0, (.006, .04, .11)), (.8, (.010, .085, .20)), (1, (.018, .15, .30))]), (.82, .88, .92, 1)), Roughness=g.m("ADD", .08, g.m("MULTIPLY", fo, .7)))
    fa = g.n("LayerWeight", Blend=.42)["Facing"]; al = g.m("MAXIMUM", g.m("MAXIMUM", g.m("ADD", .16, g.m("MULTIPLY", fa, 1.15)), g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=z_, From_Min=.35, From_Max=1.02)[0]), fo, clamp=True); o_ = next(q_ for q_ in g.t.nodes if q_.type == "OUTPUT_MATERIAL"); tr = g.n("BsdfTranslucent", Color=(.03, .20, .38, 1))[0]; g.t.links.new(g.n("MixShader", _0=al, _1=g.n("BsdfTransparent")[0], _2=g.n("MixShader", _0=.22, _1=g.p.outputs[0], _2=tr)[0])[0], o_.inputs[0])
    o = orb.ball("sea", 1.0, loc, m, 256); me = o.data; P = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", P); P = P.reshape(-1, 3); z = P[:, 2]; n0 = .010 * fbm(P[:, 0] * 3 + 5, P[:, 1] * 3 + z * 2, 1.0, 3, 5)
    def sh(e): r_ = R * (1.012 + n0 + e * (np.clip(z, 0, 1) ** 3 * 1.0 + np.clip(-z, 0, 1) ** 3 * .55 - .0 * (1 - z * z))); return P * r_[:, None]
    me.vertices.foreach_set("co", sh(e0).astype(np.float32).ravel()); o.shape_key_add(name="b"); k = o.shape_key_add(name="pull"); k.data.foreach_set("co", sh(e1).astype(np.float32).ravel())
    for f, v in ((a, 0), (f0, 0), (f1, 1.0), (f1 + 5, .90), (b, 1.0)): k.value = v; k.keyframe_insert("value", frame=f)
    return o


def S06(sc, a, b, pv):
    """The whole sea hauled up towards Jupiter (stretched far beyond scale so it can be seen)."""
    S = orb.space(sc, (-.42, -.86, .26), stars=.12); f = Fr(CUE.get("pull", a / 30 + .45)); orb.jupiter(71.5, (6, 118, 86), lon=.57, tilt=(20, -16), spin=.0012); E, A = orb.earth(S, 6.371, (0, 0, 0), lon=.42, clouds=.35, spin=-.0008, shine=(.15, .8, .6)); bpy.data.objects.remove(A); water_shell(6.371, (0, 0, 0), .06, .62, a, b, f, f + 14)
    area("rimw", (14, 12, 16), (0, 0, 2), 14, 5200, (1, .86, .72), glossy=False); area("k", (-16, -14, 10), (0, 0, 1), 8, 1500, (.85, .93, 1), glossy=False)
    cam(sc, [(a, (-3.5, -38, -3.5), (.2, 0, 3.6)), (b, (2.0, -34, -2.6), (.2, 0, 3.2))], 34)


def S21(sc, a, b, pv):
    """And what our own Moon manages, for comparison."""
    S = orb.space(sc, (-.42, -.86, .26), stars=.12); E, A = orb.earth(S, 6.371, (0, 0, 0), lon=.45, clouds=.35, spin=-.0008); bpy.data.objects.remove(A); water_shell(6.371, (0, 0, 0), .05, .075, a, b, a, b); m, g = mat("moon", (.4, .4, .4), .95, Specular_IOR_Level=.1); t = orb.tex_ll(g, "8k_moon.jpg", vm(g, "NORMALIZE", g.obj())); g.set(Base_Color=vm(g, "SCALE", t, scale=1.2), Normal=g.bump(t, .4, .03)); orb.ball("moon", 1.737, (1.2, 5, 14.6), m); area("k", (-16, -14, 10), (0, 0, 1), 8, 1500, (.85, .93, 1), glossy=False)
    cam(sc, [(a, (2.0, -36, -2.6), (.2, 0, 3.6)), (b, (1.2, -34, -2.2), (.2, 0, 3.6))], 34)


def swell(o, P, N_, amp, k, w, a, b, env_=None):
    """A travelling wave as two shape keys (sine and cosine), so it runs exactly and costs nothing."""
    ph = k * P[:, 1]; e = env_ if env_ is not None else 1.0; o.shape_key_add(name="b"); s1 = o.shape_key_add(name="s"); s2 = o.shape_key_add(name="c"); Z = np.zeros_like(P); Q = P.copy(); Q[:, 2] += amp * e * np.sin(ph); s1.data.foreach_set("co", Q.astype(np.float32).ravel()); Q = P.copy(); Q[:, 2] += amp * e * np.cos(ph); s2.data.foreach_set("co", Q.astype(np.float32).ravel())
    for s_ in (s1, s2): s_.slider_min = -10; s_.slider_max = 10
    for f in range(a - 2, b + 3): g_ = sm(f, a + 3, a + 20); s1.value = g_ * math.cos(w * f / FPS); s2.value = g_ * math.sin(w * f / FPS); s1.keyframe_insert("value", frame=f); s2.keyframe_insert("value", frame=f)


def verts(o): P = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get("co", P); return P.reshape(-1, 3)


def S09(sc, a, b, pv):
    """'Even the ground bends': a road across a plain, with a slow wave of rock running under it."""
    K = sky(sc, sun=(126, 7), jup=(1.5, 14.5), sky_k=.036, jup_k=2.0, sun_lamp=3.6, sun_col=(1, .74, .50), lon=.27, tilt=-16, cloud=.7, cloud_seed=7.7); AMP, k, w = 3.4, 2 * math.pi / 62, 2.9; ev = lambda Y: np.clip((Y - 6) / 26, .12, 1)
    m, g = mat("plain", (.3, .2, .12), .95); p = g.obj(); q = g.n("Mapping", Vector=p, Scale=(.13,) * 3)[0]; q2 = g.n("Mapping", Vector=p, Scale=(.031,) * 3, Rotation=(0, 0, .8))[0]; g.set(Base_Color=g.mix(1.0, g.mix(.5, tex(g, "rocky_terrain_02", "diff", q), tex(g, "rocky_terrain_02", "diff", q2)), (1.0, .78, .58, 1), "MULTIPLY"), Normal=g.bump(tex(g, "rocky_terrain_02", "disp", q), .9, .12))
    f = lambda X, Y: .5 * fbm(X, Y, .05, 4, 5) * np.clip((np.abs(X) - 4) / 8, 0, 1) - .06 * np.clip(1 - (np.abs(X) - 3.0) / .3, 0, 1); o = grid("plain", np.concatenate([np.linspace(-420, -26, 70)[:-1], np.linspace(-26, 26, 220), np.linspace(26, 420, 70)[1:]]), geo_y(-8, 1400, 640, 2.2), f, m); P = verts(o); swell(o, P, None, AMP, k, w, a, b, ev(P[:, 1]))
    m, g = mat("road", (.05, .05, .05), .8); p = g.obj(); s = g.n("SeparateXYZ", _0=p); q = g.n("Mapping", Vector=p, Scale=(.24,) * 3)[0]; wear = g.n("TexNoise", Vector=p, Scale=3.0, Detail=8.0, Roughness=.7)[0]; dash = g.m("MULTIPLY", g.m("LESS_THAN", g.m("ABSOLUTE", s[0]), .075), g.m("LESS_THAN", g.m("FRACT", g.m("DIVIDE", s[1], 9.0)), .42)); side = g.m("LESS_THAN", g.m("ABSOLUTE", g.m("SUBTRACT", g.m("ABSOLUTE", s[0]), 3.15)), .065); pt = g.m("MULTIPLY", g.m("ADD", dash, side, clamp=True), g.n("MapRange", Value=wear, From_Min=.62, From_Max=.50)[0]); g.set(Base_Color=g.mix(pt, g.mix(1.0, tex(g, "asphalt_02", "diff", q), (.62, .60, .60, 1), "MULTIPLY"), (.72, .66, .50, 1)), Roughness=.72, Normal=g.bump(tex(g, "asphalt_02", "disp", q), .8, .02))
    o = grid("road", np.linspace(-3.5, 3.5, 15), geo_y(-8, 1400, 640, 2.2), lambda X, Y: .05 * (1 - (X / 3.5) ** 2) + .008, m); P = verts(o); swell(o, P, None, AMP, k, w, a, b, ev(P[:, 1]))
    wd, g = mat("pole", (.10, .070, .045), .9); wi, _ = mat("wire", (.01, .01, .01), .5); ys = [14 + 34 * i for i in range(14)]
    zt = lambda y, fr: AMP * float(ev(np.array(y))) * sm(fr, a + 3, a + 20) * math.sin(k * y + w * fr / FPS)
    for i, y in enumerate(ys):
        e = empty("pole", (5.2, y, 0)); v, fc = tube([(0, 0, -.6), (0, 0, 7.6)], [.15, .11], 14); mesh("p", v, fc, wd, parent=e); v, fc = tube([(-1.1, -.1, 7.0), (1.1, -.1, 7.0)], .065, 10); mesh("x", v, fc, wd, parent=e)
        for x in (-.95, -.35, .35, .95): v, fc = lathe([(0, .0), (.045, 0), (.05, .06), (.03, .10), (.05, .13), (.02, .18), (0, .18)], 12); q = mesh("ins", v, fc, mat("ceramic", (.35, .20, .13), .2)[0] if not bpy.data.materials.get("ceramic") else bpy.data.materials["ceramic"], parent=e); q.location = (x, -.1, 7.06)
        for fr in range(a - 2, b + 3): h = zt(y, fr); sl = (zt(y + .5, fr) - zt(y - .5, fr)); e.location.z = h; e.rotation_euler = (math.atan(sl) * .9, .02 * math.sin(i * 2.1), 0); e.keyframe_insert("location", index=2, frame=fr); e.keyframe_insert("rotation_euler", frame=fr)
    for x in (-.95, -.35, .35, .95):                              # wires follow the poles: one mesh, two keys like the ground
        L_ = [(5.2 + x, y + 34 * u, 7.24 - 1.3 * 4 * u * (1 - u)) for y in ys[:-1] for u in np.linspace(0, 1, 14, endpoint=False)]; v, fc = tube(L_, .016, 5, cap=False); o = mesh("wire", v, fc, wi); P = np.asarray(v, float); yy = P[:, 1]; i0 = np.clip(((yy - ys[0]) // 34).astype(int), 0, len(ys) - 2); u = np.clip((yy - np.array(ys)[i0]) / 34, 0, 1); A_, B_ = np.array(ys, float)[i0], np.array(ys, float)[i0 + 1]; o.shape_key_add(name="b"); K2 = [o.shape_key_add(name=n_) for n_ in "sc"]
        for kk, fn in zip(K2, (np.sin, np.cos)): Q = P.copy(); Q[:, 2] += AMP * ((1 - u) * ev(A_) * fn(k * A_) + u * ev(B_) * fn(k * B_)); kk.data.foreach_set("co", Q.astype(np.float32).ravel()); kk.slider_min, kk.slider_max = -10, 10
        for fr in range(a - 2, b + 3):
            g_ = sm(fr, a + 3, a + 20)
            for kk, v_ in zip(K2, (math.cos, math.sin)): kk.value = g_ * v_(w * fr / FPS); kk.keyframe_insert("value", frame=fr)
    cz = lambda fr, y: 2.3 + zt(y, fr) * 1.0
    cam(sc, [(fr, (-1.1, -3 + 7 * (fr - a) / max(1, b - a), cz(fr, 6) - .0), aim((-1.1, -3, cz(fr, 6)), 9.6, 1.0)) for fr in range(a, b + 1, 4)] + ([(b, (-1.1, 4, cz(b, 6)), aim((-1.1, 4, cz(b, 6)), 9.6, 1.0))] if (b - a) % 4 else []), 36)


def volcano_z(X, Y, cx=-40.0, cy=1500.0, H=520.0):
    R = np.hypot(X - cx, Y - cy); th = np.arctan2(Y - cy, X - cx); cone = H * np.exp(-(R / 520) ** 1.05) - 170 * np.exp(-(R / 62) ** 4); gul = 46 * (np.abs(fbm(np.cos(th) * 7 + 3, np.sin(th) * 7 + R * .0016, 1.0, 8, 4)) - .4) * np.exp(-((R - 420) / 420) ** 2); return cone + gul + 16 * fbm(X, Y, .010, 3, 6) * np.clip(R / 200, .2, 1) - 40


def S10(sc, a, b, pv):
    """'Old volcanoes wake up.'"""
    K = sky(sc, sun=(120, -3.5), jup=(13, 19), jsun=(.80, -.42, .02), sky_k=.040, jup_k=1.9, night=.006, stars=.05, sun_lamp=0, lon=.60, tilt=-16, jlamp=3.4, dust=1.0); r = np.random.default_rng(3); cx, cy, H = -40.0, 1500.0, 520.0
    m, g = mat("lava_rock", (.02, .018, .018), .9); geo = g.n("NewGeometry")["Position"]; q = g.n("Mapping", Vector=geo, Scale=(.006,) * 3)[0]; s = g.n("SeparateXYZ", _0=geo); dx, dy = g.m("SUBTRACT", s[0], cx), g.m("SUBTRACT", s[1], cy); R = g.m("SQRT", g.m("ADD", g.m("MULTIPLY", dx, dx), g.m("MULTIPLY", dy, dy))); th = g.m("ARCTAN2", dy, dx); t = g.value(0.0); key(t, [(0, 0), (1500, 50.0)]); _lin(m)
    ch = g.n("TexNoise", Vector=g.n("CombineXYZ", X=g.m("MULTIPLY", g.m("COSINE", th), 5.5), Y=g.m("MULTIPLY", g.m("SINE", th), 5.5), Z=g.m("MULTIPLY", R, .0035))[0], Scale=1.4, Detail=4.0, Distortion=.4)[0]; riv = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.m("ABSOLUTE", g.m("SUBTRACT", ch, .5)), From_Min=.026, From_Max=.004)[0]; front = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.m("SUBTRACT", g.m("ADD", 260.0, g.m("MULTIPLY", g.m("SUBTRACT", t, a / 30), 190.0)), R), From_Min=0.0, From_Max=90.0)[0]
    cr = g.n("TexNoise", Vector=g.n("CombineXYZ", X=g.m("MULTIPLY", dx, .05), Y=g.m("MULTIPLY", dy, .05), Z=g.m("MULTIPLY", t, .8))[0], Scale=1.0, Detail=5.0)[0]; hot = g.m("MULTIPLY", g.m("MULTIPLY", riv, front), g.m("ADD", .25, g.m("MULTIPLY", cr, 1.5))); pit = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=R, From_Min=74.0, From_Max=48.0)[0]; em = g.m("ADD", hot, g.m("MULTIPLY", pit, 1.3))
    g.set(Base_Color=g.mix(1.0, tex(g, "volcanic_rock_tiles", "diff", q, True), (.30, .27, .27, 1), "MULTIPLY"), Normal=g.bump(tex(g, "volcanic_rock_tiles", "disp", q, True), 1.0, 9.0), Emission_Color=g.ramp(em, [(0, (.8, .05, .003)), (.6, (1, .20, .012)), (1, (1, .42, .06))]), Emission_Strength=g.m("MULTIPLY", g.m("POWER", em, 1.6), 3.2)); grid("volcano", np.linspace(-1500, 1500, 820), np.linspace(60, 2600, 700), volcano_z, m)
    # ash column: rising, rolling, lit red from below
    vm_ = bpy.data.materials.new("ash"); vm_.node_tree.nodes.clear(); g = NT(vm_); p = g.obj(); s = g.n("SeparateXYZ", _0=p); t = g.value(0.0); key(t, [(0, 0), (1500, 50.0)]); _lin(vm_); z = s[2]; wob = g.n("TexNoise", Vector=g.n("CombineXYZ", X=0.0, Y=0.0, Z=g.m("SUBTRACT", g.m("MULTIPLY", z, .004), g.m("MULTIPLY", t, .25)))[0], Scale=1.0, Detail=2.0)["Color"]; w_ = vm(g, "SCALE", vm(g, "SUBTRACT", wob, (.5, .5, .5)), scale=g.m("MULTIPLY", z, .30)); ws = g.n("SeparateXYZ", _0=w_)
    x, y = g.m("SUBTRACT", g.m("SUBTRACT", s[0], ws[0]), g.m("MULTIPLY", z, -.12)), g.m("SUBTRACT", s[1], ws[1]); rr = g.m("SQRT", g.m("ADD", g.m("MULTIPLY", x, x), g.m("MULTIPLY", y, y))); wid = g.m("ADD", 42.0, g.m("MULTIPLY", g.m("POWER", g.m("MAXIMUM", z, 0.0), 1.12), .145)); fl = g.n("CombineXYZ", X=x, Y=y, Z=g.m("SUBTRACT", z, g.m("MULTIPLY", t, 95.0)))[0]
    n1 = g.n("TexNoise", {"noise_dimensions": "4D"}, Vector=fl, W=g.m("MULTIPLY", t, .30), Scale=.0085, Detail=9.0, Roughness=.60, Distortion=.6)[0]; vo = g.t.nodes.new("ShaderNodeTexVoronoi"); vo.feature = "SMOOTH_F1"; g.put(vo.inputs["Vector"], vm(g, "ADD", fl, vm(g, "SCALE", g.n("TexNoise", Vector=fl, Scale=.02, Detail=4.0)["Color"], scale=40.0))); g.put(vo.inputs["Scale"], .016); bil = g.m("SUBTRACT", 1.0, vo.outputs["Distance"])
    edge = g.m("SUBTRACT", 1.0, g.m("DIVIDE", rr, wid)); d = g.m("MULTIPLY", g.m("SUBTRACT", g.m("ADD", g.m("MULTIPLY", edge, 1.15), g.m("ADD", g.m("MULTIPLY", g.m("SUBTRACT", n1, .5), 1.7), g.m("MULTIPLY", g.m("SUBTRACT", bil, .55), .55))), .22), 2.4, clamp=True); d = g.m("MULTIPLY", d, g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=z, From_Min=1090.0, From_Max=820.0)[0]); gl = g.m("MULTIPLY", g.m("EXPONENT", g.m("DIVIDE", z, -105.0)), g.m("MULTIPLY", d, .0030))
    g.n("OutputMaterial", Volume=g.n("AddShader", _0=g.n("VolumeScatter", Color=(.30, .27, .27, 1), Density=g.m("MULTIPLY", d, .034), Anisotropy=.25)[0], _1=g.n("Emission", Color=(1, .36, .035, 1), Strength=gl)[0])[0]); base_z = H - 150
    v = [(sx * 420, sy * 420, zz) for zz in (0, 1100) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; o = mesh("ash", v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], vm_, smooth=False); o.location = (cx, cy, base_z); vm_.cycles.volume_sampling = "MULTIPLE_IMPORTANCE" if hasattr(vm_.cycles, "volume_sampling") else None
    # lava bombs
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "r069")); n = 3200; me = bpy.data.meshes.new("bombs"); lm, g = mat("bomb", (.1, .02, .01), .8, Emission_Color=(1, .30, .015, 1), Emission_Strength=2.6); ob = link(bpy.data.objects.new("bombs", me)); me.from_pydata([(0, 0, 0)] * n, [], []); vx = np.stack([r.normal(0, 20, n), r.normal(0, 20, n), r.uniform(60, 112, n)], -1); ph, lf = r.random(n), r.uniform(5, 9, n)
    ng = pts_group(lm, 2.0, 3000); ob.modifiers.new("p", "NODES").node_group = ng; me.attributes.new("radius", "FLOAT", "POINT").data.foreach_set("value", (.22 + 2.3 * r.random(n) ** 3.2).astype(np.float32))
    def step(sc_, *_):
        T_ = (sc_.frame_current_final) / FPS; age = ((T_ / lf + ph) % 1) * lf * .8; P = np.stack([cx + vx[:, 0] * age, cy + vx[:, 1] * age, base_z + 20 + vx[:, 2] * age - .5 * 26 * age ** 2], -1); me.vertices.foreach_set("co", P.astype(np.float32).ravel()); me.update()
    bpy.app.handlers.frame_change_post.append(step); step(sc)
    l = bpy.data.lights.new("vent", "POINT"); l.energy = 2.2e6; l.color = (1, .34, .05); l.shadow_soft_size = 45; q = link(bpy.data.objects.new("vent", l)); q.location = (cx, cy, base_z + 130)
    fl_ = bpy.data.lights.new("fill", "SUN"); fl_.energy = 3.2; fl_.color = (.62, .74, 1); fl_.angle = .5; fo_ = link(bpy.data.objects.new("fill", fl_)); fo_.rotation_mode = "QUATERNION"; fo_.rotation_quaternion = direction(150, 38).to_track_quat("Z", "Y")
    # lightning inside the ash
    lg, g = mat("bolt", (0, 0, 0), 1, Emission_Color=(.72, .80, 1, 1)); st = g.value(0.0); g.set(Emission_Strength=st); L = bpy.data.lights.new("flash", "POINT"); L.color = (.7, .8, 1); L.shadow_soft_size = 30; Lo = link(bpy.data.objects.new("flash", L)); Lo.location = (cx + 40, cy - 90, base_z + 430)
    pth = [np.array([cx - 60., cy - 120, base_z + 610])]
    for i in range(26): pth.append(pth[-1] + [r.normal(4.5, 11), r.normal(0, 5), -r.uniform(8, 20)])
    v, f_ = tube(pth, [2.0, .8], 6); bo = mesh("bolt", v, f_, lg); f0 = a + int((b - a) * .42)
    for f_, e in ((a - 1, 0), (f0 - 1, 0), (f0, 1), (f0 + 1, .25), (f0 + 2, .9), (f0 + 5, 0), (b + 2, 0)): st.default_value = 22 * e; st.keyframe_insert("default_value", frame=f_); bo.hide_render = e == 0; bo.keyframe_insert("hide_render", frame=f_); L.energy = 1.3e7 * e; L.keyframe_insert("energy", frame=f_)
    sc.cycles.volume_bounces = 2; sc.cycles.volume_step_rate = 1.0 if not pv else 3.0
    dk, _ = mat("pine", (.010, .014, .011), .9); sp = []
    for _ in range(420): y = 70 + 240 * r.random(); x = r.uniform(-1, 1) * (20 + .45 * y); sp.append((x, y, float(volcano_z(np.array(x), np.array(y)))))
    forest(sp, dk, (7, 13)); z0 = float(volcano_z(np.array(0.), np.array(70.))) + 14; cam(sc, [(a, (0, 0, z0), aim((0, 0, z0), 12.0, 3.2)), (b, (-6, 40, z0 + 3), aim((-6, 40, z0 + 3), 13.2, 2.6))], 40, shake=.0012)


def pts_group(m, scale=1.0, *_):
    """Mesh points -> spheres sized by the 'radius' attribute."""
    ng = bpy.data.node_groups.new("pts", "GeometryNodeTree"); ng.interface.new_socket("G", in_out="INPUT", socket_type="NodeSocketGeometry"); ng.interface.new_socket("G", in_out="OUTPUT", socket_type="NodeSocketGeometry"); N = ng.nodes; I, O = N.new("NodeGroupInput"), N.new("NodeGroupOutput"); mp = N.new("GeometryNodeMeshToPoints"); at = N.new("GeometryNodeInputNamedAttribute"); at.data_type = "FLOAT"; at.inputs[0].default_value = "radius"; sm_ = N.new("GeometryNodeSetMaterial"); sm_.inputs["Material"].default_value = m
    ng.links.new(I.outputs[0], mp.inputs[0]); ng.links.new(at.outputs[0], mp.inputs["Radius"]); ng.links.new(mp.outputs[0], sm_.inputs[0]); ng.links.new(sm_.outputs[0], O.inputs[0]); return ng


def eclipse(sc, a, b, keys, sky_, ring_, **kw):
    """The Sun goes behind Jupiter. keys: [(frame, az, el)]; sky_: [(frame, daylight)]; ring_: [(frame, strength)]."""
    kw = {**dict(sun=(82, 13), jup=(0, 15.5), jup_k=1.1, night=0, stars=.0, sun_lamp=1.6, lon=.60, tilt=-16, sun_disc=900.0, ring=.01, disc=.58, cloud=.55, cloud_col=(1, .60, .40), cloud_seed=9.4, cloud_k=.20), **kw}; K = sky(sc, sky_k=sky_[0][1], sun_keys=keys, **kw); key(K["sky"], sky_); key(K["ring"], ring_); return K


def S11(sc, a, b, pv):
    """The Sun slides in behind the edge and the day goes out like a lamp."""
    f = Fr(CUE.get("slides", a / 30 + 1.5)); hid = f + 8
    keys = [(a - 2, 14.6, 17.6), (hid, 10.2, 16.6), (b + 30, 8.0, 16.2)]; K = eclipse(sc, a, b, keys, [(a, .034), (f - 2, .028), (hid + 4, .0030), (b, .0007)], [(a, .02), (f, .12), (hid + 2, 2.0), (b, 1.5)]); key(K["stars"], [(hid, 0.0), (b, .5)]); key(K["sun"], [(a, 900.0), (hid - 2, 900.0), (hid + 5, 0.0)]); key(K["cloud"], [(hid, .55), (b, .25)])
    wm, wg = water(rough=.05, chop=.4); ocean(wm, 0, near=60, scale=.30, centre=(0, 30)); [(setattr(K["sun_ob"].data, "energy", v), K["sun_ob"].data.keyframe_insert("energy", frame=f_)) for f_, v in ((a, 1.5), (f, 1.2), (hid + 1, 0.0))]
    put("lateral_sea_marker", (-6.2, 46, -1.2), 20, scale=1.0, tilt=(1, 3)); p = (0, 0, 2.6); cam(sc, [(a, p, aim(p, 9.4, 7.0)), (hid, p, aim(p, 9.4, 5.2)), (b, p, aim(p, 9.6, .8))], [(a, 40), (b, 38)])


def S12(sc, a, b, pv):
    """Two hours of this: a black hole in the sky with a burning rim, and one lamp on the beach."""
    K = beach(sc, a, b, sea_z=-.05, jup=(0, 13.4), sky_k=.00085, jup_k=.6, sun_lamp=0, stars=2.4, sun=(4, 8), jsun=(.02, .97, .24), ring=1.7, ring_w=.0055, cloud=.35, cloud_col=(.9, .30, .14), cloud_k=.045, below=(.002, .003, .005)); H = K["dad"].location; L_ = put("vintage_oil_lamp", (H.x - .55, H.y - .25, H.z), 20, height=.42); l = bpy.data.lights.new("flame", "POINT"); l.color = (1, .50, .18); l.shadow_soft_size = .05; o = link(bpy.data.objects.new("flame", l)); o.location = (H.x - .55, H.y - .25, H.z + .24); o.visible_glossy = False
    for f in range(a - 1, b + 3): l.energy = 60 * (1 + .10 * math.sin(f * .9) + .07 * math.sin(f * 2.3)); l.keyframe_insert("energy", frame=f)
    for q in L_.children:
        if "flame" in q.name or "glass" in q.name: q.visible_shadow = False
    fm, _ = mat("flame", (1, .6, .2), 1, Emission_Color=(1, .55, .2, 1), Emission_Strength=40.0); v, f_ = lathe([(0, 0), (.010, .012), (.012, .026), (.006, .046), (0, .060)], 16); q = mesh("fl", v, f_, fm); q.location = (H.x - .55, H.y - .25, H.z + .20)
    area("sheen", (3, 30, 9), (0, 6, .5), 8, 170, (1, .42, .22), glossy=False); p = (0, -10.5, 2.0); p2 = (0, -8.6, 1.9); cam(sc, [(a, p, aim(p, 8.2)), (b, p2, aim(p2, 7.6))], 44)


def S13(sc, a, b, pv):
    """'It wouldn't be our moon, though': our whole world in front of it."""
    S = orb.space(sc, (.92, -.28, .20), stars=.10); orb.jupiter(71.5, (-22, 300, 38), lon=.60, tilt=(6, -16), spin=.0016); orb.earth(S, 6.371, (0, 0, 0), lon=.47, clouds=1.0, spin=-.0012, rot=(8, -18, 0), shine=(-.02, .35, .05))
    cam(sc, [(a, (-6.0, -17.5, 6.4), (-.4, 30, 7.4)), (b, (-2.4, -22.5, 5.6), (-.8, 30, 8.2))], 34)


def S20(sc, a, b, pv):
    """'Jupiter weighs the same as 318 Earths': a brass balance, one planet against a heap."""
    w = lib.world_hdri(sc, lib.A("hdri", "monochrome_studio_02.hdr"), .16, 1.2, .012); D = np.load(lib.A("jup070", "earths.npz"))["P"]; br, g = mat("brass", (.72, .43, .15), .22, 1.0); n = g.n("TexNoise", Vector=g.obj(), Scale=9.0, Detail=7.0)[0]; g.set(Roughness=g.m("ADD", .12, g.m("MULTIPLY", n, .26)), Base_Color=g.mix(n, (.48, .26, .08, 1), (.86, .56, .22, 1))); wd = lib.pbr("walnut", "black_walnut_veneer_01", scale=1.0, coat=.3)
    lib.plane("table", 60, 40, (0, 8, 0), mat=wd, uv_size=9)
    def L(prof, loc=(0, 0, 0), seg=96, m_=br, parent=None): v, f = lathe(prof, seg); o = mesh("br", v, f, m_, parent=parent); o.location = loc; md = o.modifiers.new("b", "BEVEL"); md.width = .015; md.segments = 2; return o
    L([(0, 0), (1.9, 0), (1.9, .12), (1.6, .22), (.9, .34), (.34, .62), (.22, 1.1), (.16, 1.8), (.24, 1.95), (.16, 2.1), (.12, 4.6), (.13, 7.4), (.26, 7.55), (.26, 7.75), (.10, 7.95), (.16, 8.25), (.0, 8.45)], (0, 1.6, 0)); W = 2.42; PZ = 1.35
    B = empty("beam", (0, 1.6, 7.62)); x = np.linspace(-1, 1, 61); v, f = tube([(W * q, 0, .16 * (1 - q * q)) for q in x], lambda u: .06 + .12 * (1 - abs(2 * u - 1)) ** .8, 18, flat=.5); mesh("arm", v, f, br, parent=B); pans = []
    for s in (-1, 1):
        E = empty("pan", (s * W, 1.6, 7.62)); pans.append((s, E)); v, f = lathe([(0, 0), (1.0, .05), (1.75, .28), (2.02, .56), (2.08, .60), (2.02, .63), (1.72, .36), (1.0, .11), (0, .06)], 128); o = mesh("dish", v, f, br, parent=E); o.location.z = PZ - 7.62
        for k in range(3): a_ = 2 * math.pi * k / 3 + .5; v, f = tube([(0, 0, -.05), (2.02 * math.cos(a_), 2.02 * math.sin(a_), PZ - 7.62 + .60)], .018, 8); mesh("chain", v, f, br, parent=E)
        L([(0, .10), (.07, .08), (.09, 0), (.07, -.08), (0, -.10)], (0, 0, 0), 24, br, E)
    J = orb.jupiter(1.30, (0, 0, 0), lon=.60, tilt=(-8, -10), spin=.002, gain=.95); J.data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = .7; J.data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Coat Roughness"].default_value = .05; J.parent = pans[0][1]; J.location = (0, 0, PZ - 7.62 + .06 + 1.225)
    m, g = mat("marble", (.1, .2, .5), .25, Coat_Weight=1.0, Coat_Roughness=.03); N = vm(g, "NORMALIZE", g.obj()); day = orb.tex_ll(g, "8k_earth_daymap.jpg", N); cl = g.n("RGBToBW", Color=orb.tex_ll(g, "8k_earth_clouds.jpg", N, .01))[0]; g.set(Base_Color=g.mix(g.m("MULTIPLY", cl, .9, clamp=True), vm(g, "SCALE", day, scale=1.7), (.9, .92, .95, 1))); p0 = orb.ball("em", 1, (0, 0, -99), m, 40); r = np.random.default_rng(2); rad = float(D[0, 3])
    for q in D: o = link(bpy.data.objects.new("e", p0.data), pans[1][1]); o.location = (q[0], q[1], PZ - 7.62 + q[2]); o.scale = (rad,) * 3; o.rotation_euler = r.uniform(0, 6.28, 3)
    for f in range(a - 2, b + 3):
        t = (f - a) / FPS; th = math.radians(5.5 * math.exp(-1.3 * t) * math.cos(4.2 * t)); B.rotation_euler = (0, th, 0); B.keyframe_insert("rotation_euler", frame=f)
        for s, E in pans: E.location = (s * W * math.cos(th), 1.6, 7.62 - s * W * math.sin(th)); E.keyframe_insert("location", frame=f)
    area("key", (-7, -7, 11), (0, 1.6, 3), 3.5, 1500, (1, .84, .66)); area("rim", (13.5, 9, 9), (0, 1.6, 3), 5, 4200, (.62, .80, 1)); area("front", (3, -11, 4), (1.5, 1.6, 2), 5, 330, (.9, .95, 1))
    cam(sc, [(a, (-2.4, -19.6, 4.7), (-.05, 1.6, 4.55)), (b, (1.9, -18.4, 5.1), (.05, 1.6, 4.35))], 30, focus=[(a, (-3, .8, 2.6)), (b, (2.6, .4, 2.6))], fstop=60)


def orbit_ring(R, m_col=(.55, .75, 1.0), k=1.0, w=.16, seg=720, a0=0, a1=2 * math.pi):
    m = bpy.data.materials.new("orbit"); m.node_tree.nodes.clear(); g = NT(m); g.n("OutputMaterial", Surface=g.n("Emission", Color=(*m_col, 1), Strength=k)[0]); v, f = tube([(R * math.cos(t), R * math.sin(t), 0) for t in np.linspace(a0, a1, seg)], w, 6, cap=False); return mesh("orbit", v, f, m)


def S14(sc, a, b, pv):
    """'We'd be its moon.' To scale: 384,400 km out, one lap every 37 hours."""
    S = orb.space(sc, (-.80, -.52, .30), stars=.16); J = orb.jupiter(71.5, (0, 0, 0), lon=.55, tilt=(0, -3), spin=.004); R = 384.4; e = empty("orb", (0, 0, 0)); th = lambda f: math.radians(-101 + 17 * (f - a) / (b - a)); q = th(a); E, A = orb.earth(S, 6.371, (0, 0, 0), lon=.45, spin=.002, shine=(0, .3, .02), limb=1)
    for o in (E, A):
        for f in (a - 2, (a + b) // 2, b + 2): t = th(f); o.location = (R * math.cos(t), R * math.sin(t), 0); o.keyframe_insert("location", frame=f)
    ring = orbit_ring(R, k=1.1, w=.15); sc.render.motion_blur_shutter = .22; p0 = V((R * math.cos(q), R * math.sin(q), 0)); p1 = V((R * math.cos(th(b)), R * math.sin(th(b)), 0))
    cam(sc, [(a, p0 + V((-9, -30, 8)), p0 + V((6, 60, 10))), (b, p1 + V((-60, -330, 215)), (0, -60, -10))], [(a, 36), (b, 34)])


def S15(sc, a, b, pv):
    """'And that spot's taken': Io swings through where we were."""
    S = orb.space(sc, (-.80, -.52, .30), stars=.16); orb.jupiter(71.5, (0, 0, 0), lon=.58, tilt=(0, -12), spin=.002); R = 421.7; q = math.radians(-92); c = V((R * math.cos(q), R * math.sin(q), 0)); I = orb.io(1.8216, c, lon=.30, spin=.004, glow=0); orbit_ring(R, (1, .80, .42), 1.0, .016, 2400, q - .9, q + .9)
    for f, x in ((a - 3, 4.6), (a + (b - a) * .42, .75), (b + 2, .30)): I.location = c + V((x, -.02 * x * x, 0)); I.keyframe_insert("location", frame=f)
    cam(sc, [(a, c + V((-.6, -15.5, 4.3)), c + V((.3, 0, 1.9))), (b, c + V((-.2, -13.6, 3.9)), c + V((.2, 0, 1.75)))], 48)


def S22(sc, a, b, pv):
    """'Only a bit further away.' Io in front, Earth at the Moon's distance, Jupiter behind: real sizes, real gaps."""
    S = orb.space(sc, (-.80, -.55, .26), stars=.14); orb.jupiter(71.5, (0, 0, 0), lon=.585, tilt=(0, -14), spin=.002); E, A = orb.earth(S, 6.371, (5.4, -384.4, -5.2), lon=.46, spin=.002, shine=(0, .3, .02), limb=1); orb.io(1.8216, (-2.5, -421.7, -4.1), lon=.23, spin=.004, glow=.8)
    cam(sc, [(a, (-1.6, -474, 1.2), (-.2, 0, 1.0)), (b, (1.2, -468, .8), (.2, 0, 1.0))], 50)


def S16(sc, a, b, pv):
    """Io itself, sulphur-yellow, with a plume standing off its edge."""
    S = orb.space(sc, (-.86, -.42, .16), stars=.12); orb.jupiter(71.5, (-34, 400, 112), lon=.60, tilt=(4, -16), spin=.0016); R = 1.8216; orb.io(R, (0, 0, 0), lon=.215, spin=.0035, rot=(6, -8, 0), glow=1.2); orb.fountain((0, 0, 0), R, math.radians(40), math.radians(-14), h=.17, k=.7, eye=(.4, -8.6, .5)); orb.fountain((0, 0, 0), R, math.radians(62), math.radians(-150), h=.13, k=.7, eye=(.4, -8.6, .5))
    cam(sc, [(a, (1.5, -10.2, .4), (.10, 0, 1.75)), ((a + b) // 2, (.5, -8.6, .5), (.10, 0, 1.55)), (b, (.0, -7.4, .7), (-.10, 0, 1.45))], 36)


def S17(sc, a, b, pv):
    """'400 volcanoes': low over the night side, plumes on the skyline."""
    S = orb.space(sc, (.62, .74, .17), stars=.22, sun_e=4.5); orb.jupiter(71.5, (-120, 420, 70), lon=.60, tilt=(4, -16)); R = 1.8216; orb.io(R, (0, 0, 0), lon=.72, spin=.004, glow=26.0, rot=(0, 0, 0)); area("jshine", (-5, -4, 4), (0, 0, 0), 5, 210, (.95, .84, .74), glossy=False)
    for la, lo, h, k in ((58, -78, .17, .8), (49, -112, .11, .7), (52, -52, .13, .7), (60, -140, .20, .6), (40, -98, .07, .7), (44, -66, .08, .7)): orb.fountain((0, 0, 0), R, math.radians(la), math.radians(lo), h=h, k=k, eye=(0, -2.5, .77), sink=.16)
    cam(sc, [(a, (.10, -2.62, .62), (.02, 0, 1.58)), (b, (-.12, -2.36, .92), (-.04, 0, 1.66))], 30)


def io_ground(sc, a, b, cam_y=0, **kw):
    kw = {**dict(sun=(118, 9), jup=(0, 13.4), sky_k=0, jup_k=2.1, stars=.10, sun_lamp=4.2, sun_col=(1, .95, .88), lon=.60, tilt=-16, size=.912, air=.0, below=(.05, .04, .015)), **kw}; K = sky(sc, **kw)
    m, g = mat("sulphur", (.7, .6, .2), .92); p = g.n("NewGeometry"); pos = p["Position"]; nz = g.n("SeparateXYZ", _0=p["Normal"])[2]; q = g.n("Mapping", Vector=pos, Scale=(.11,) * 3)[0]; n1 = g.n("TexNoise", Vector=pos, Scale=.045, Detail=9.0, Roughness=.62, Distortion=.6)[0]; n2 = g.n("TexNoise", Vector=pos, Scale=.35, Detail=8.0, Roughness=.65)[0]; t_ = tex(g, "rock_ground_02", "diff", q, True); lum = g.n("RGBToBW", Color=t_)[0]
    c = g.ramp(g.m("ADD", g.m("MULTIPLY", n1, .8), g.m("MULTIPLY", n2, .2)), [(.30, (.16, .10, .045)), (.42, (.62, .33, .07)), (.50, (.80, .62, .16)), (.58, (.84, .76, .42)), (.70, (.90, .88, .74))]); c = vm(g, "SCALE", c, scale=g.m("ADD", .55, g.m("MULTIPLY", lum, 1.7))); st = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=nz, From_Min=.80, From_Max=.55)[0]; g.set(Base_Color=g.mix(st, c, (.12, .075, .04, 1)), Normal=g.bump(g.m("ADD", tex(g, "rock_ground_02", "disp", q, True), g.m("MULTIPLY", n2, .6)), .9, .16), Emission_Color=c, Emission_Strength=.022); K["mat"] = m, g; return K


def io_z(X, Y): return .22 * fbm(X, Y, .10, 3, 6) * np.clip(np.hypot(X, Y - 7) / 6, .15, 1) + 1.6 * fbm(X, Y, .012, 5, 4) * np.clip((Y - 20) / 60, 0, 1) - .9 * np.clip((Y - 12) / 60, 0, 1)


def io_far(m): return grid("peaks", np.linspace(-900, 900, 700), np.linspace(420, 1500, 420), lambda X, Y: ridged(X, Y, .0032, 14, 7) ** 1.5 * 62 * np.clip((Y - 420) / 260, 0, 1) * (.10 + .90 * np.clip(np.abs(X + 20) / 260, 0, 1) ** 1.4) - 8, m)


def lava_mat(k=1.0):
    m, g = mat("lava", (.012, .010, .010), .55); p = g.n("NewGeometry")["Position"]; t = g.value(0.0); key(t, [(0, 0), (1500, 50.0)]); _lin(m); w = g.n("TexNoise", {"noise_dimensions": "4D"}, Vector=p, W=g.m("MULTIPLY", t, .12), Scale=.16, Detail=5.0)["Color"]; q = vm(g, "ADD", p, vm(g, "SCALE", w, scale=5.0)); e = None
    for sc_, wd in ((.17, .011), (.62, .010)):
        vo = g.t.nodes.new("ShaderNodeTexVoronoi"); vo.voronoi_dimensions = "4D"; vo.feature = "DISTANCE_TO_EDGE"; g.put(vo.inputs["Vector"], q); g.put(vo.inputs["W"], g.m("MULTIPLY", t, .10)); g.put(vo.inputs["Scale"], sc_); x = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=vo.outputs["Distance"], From_Min=wd * 2.2, From_Max=0.0)[0]; e = x if e is None else g.m("MAXIMUM", e, g.m("MULTIPLY", x, .6))
    g.set(Emission_Color=g.ramp(e, [(0, (.6, .02, .002)), (.55, (1, .10, .008)), (1, (1, .34, .05))]), Emission_Strength=g.m("MULTIPLY", g.m("ADD", .035, g.m("MULTIPLY", g.m("POWER", e, 1.8), 4.6 * k)), g.m("MULTIPLY", g.m("POWER", g.m("MULTIPLY", g.n("TexNoise", Vector=q, Scale=.055, Detail=3.0)[0], 1.9), 3.0), 1.15)), Normal=g.bump(g.m("SUBTRACT", g.n("TexNoise", Vector=q, Scale=.55, Detail=9.0, Roughness=.62)[0], g.m("MULTIPLY", e, .5)), 1.0, .9)); return m


def heave(o, P, amp, k, w, tp, y0, a, b, e):
    """The ground lifts from rest (0) to amp at time tp where y = y0, drops again half a period later, and the lift travels. Three shape keys: constant, sine, cosine."""
    ph = k * (P[:, 1] - y0); o.shape_key_add(name="b"); K_ = []
    for nm, q in (("k", np.ones(len(P))), ("c", np.cos(ph)), ("s", np.sin(ph))): s_ = o.shape_key_add(name=nm); Q = P.copy(); Q[:, 2] += .5 * amp * e * q; s_.data.foreach_set("co", Q.astype(np.float32).ravel()); s_.slider_min, s_.slider_max = -10, 10; K_.append(s_)
    for f in range(a - 2, b + 3):
        g_, x = lift_env(f, tp), w * (f / FPS - tp)
        for s_, v in zip(K_, (g_, g_ * math.cos(x), -g_ * math.sin(x))): s_.value = v; s_.keyframe_insert("value", frame=f)


def lift_env(f, tp): return sm(f, (tp - .62) * FPS, (tp - .12) * FPS)


def hride(e, y, amp, k, w, tp, y0, a, b, en):
    z = e.location.z
    for f in range(a - 2, b + 3): e.location.z = z + .5 * amp * en * lift_env(f, tp) * (1 + math.cos(k * (y - y0) + w * (f / FPS - tp))); e.keyframe_insert("location", index=2, frame=f)


def S18(sc, a, b, pv):
    """'Its solid ground moves up and down by 100 metres': still on 'solid ground', up on 'up', down on 'down'. Two spires show it against the skyline."""
    K = io_ground(sc, a, b, jup=(-3, 17.5), sun=(118, 9)); m = K["mat"][0]; A, k, w, tp, y0 = 15.0, 2 * math.pi / 330, 3.6, 37.95, 62.0; rr = lambda X, Y: np.hypot((X - 2) / 1.25, Y - 62) + 1.6 * fbm(X, Y, .06, 21, 5); f = lambda X, Y: io_z(X, Y) + 2.2 * np.exp(-((rr(X, Y) - 26) / 5.0) ** 2) - 5.0 * (lambda t: t * t * (3 - 2 * t))(np.clip((25.5 - rr(X, Y)) / 7.5, 0, 1)); en = lambda y: np.clip((y - 2) / 40, .05, 1)
    o = grid("io", np.concatenate([np.linspace(-420, -60, 80)[:-1], np.linspace(-60, 60, 560), np.linspace(60, 420, 80)[1:]]), np.concatenate([np.linspace(-8, 20, 90)[:-1], np.linspace(20, 110, 520)[:-1], np.geomspace(110, 520, 130)]), f, m); P = verts(o); heave(o, P, A, k, w, tp, y0, a, b, en(P[:, 1])); L_ = grid("lake", np.linspace(-36, 40, 60), np.linspace(32, 92, 60), lambda X, Y: 0 * X - 2.3, lava_mat(1.0)); Q = verts(L_); heave(L_, Q, A, k, w, tp, y0, a, b, en(Q[:, 1])); io_far(m)
    for x, y, h_, ro in ((-17, 106, 23, 20), (-25, 112, 14, 80), (23, 118, 19, 200)): e = put("namaqualand_boulder_05", (x, y, float(f(np.array(float(x)), np.array(float(y)))) - 1.0), ro, height=h_); [setattr(q, "scale", (q.scale[0] * .55, q.scale[1] * .55, q.scale[2])) for q in e.children]; tint_rock(e, m); [setattr(q, "visible_shadow", False) for q in e.children]; hride(e, y, A, k, w, tp, y0, a, b, 1.0)
    for x, y, s, ro in ((-3.2, 9, 1.7, 20), (3.4, 11, 1.2, 100), (-6, 17, 2.6, 200), (7.5, 21, 2.2, 300)): e = put("namaqualand_boulder_05", (x, y, float(f(np.array(float(x)), np.array(float(y)))) - .2), ro, width=s); tint_rock(e, m); hride(e, y, A, k, w, tp, y0, a, b, float(en(y)))
    fnt(sc, (60, 330, 0), a, b, 70); area("lavaglow", (2, 62, 1), (2, 62, 60), 44, 22000, (1, .26, .05), glossy=False); cam(sc, [(a, (-1.0, -4, 24.0), aim((-1.0, -4, 24.0), -6.6, .6)), (b, (.6, 0, 23.0), aim((.6, 0, 23.0), -6.2, .4))], 28)


def tint_rock(e, m):
    for q in e.children: q.data = q.data.copy(); q.data.materials.clear(); q.data.materials.append(m)


def ride(e, y, AMP, k, w, a, b):
    z = e.location.z
    for fr in range(a - 2, b + 3): e.location.z = z + AMP * min(1, max(.05, (y - 2) / 40)) * sm(fr, a + 3, a + 20) * math.sin(k * y + w * fr / FPS); e.keyframe_insert("location", index=2, frame=fr)


def fnt(sc, loc, a, b, H=95.0):
    """A volcanic plume on Io's skyline: tall, blue-white, falling back in an umbrella."""
    e = orb.fountain(V(loc) - V((0, 0, 1000)), 1000, math.pi / 2, 0.0, h=H / 1000, wide=.75, k=.62, col=(.70, .78, 1.0), eye=(0, -4, 6)); return e


def S19(sc, a, b, pv):
    """Someone standing on Io, looking up. Same view as the first frame, so the reel can start again."""
    K = io_ground(sc, a, b); m = K["mat"][0]; grid("io", np.concatenate([np.linspace(-420, -40, 80)[:-1], np.linspace(-40, 40, 420), np.linspace(40, 420, 80)[1:]]), np.concatenate([np.linspace(-20, 14, 460), geo_y(14.2, 520, 300, 2.0)]), io_z, m); io_far(m); fnt(sc, (-72, 420, 0), a, b, 60)
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "r069")); import space as sp69; s = sp69.suit("stand"); r_ = s[0]; z = float(io_z(np.array(-.2), np.array(6.6))); r_.location = (-.30, 6.6, z + .02); r_.rotation_euler = (0, 0, math.radians(180 + 5)); rr = np.random.default_rng(4)
    for i in range(16): x, y = rr.uniform(-7, 7), rr.uniform(-6, 26); e = put("namaqualand_boulder_05", (x if abs(x) > 1.6 else x + 3, y, float(io_z(np.array(x), np.array(y))) - .08), rr.uniform(0, 360), width=rr.uniform(.25, 1.1) * (1 if y < 14 else 2)); tint_rock(e, m)
    lava = grid("crack", np.linspace(3, 60, 40), np.linspace(24, 60, 40), lambda X, Y: 0 * X - .55 - .015 * (Y - 24), lava_mat(.8)); p, t = H0; q = (.0, -17.5, 2.35); cam(sc, [(a, q, aim(q, 2.2)), (a + (b - a) * .55, (0, -15.2, 2.2), aim((0, -15.2, 2.2), 7.6)), (b, p, aim(p, t))], 45)


SAMPLES = {}


def main():
    args = sys.argv[sys.argv.index("--") + 1:]; shot, out = args[0], args[1]; pv = "preview" in args; kw = dict(x.split("=") for x in args[2:] if "=" in x)
    sc = lib.reset(); base(sc, pv); a, b = rng(shot); globals()[shot](sc, a, b - (0 if shot == "S19" else 1), pv)
    if not pv: sc.cycles.samples = int(kw.get("samples", SAMPLES.get(shot, 112)))
    elif "samples" in kw: sc.cycles.samples = int(kw["samples"])
    sc.render.resolution_percentage = int(kw.get("pct", 100)); os.makedirs(out, exist_ok=True); sc.frame_start, sc.frame_end = a, b - 1
    if "still" in kw:
        for f in map(int, kw["still"].split("+")): sc.frame_set(f); sc.render.filepath = os.path.join(out, f"{shot}_{f:04d}.jpg"); bpy.ops.render.render(write_still=True)
        return
    sc.frame_step = int(kw.get("every", 1)); sc.render.filepath = os.path.join(out, f"{shot}_"); bpy.ops.render.render(animation=True)


if __name__ == "__main__": main()
