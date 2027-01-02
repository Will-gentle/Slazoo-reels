"""Reel 066: out of 1,000 baby sea turtles, only one makes it. One function per shot, cut to the words. Metres (a hatchling's shell is 4.5 cm).
blender -b -P r066/shots.py -- S01 <out> [preview pct=30 samples=24 still=20+60 every=6]"""
import json, math, os, sys
sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]
from places import *
sys.path.append(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "r070"))
import orb
from land import _lin
FPS = 30; H = .045; AD = .92
T = {}; _t = 0
for _n, _d in (("S01", 2.4), ("S02", 2.2), ("S03", 1.8), ("S04", 1.6), ("S05", 2.2), ("S06", 2.4), ("S07", 1.9), ("S08", 1.9), ("S09", 2.8), ("S10", 2.8), ("S11", 2.0), ("S12", 1.6), ("S13", 1.5), ("S14", 3.2), ("S15", 2.4), ("S16", 2.0), ("S17", 3.8), ("S18", 2.0), ("S19", 1.6), ("S20", 1.8), ("S21", 3.0), ("S22", 3.2), ("S23", 3.0), ("S24", 2.8)): T[_n] = (round(_t, 3), round(_t + _d, 3)); _t += _d

CUE = {}
_p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "timing.json")
if os.path.exists(_p): _t = json.load(open(_p)); T.update({k: tuple(v) for k, v in _t["T"].items()}); CUE.update(_t["CUE"])
Fr = lambda s: int(round(s * FPS))
def rng(s): return Fr(T[s][0]), Fr(T[s][1])
END = Fr(max(b for a, b in T.values()))
sm = lambda x, a=0.0, b=1.0: (lambda t: t * t * (3 - 2 * t))(max(0.0, min(1.0, (x - a) / (b - a))))
def zf(f): return lambda x, y: float(f(np.array(float(x)), np.array(float(y))))


def post(sc, bloom=.32, threshold=1.2, gain=(1.03, 1.0, .98), lift=(.985, 1.0, 1.02)):
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "r028")); import env; env.post(sc, bloom=bloom, threshold=threshold, gain=gain, lift=lift)


def base(sc, pv, **kw):
    lib.setup_render(sc, samples=112, preview=pv); c = sc.cycles; c.max_bounces = 10; c.transparent_max_bounces = 40; c.sample_clamp_indirect = 4; c.use_light_tree = True; post(sc, **kw); sc.view_settings.exposure = .78


def fit():
    """Skin depth and bump depth are in metres, so shrink them to the size of the animal that wears the material."""
    bpy.context.view_layer.update(); done = set()
    for o in bpy.data.objects:
        if o.type != "MESH": continue
        k = o.matrix_world.to_scale(); k = (k.x + k.y + k.z) / 3; r = o
        while r.parent: r = r.parent
        if r is o: continue
        k = r.scale.x / next((v for q, v in dict(crab=.5, grouper=6, shark=34, heron=1.0).items() if r.name.startswith(q)), 1.0)
        for m in o.data.materials:
            if m is None or m.name in done or not m.node_tree: continue
            done.add(m.name)
            for n in m.node_tree.nodes:
                if n.type == "BSDF_PRINCIPLED": n.inputs["Subsurface Scale"].default_value *= k
                elif n.type == "BUMP": n.inputs["Distance"].default_value *= k


def view(sc, keys, lens=35, focus=None, fstop=5.6, roll=(), shake=0.0):
    c = cam(sc, keys, lens, focus=focus, fstop=fstop * 50, roll=roll, shake=shake); c.data.clip_start = .002; sc.render.motion_blur_shutter = .32; return c


# ------------------------------------------------------------------------------------------------ S01 to S09: the beach
WARM = (1.0, .66, .36); COOL = (.50, .72, 1.0); NEST = (0.0, -9.0)
def spray_sand(c, n, v, a, seed=1, f=None, size=(.00018, .00056), g_=3.2, dur=40, sp=.016, spread=.30):
    """Kicked-up sand: grains on real arcs, baked as one mesh with a shape key every other frame."""
    r = np.random.default_rng(seed); P0 = np.array(c) + r.normal(0, 1, (n, 3)) * [sp, sp, .003]; an = r.uniform(0, 2 * np.pi, n); q_ = np.abs(r.normal(0, 1, n)); W = np.stack([np.cos(an) * q_ * v[0], np.sin(an) * q_ * v[0] + v[2], np.abs(r.normal(v[1], v[1] * .45, n))], -1); t0 = r.uniform(0, spread, n) ** 1.0; R = np.exp(r.uniform(np.log(size[0]), np.log(size[1]), n)); ok, tri = ICO[0][None] * r.uniform(.6, 1.2, (n, 12, 1)), ICO[1]; gz = f(P0[:, 0], P0[:, 1]) if f else np.full(n, c[2])
    def at_(t): u = np.clip(t - t0, 0, None)[:, None]; P = P0 + W * u - np.array([0, 0, .5 * g_]) * u ** 2; z = f(P[:, 0], P[:, 1]) if f else gz - 9; P[:, 2] = np.maximum(P[:, 2], z + R * .4); P[u[:, 0] <= 0, 2] = gz[u[:, 0] <= 0] - (.02 if f else 60); return (P[:, None] + ok * R[:, None, None]).reshape(-1, 3)
    if "loose" in bpy.data.materials: m = bpy.data.materials["loose"]
    else: m, g = mat("loose", (.6, .5, .38), .55); g.set(Base_Color=g.ramp(at(g, "rn")["Fac"], [(0, (.10, .07, .05)), (.12, (.40, .27, .17)), (.5, (.66, .52, .37)), (.82, (.62, .50, .36)), (1, (.74, .66, .54))]))
    o = fastmesh("grains", at_(0), (tri[None] + 12 * np.arange(n)[:, None, None]).reshape(-1, 3), m); attrs(o, rn=np.repeat(r.random(n), 12)); o.shape_key_add(name="b"); fs = list(range(0, dur + 1, 2))
    for q in fs: k_ = o.shape_key_add(name=f"t{q}"); k_.data.foreach_set("co", at_(q / 30).astype(np.float32).ravel())
    for q in fs:
        k_ = o.data.shape_keys.key_blocks[f"t{q}"]
        for fr, v_ in ((a + q - 2, 0), (a + q, 1), (a + q + 2, 0 if q != fs[-1] else 1)): k_.value = v_; k_.keyframe_insert("value", frame=fr)
    for fc in [fc for la in o.data.shape_keys.animation_data.action.layers for st in la.strips for cb in st.channelbags for fc in cb.fcurves]:
        for kp in fc.keyframe_points: kp.interpolation = "LINEAR"
    return o


def nest_view(f):
    """The first and the last picture of the film are this one: still sand where the nest is."""
    z = float(f(np.array(NEST[0]), np.array(NEST[1]))); return V((.012, NEST[1] + .225, z + .062)), V((.0, NEST[1] - .01, z + .034))


def emerge(Tn, f, a, x, y, yaw, t0, dur=16, size=H, run=.16, ph=0.0, tilt=58, end=200):
    """Push up through the sand, tip over the rim and go."""
    F = np.arange(a - 2, end + 1); z = zf(f); crawl(Tn, F, 3.0, ph); r = Tn["root"]; d = V((-math.sin(math.radians(yaw)), math.cos(math.radians(yaw)), 0))
    for fr in F:
        u = sm(fr, t0, t0 + dur); go = max(0.0, (fr - t0 - dur * .62) / 30) * run * (1 if fr > t0 + dur * .62 else 0); px, py = x + d.x * go, y + d.y * go; hz = z(px, py); r.location = (px, py, hz + size * (-1.35 + 1.48 * u) + size * .16 * math.sin(math.pi * u)); pitch = tilt * (1 - sm(fr, t0 + dur * .45, t0 + dur * 1.35)); wr = 7 * math.sin(fr * .9 + ph) * (1 - sm(fr, t0 + dur, t0 + dur * 1.5)); r.rotation_euler = (math.radians(pitch), math.radians(wr), math.radians(yaw)); r.keyframe_insert("location", frame=fr); r.keyframe_insert("rotation_euler", frame=fr)


def landward(sc, **kw): return night(sc, **{**dict(moon=(2, 11), warm=.75, lampc=WARM, lamp=1.5, stars=14, fill=.15, cloud=.15), **kw})
def seaward(sc, **kw): return night(sc, **{**dict(moon=(3, 9), warm=.8, lampc=WARM, lamp=2.4, lampg=False, stars=6, fill=.35, cloud=.3, moon_k=.75, size=1.7, glow=1.2), **kw})


def S01(sc, a, b, pv):
    """Still sand under the stars. It bulges, and she bursts out at the lens, with her brothers and sisters behind her."""
    landward(sc); f, g = beach(sc, NEST[0], NEST[1], near=(.42, .55), res=(520, 680)); litter(f, (NEST[0], NEST[1] + .04), .30, .42, 22000); dune_grass(f); build("hero", wet=.12, sandy=.7); build("low", wet=.3, sandy=.6)
    c, t = nest_view(f); z = zf(f); h = spawn("hero", size=H); emerge(h, f, a, NEST[0], NEST[1], 6, a - 6, 12, ph=.6, end=b + 2, run=.078); r = np.random.default_rng(4)
    for i, (x, y, yaw, t0) in enumerate(((-.052, -.035, 14, 13), (.050, -.045, -12, 18), (-.006, -.085, 3, 25), (-.095, -.09, 24, 27), (.095, -.11, -20, 31), (.02, -.15, 6, 37), (-.055, -.16, 8, 41), (.06, -.17, -8, 45))): q = spawn("hero" if i < 2 else "low", size=H * r.uniform(.94, 1.05)); emerge(q, f, a, NEST[0] + x, NEST[1] + y, yaw, a + t0, 15, ph=i * 1.3, end=b + 2)
    for (x, y, n, t0, s) in ((0, .008, 16000, -5, 1), (-.052, -.03, 3000, 12, 2), (.05, -.04, 3000, 17, 3), (0, -.08, 1500, 24, 4)): spray_sand((NEST[0] + x, NEST[1] + y, z(*NEST)), n, (.085, .40 if s == 1 else .30, .05), a + t0, s, f)
    zz = z(*NEST); area("glow", (.30, NEST[1] + .60, .28 + zz), (NEST[0], NEST[1] + .05, zz), .30, 2.6, WARM); area("rim", (-.35, NEST[1] - .55, .55 + zz), (NEST[0], NEST[1], zz), .5, 3.0, COOL)
    for fr in range(a + 8, b + 3): h["neck"].rotation_euler = (math.radians(9 + 9 * sm(fr, a + 8, a + 20) + 3 * math.sin(fr * .5)), 0, math.radians(-30 * sm(fr, a + 12, a + 30) + 3 * math.sin(fr * .4))); h["neck"].keyframe_insert("rotation_euler", frame=fr)
    e = empty("fp"); e.parent = h["neck"]; e.location = (0, .30, .08); n = b - a; hz = lambda y: z(0, y); view(sc, [(a, c, t), (a + 6, c, t), (a + n * .45, V((.006, NEST[1] + .225, hz(NEST[1] + .2) + .030)), V((-.006, NEST[1] + .04, zz + .026))), (a + n * .75, V((-.002, NEST[1] + .238, hz(NEST[1] + .2) + .016)), V((-.011, NEST[1] + .09, zz + .019))), (b, V((-.006, NEST[1] + .262, hz(NEST[1] + .256) + .013)), V((-.014, NEST[1] + .14, zz + .015)))], [(a, 32), (a + n * .4, 35), (b, 46)], focus=e, fstop=2.4, shake=.006, roll={a: 0, a + 6: 0, a + 12: 2.5, a + 18: -1.5, b: 1}); sc.render.motion_blur_shutter = .14; area("face", (.07, NEST[1] + .36, zz + .10), (0, NEST[1] + .10, zz + .01), .10, .12, (1.0, .86, .68))


def crowd(f, n, xr, yr, a, b, seed=1, speed=(.10, .22), size=H * 1.0, yaws=7, kind="low"):
    """Many hatchlings running for the sea."""
    r = np.random.default_rng(seed); z = zf(f); F = np.arange(a - 2, b + 3, 1 if b - a < 75 else 2); out = []
    for i in range(n): x0, y0 = r.uniform(*xr), r.uniform(*yr); v = r.uniform(*speed); yw = r.normal(0, yaws); wob = r.uniform(.5, 1.5); p0 = r.uniform(0, 6); t_ = spawn(kind, size=size * r.uniform(.92, 1.08), keys=False); d = (-math.sin(math.radians(yw)), math.cos(math.radians(yw))); crawl(t_, F, r.uniform(2.4, 3.3), p0, path=lambda fr, x0=x0, y0=y0, v=v, yw=yw, d=d, wob=wob, p0=p0: (x0 + d[0] * v * (fr - a) / 30, y0 + d[1] * v * (fr - a) / 30, yw + 4 * wob * math.sin(fr * .12 + p0)), zfn=z); out.append(t_)
    return out


def hero_run(f, a, b, x0, y0, v=.17, yaw=0, seed=0, size=H, kind="hero", rate=2.7, ph=.4):
    h = spawn(kind, size=size); z = zf(f); d = (-math.sin(math.radians(yaw)), math.cos(math.radians(yaw))); P = lambda fr: (x0 + d[0] * v * (fr - a) / 30, y0 + d[1] * v * (fr - a) / 30); crawl(h, np.arange(a - 2, b + 3), rate, ph, path=lambda fr: (*P(fr), yaw + 3.5 * math.sin(fr * .16 + seed)), zfn=z); return h, P, z


def S02(sc, a, b, pv):
    """Crane up: from sand level right behind her, up and back until there are hundreds of them, and a golden Moon on the sea."""
    seaward(sc); f, g = beach(sc, 0, -6.4, near=(2.0, 3.6), res=(620, 1000), tr=dict(n=26, w=.15, seed=3), wet_y=-1.5); surf(scale=.10); breaker(1.5, .55, .30, a=a, b=b, seed=2); breaker(5.5, .6, .45, a=a, b=b, seed=6); build("low", wet=.5, sandy=.35); build("hero", wet=.5, sandy=.4)
    crowd(f, 260, (-1.5, 1.5), (-9.1, -1.2), a, b, 5, (.16, .30), size=H * 1.1, yaws=8); h, P, z = hero_run(f, a, b, 0, -9.0, .20, 0); litter(f, (0, -9.05), .22, .3, 4000)
    z0 = z(0, -9); n = b - a; area("kick", (-.35, -9.5, z0 + .45), (0, -8.9, z0), .2, 1.1, COOL); area("rimw", (.30, -8.45, z0 + .22), (0, -8.95, z0), .15, 1.0, WARM); [(setattr(bpy.data.lights[q], "energy", e_ * (1 - sm(f_, a + n * .22, a + n * .52))), bpy.data.lights[q].keyframe_insert("energy", frame=f_)) for q, e_ in (("kick", 1.1), ("rimw", 1.0)) for f_ in range(a - 1, b + 2, 2)]; view(sc, [(a, (.03, -9.155, z0 + .038), (.0, -8.85, z0 + .030)), (a + n * .30, (.02, -9.16, z0 + .075), (.0, -8.7, z0 + .030)), (a + n * .68, (.0, -9.55, z0 + .62), (.0, -7.0, z0 - .05)), (b, (.0, -10.1, z0 + 1.25), (.0, -5.0, .46))], [(a, 26), (b, 24)], focus=h["root"], fstop=3.0, roll={a: -5, a + n * .5: 1, b: 0})


def S03(sc, a, b, pv):
    """The camera is strapped to her shell: her head bobbing in front, the glow ahead, others racing beside her."""
    seaward(sc, moon=(2, 7)); f, g = beach(sc, 0, -6.2, near=(.55, .8), res=(480, 760), tr=dict(n=8, w=.15, seed=8)); litter(f, (0, -6.1), .5, .9, 12000); surf(scale=.10); breaker(1.2, .5, .26, a=a, b=b, seed=2); build("hero", wet=.6, sandy=.55); build("low", wet=.5, sandy=.5); h, P, z = hero_run(f, a, b, 0, -6.4, .26, 0, rate=3.1); r = np.random.default_rng(3)
    for x, y, v in ((-.075, -6.28, .25), (.085, -6.22, .23), (-.13, -6.10, .24), (.16, -6.02, .22), (.03, -6.05, .24), (-.05, -5.9, .22), (.24, -5.8, .2), (-.26, -5.85, .2), (.10, -5.7, .2), (-.14, -5.6, .2)): hero_run(f, a, b, x, y, v, r.normal(0, 4), r.uniform(0, 6), kind="low", rate=2.9, ph=r.uniform(0, 6))
    for i in range(6): fr = a + i * 9 - 4; x, y = P(fr); s = 1 if i % 2 else -1; spray_sand((x + s * .032, y + .012, z(x, y)), 700, (.05, .17, -.06), fr, 20 + i, f, dur=18, sp=.006, spread=.1)
    area("kick", (.35, -6.8, .95), (0, -6.25, .35), .3, 4.5, COOL); area("rimw", (-.4, -5.3, .75), (0, -6.2, .35), .3, 2.0, WARM); c = sc.camera = link(bpy.data.objects.new("cam", bpy.data.cameras.new("cam")), h["body"]); d = c.data; d.sensor_width = 36; d.sensor_fit = "VERTICAL"; d.lens = 21; d.clip_start = .002; d.clip_end = 5000; c.location = (.16, -1.35, 1.05); c.rotation_mode = "QUATERNION"; c.rotation_quaternion = (V((0, .9, .12)) - c.location).to_track_quat("-Z", "Y"); d.dof.use_dof = True; d.dof.focus_object = h["neck"]; d.dof.aperture_fstop = 45; sc.render.motion_blur_shutter = .32


def S04(sc, a, b, pv):
    """Up through the ground: the camera rises through the sand beside them as they dig, and breaks out into the night."""
    landward(sc, moon=(-30, 14)); zc = beach_h(np.array(0.), np.array(-9.)) ; f0 = lambda X, Y: beach_h(np.asarray(X, float), np.asarray(Y, float)); yc = -9.0; z0 = float(zc)
    m, g = grain_sand(-.9, name="cutsand", k=.9, wall=True); mt, gt = grain_sand(-.9, name="topsand")
    xs = np.linspace(-.34, .34, 420); zs = np.linspace(-.52, 0, 340); X, Z = np.meshgrid(xs, zs); top = f0(X, X * 0 + yc); w = .052 + .030 * np.exp(-((Z + .40) / .10) ** 2) + .010 * np.sin(Z * 31) + .008 * fbm(X * 0, Z, 9, 3, 3); hol = np.clip(1 - (np.abs(X + .012 * np.sin(Z * 14)) / w) ** 2, 0, 1) ** .5 * np.clip((Z + .50) / .03, 0, 1) * (.55 + .45 * np.clip(-Z / .05, 0, 1)); D = .075 * hol + .006 * fbm(X, Z, 9, 4, 5) + .0035 * fbm(X, Z, 45, 5, 4) + .004 * np.sin((Z + .03 * fbm(X, Z, 3, 8, 3)) * 130) * (1 - hol); Y = yc + D; i = np.arange(X.size).reshape(X.shape); cut = fastmesh("cut", np.stack([X, Y, top + Z], -1).reshape(-1, 3), np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4), m)
    ys = np.concatenate([np.linspace(0, .5, 260), np.linspace(.5, 9, 60)[1:]]); xx = np.concatenate([np.linspace(-14, -.34, 50)[:-1], np.linspace(-.34, .34, 300), np.linspace(.34, 14, 50)[1:]]); X2, Y2 = np.meshgrid(xx, ys); Yt = yc + Y2 + np.interp(X2, xs, D[-1]) * np.exp(-Y2 / .05); i = np.arange(X2.size).reshape(X2.shape); fastmesh("top", np.stack([X2, Yt, f0(X2, Yt)], -1).reshape(-1, 3), np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4), mt)
    build("hero", wet=.3, sandy=.95); r = np.random.default_rng(6); n = b - a; F = np.arange(a - 2, b + 3)
    for q, (x, zz, rl) in enumerate(((-.018, -.44, 20), (.030, -.385, -25), (-.022, -.325, 8), (.018, -.262, -14), (-.012, -.200, 24), (.016, -.138, -8), (-.008, -.072, 10), (.0, -.008, -4))):
        t_ = spawn("hero", size=H); crawl(t_, F, 3.0 + .3 * r.random(), r.uniform(0, 6), k=1.15); rt = t_["root"]
        for fr in F: u = (fr - a) / n; rt.location = (x + .004 * math.sin(fr * .5 + q), yc + .030 - .004 * math.sin(fr * .3), z0 + zz + .030 * u + .004 * math.sin(fr * .62 + q * 2)); rt.rotation_euler = (math.radians(84 + 5 * math.sin(fr * .5 + q)), math.radians(rl + 8 * math.sin(fr * .42 + q)), math.radians(0)); rt.keyframe_insert("location", frame=fr); rt.keyframe_insert("rotation_euler", frame=fr)
        if q < 7: spray_sand((x, yc + .018, z0 + zz + .03), 700, (.02, .02, -.03), a - 6, 30 + q, None, g_=1.1, dur=54, sp=.02, spread=1.5)
    spray_sand((0, yc + .03, z0), 2500, (.08, .34, .0), a + int(n * .60), 50, None, dur=24)
    e = empty("tr"); [(setattr(e, "location", (0, yc + .01, z0 - .46 + .62 * sm(fr, a - 6, b) )), e.keyframe_insert("location", frame=fr)) for fr in (a, (a + b) // 2, b)]; area("warm", (.26, yc - .12, z0 - .30), (0, yc, z0 - .25), .10, 1.7, WARM, size_y=.5); area("cool", (-.22, yc - .20, z0 - .1), (0, yc, z0 - .2), .12, 1.4, COOL, size_y=.6)
    view(sc, [(a, (.05, yc - .225, z0 - .43), (.0, yc + .03, z0 - .40)), (a + n * .5, (-.03, yc - .215, z0 - .17), (.0, yc + .03, z0 - .13)), (b, (.02, yc - .20, z0 + .085), (.0, yc + .05, z0 + .100))], 30, focus=[(a, (0, yc + .02, z0 - .4)), (b, (0, yc + .02, z0))], fstop=.9, roll={a: -7, a + n * .5: 5, b: 0}); sc.render.motion_blur_shutter = .12


def S05(sc, a, b, pv):
    """A dolly zoom behind her: she stays the same size while the Moon and its path on the sea swell up in front of her."""
    seaward(sc, moon=(.10, 3.3), stars=3.0, glow=1.3, moon_k=.48, size=2.5, cloud=.15); sc.view_settings.exposure = .62; f, g = beach(sc, 0, -4.2, near=(.9, 1.6), res=(460, 900), tr=dict(n=12, w=.15, seed=5), wet_y=-1.2); litter(f, (0, -4.9), .4, .9, 9000); surf(scale=.10); breaker(1.6, .5, .30, a=a, b=b, seed=2); breaker(4.5, .6, .36, a=a, b=b, seed=6); build("hero", wet=.5, sandy=.45); build("low", wet=.5, sandy=.4); crowd(f, 60, (-.8, .8), (-4.5, -1.3), a, b, 8, (.14, .26)); h, P, z = hero_run(f, a, b, 0, -4.95, .20, 0); n = b - a; K, L = [], []
    for k in range(0, n + 1, 4): u = sm(k, 0, n); ln = 17 * (110 / 17) ** u; d = .135 * ln / 17; x, y = P(a + k); gz = z(0, y); K.append((a + k, (.012 * (1 - u), y - d, max(gz + .034 - .012 * u, z(0, y - d) + .020)), (0, y + .02, gz + .026 + .037 * u))); L.append((a + k, ln))
    K[-1] = (b, *K[-1][1:]); L[-1] = (b, L[-1][1]); area("rim", (-.5, -5.6, 1.0), (0, -4.7, .26), .4, 9.0, COOL); area("rimw", (.5, -3.9, .75), (0, -4.7, .26), .3, 3.5, WARM); view(sc, K, L, focus=h["root"], fstop=4.0)


def S06(sc, a, b, pv):
    """From inside a ghost crab's burrow: one runs past the mouth of it, claws close on it, and it is pulled in towards us."""
    seaward(sc, moon=(10, 9), stars=2.0); f, g = beach(sc, 0, -8.5, near=(.5, .6), res=(480, 600)); build("hero", wet=.5, sandy=.5); z = zf(f); y0 = -9.0; z0 = z(0, y0); n = b - a
    sc.view_settings.exposure = 1.0; m, g2 = grain_sand(-.9, name="tunnel", k=.9); s = np.linspace(0, 1, 90); th = np.linspace(0, 2 * np.pi, 120, endpoint=False); S_, TH = np.meshgrid(s, th, indexing="ij"); R = (.060 + .016 * (1 - S_)) * (1 + .10 * fbm(TH * .8 + 9, S_ * 4, 1.1, 5, 4) + .03 * fbm(TH * 3, S_ * 14, 1.6, 6, 4)) + .035 * np.clip((S_ - .88) / .12, 0, 1) ** 2; X = np.cos(TH) * R * 1.12; Z = z0 + .034 + np.sin(TH) * R * .82; Y = y0 - .36 + S_ * .36; i = np.arange(X.size).reshape(X.shape); i = np.concatenate([i, i[:, :1]], 1); fastmesh("tunnel", np.stack([X, Y, Z], -1).reshape(-1, 3), np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4), m)
    wall = np.linspace(.09, 3, 30); W, T2 = np.meshgrid(wall, th, indexing="ij"); fastmesh("bank", np.stack([np.cos(T2) * W, y0 - .002 - (W - .09) * .15, z0 + .034 + np.sin(T2) * W], -1).reshape(-1, 3), np.stack([i[:29, :-1], i[:29, 1:], i[1:30, 1:], i[1:30, :-1]], -1).reshape(-1, 4), m)
    F = np.arange(a - 2, b + 3); gr = a + n * .42; end_ = y0 - .150; h = spawn("hero", size=H); ease_ = lambda fr: sm(fr, gr + 3, b + n * .10)
    def vp(fr): p = ease_(fr); return (.095 - .088 * sm(fr, a - 8, gr), y0 + .048 - .030 * sm(fr, a, gr) + (end_ - y0 - .018) * p, 66 - 30 * p + (9 * math.sin(fr * 1.5) if fr > gr else 0))
    crawl(h, F, 3.4, .4, path=vp, zfn=lambda x, y: z(x, max(y, y0 + .002)), k=1.25)
    c = crab((0, 0, 0), -90, .050); cx = lambda fr: -.066 - .030 * (1 - sm(fr, a + n * .10, gr - 2)); crab_walk(c, F, 3.8, 0, path=lambda fr: (cx(fr) + .018 * ease_(fr), y0 - .020 * (1 - sm(fr, a + n * .12, gr)) + .030 + (end_ - y0 - .018) * ease_(fr), -90 + 10 * ease_(fr)), zfn=lambda x, y: z0 - .010, grab=lambda fr: .1 + .9 * sm(fr, gr - 7, gr))
    spray_sand((.005, y0 + .02, z0), 1800, (.05, .15, -.08), int(gr) - 1, 7, None, dur=24); area("out", (.16, y0 + .30, z0 + .17), (.0, y0 + .02, z0), .10, .55, WARM); area("in", (.055, y0 - .235, z0 + .082), (-.01, y0 - .07, z0 + .015), .035, .060, (1.0, .80, .58)); area("in2", (-.05, y0 - .25, z0 + .085), (-.02, y0 - .05, z0 + .02), .03, .020, COOL)
    view(sc, [(a, (.010, y0 - .215, z0 + .052), (.0, y0 + .05, z0 + .030)), (gr, (.006, y0 - .205, z0 + .050), (-.006, y0 + .03, z0 + .022)), (b, (.012, y0 - .290, z0 + .056), (-.010, y0 - .10, z0 + .020))], 21, focus=h["root"], fstop=1.6, shake=.008, roll={a: 3, gr: -2, b: -7})


def S07(sc, a, b, pv):
    """A heron's foot comes down beside them. The camera whips up its leg to the eye, and the bill comes down at us."""
    seaward(sc, moon=(1.0, 33), stars=8, size=3.6, moon_k=.6, lamp=1.4); f, g = beach(sc, 0, -6.6, near=(.55, .8), res=(480, 680)); litter(f, (0, -6.75), .4, .5, 9000); surf(scale=.10); breaker(1.4, .5, .3, a=a, b=b, seed=2); build("hero", wet=.5, sandy=.5); build("low"); z = zf(f); n = b - a; h, P, _ = hero_run(f, a, b, -.03, -6.86, .15, 0); hero_run(f, a, b, .10, -6.60, .15, 6, kind="low"); hero_run(f, a, b, -.16, -6.45, .15, -6, kind="low", ph=2)
    H_ = heron((.02, -6.37, z(.02, -6.37)), 170, .25); st = a + int(n * .66); heron_pose(H_, [(a, dict(rest=1)), (a + int(n * .30), dict(rest=1)), (st - 9, dict(aim=1)), (st, dict(aim=1)), (st + 4, dict(strike=1)), (b, dict(strike=1))]); r = H_["root"]; z1 = r.location.z
    for fr, dz, dy, px in ((a, .05, .05, 6), (a + 5, 0, 0, 0), (b, 0, 0, 0)): r.location = (.02, -6.37 + dy, z1 + dz); r.rotation_euler.x = math.radians(px); r.keyframe_insert("location", frame=fr); r.keyframe_insert("rotation_euler", index=0, frame=fr)
    H2 = heron((-.75, -5.3, z(-.75, -5.3)), 60, .25); heron_pose(H2, [(a, dict(rest=1)), (a + 20, dict(aim=1)), (a + 24, dict(strike=1)), (a + 34, dict(rest=1))]); H3 = heron((.9, -4.6, z(.9, -4.6)), -40, .25); heron_pose(H3, [(a, dict(aim=1)), (b, dict(rest=1))])
    for x in (-.01, .05): spray_sand((x, -6.37, z(x, -6.37)), 1500, (.07, .12, -.05), a + 4, 61, f, dur=20)
    area("rim", (.8, -5.4, 1.1), (0, -6.4, .6), .5, 9.0, WARM); area("cool", (-1.0, -6.0, .9), (0, -6.4, .5), .5, 2.6, COOL); area("front", (-.4, -7.6, .5), (0, -6.5, .4), .5, .28, COOL); zz = z(0, -6.9); view(sc, [(a, (.05, -6.985, zz + .030), (.0, -6.6, zz + .050)), (a + n * .22, (.05, -6.97, zz + .030), (.0, -6.6, zz + .055)), (a + n * .42, (.045, -6.96, zz + .034), (.02, -6.45, zz + .46)), (st, (.04, -6.95, zz + .040), (.02, -6.5, zz + .42)), (b, (.035, -6.96, zz + .036), (.0, -6.72, zz + .075))], 20, focus=H_["head"], fstop=.9, roll={a: -10, a + n * .4: 8, b: -4}, shake=.01)


def S08(sc, a, b, pv):
    """Straight down, turning: long moon shadows, tracks, crabs and herons working through them."""
    seaward(sc, moon=(-38, 15), lamp=3.0, fill=.5); f, g = beach(sc, 0, -6.0, near=(1.1, 1.8), res=(640, 1040), tr=dict(n=22, w=.11, seed=3), wet_y=-4.3); surf(scale=.1); build("low", wet=.5, sandy=.35); crowd(f, 90, (-1.0, 1.0), (-7.9, -4.2), a, b, 15, (.14, .26), yaws=14); z = zf(f); n = b - a; F = np.arange(a - 2, b + 3); r = np.random.default_rng(8)
    for x, y, yw, s0 in ((.42, -6.1, 200, 20), (-.52, -5.5, 150, 6), (.1, -7.2, 240, 30), (-.2, -4.9, 190, 36)):
        H_ = heron((x, y, z(x, y)), yw, .25); heron_pose(H_, [(a, dict(rest=1)), (a + s0 - 8, dict(aim=1)), (a + s0, dict(aim=1)), (a + s0 + 4, dict(strike=1)), (a + s0 + 9, dict(strike=1)), (a + s0 + 18, dict(rest=1))])
    for i in range(7): x, y = r.uniform(-.7, .7), r.uniform(-7.2, -4.7); an = r.uniform(0, 360); c = crab((0, 0, 0), 0, .052); crab_walk(c, F, 4.0, r.uniform(0, 6), path=lambda fr, x=x, y=y, an=an: (x + math.cos(math.radians(an)) * .34 * (fr - a) / 30, y + math.sin(math.radians(an)) * .34 * (fr - a) / 30, an), zfn=z)
    view(sc, [(a, (0, -6.15, 3.05), (0, -6.12, .3)), (b, (.05, -5.9, 1.75), (.05, -5.87, .3))], 30, focus=None, roll={a: -28, b: 34})


def S09(sc, a, b, pv):
    """Wet sand, a wall of water coming, and she runs straight at it. It takes her, and then us."""
    seaward(sc, moon=(2, 8), stars=1.2, glow=1.6, moon_k=.8); f, g = beach(sc, 0, -.9, near=(.6, .9), res=(420, 640), wet_y=-2.2, tr=dict(n=6, w=.15, seed=9), rough=.3); surf(scale=.08); build("hero", wet=1.0, sandy=.1); build("low", wet=1, sandy=.1); h, P, z = hero_run(f, a, b, 0, -1.12, .19, 0, rate=3.0); [hero_run(f, a, b, x, y, .18, yw, 1, kind="low", ph=x * 20) for x, y, yw in ((-.13, -.95, 3), (.17, -.86, -4), (.08, -.60, 2), (-.3, -.55, 0), (.34, -.45, 0), (-.06, -.4, 0))]; n = b - a; breaker(2.05, 2.38 / (n / 30), .52, a=a, b=b, seed=4, foamy=.9, glow=1.0, curl=.9); breaker(6.0, .8, .4, a=a, b=b, seed=6); zz = z(0, -1.1)
    r = np.random.default_rng(5); area("cool", (-.5, -1.9, .8), (0, -1, .1), .5, 5.0, COOL); area("warm", (.5, .6, .5), (0, -1, .1), .3, 2.5, WARM); x1, y1 = P(b); view(sc, [(a, (.045, -1.29, zz + .030), (0, -1.0, zz + .036)), (b, (.02, y1 - .20, z(0, y1 - .2) + .034), (0, y1 + .15, z(0, y1) + .055))], [(a, 24), (b, 20)], focus=h["root"], fstop=1.1, shake=.012, roll={a: 3, b: -4})


# ------------------------------------------------------------------------------------------------ S10 to S16: under water
DUSK = dict(deep=(.0010, .0075, .020), mid=(.006, .060, .115), top=(.035, .20, .29))
def under_post(sc): sc.view_settings.exposure = .35
def reef_h(edge=1.0, top=-1.0, drop=7.0): return lambda X, Y: top - drop * np.clip((Y - edge + .5 * fbm(X, Y * 0, .5, 3, 4)) / 2.4, 0, 1) ** .8 + .30 * fbm(X, Y, .8, 4, 5) + .10 * np.abs(fbm(X, Y, 3, 5, 5)) - .18 * np.clip((Y - edge) / 2.4, 0, 1) * np.sin(X * 1.3)
def scatter(f, cm, n, xr, yr, seed=5, s=(.25, .7), kinds=("stag", "brain", "fan", "sponge", "stag", "brain")): r = np.random.default_rng(seed); reef(f, cm, [(kinds[int(r.integers(len(kinds)))], r.uniform(*xr), r.uniform(*yr), r.uniform(*s), r.uniform(0, 360)) for _ in range(n)], seed)
def school(n, F, a, path, size=(.3, .42), seed=2, rate=2.2, spread=(.6, .8, .4)):
    """Jacks. path(f) -> (centre, yaw, pitch) of the school."""
    r = np.random.default_rng(seed); v, f = jack_mesh(); m = jack_mat(); base_ = []
    for k in range(4): o = mesh("jk", v, f, m, smooth=True); bend_keys(o, .10); fish_swim([o], F, rate * (1 + .08 * k), k * 1.6); base_.append(o)
    out = []
    for i in range(n):
        e = empty("jack", (0, 0, 0)); e.scale = (r.uniform(*size),) * 3; o = link(bpy.data.objects.new("jk", base_[i % 4].data), e); off = r.normal(0, 1, 3) * spread; p0 = r.uniform(0, 6)
        for fr in F: c, yaw, pit_ = path(fr); ya = math.radians(yaw); R = np.array([[math.cos(ya), -math.sin(ya), 0], [math.sin(ya), math.cos(ya), 0], [0, 0, 1]]); e.location = np.array(c) + R @ off + [0, 0, .03 * math.sin(fr * .15 + p0)]; e.rotation_euler = (math.radians(pit_ + 4 * math.sin(fr * .1 + p0)), math.radians(8 * math.sin(fr * .12 + p0)), ya + .08 * math.sin(fr * .13 + p0)); e.keyframe_insert("location", frame=fr); e.keyframe_insert("rotation_euler", frame=fr)
        out.append(e)
    for o in base_: o.location = (0, 0, 500)
    return out


def S10(sc, a, b, pv):
    """Silence. The bubbles clear, the picture is upside down, and as it rolls the right way up the reef falls away under her, with big shapes in the blue."""
    U = under(sc, sun=(15, 58), k=.95, lamp=1.3, fill=.06, col=DUSK); under_post(sc); n = b - a; F = np.arange(a - 2, b + 3); f = reef_h(.55, -.85, 8.0); seabed(f, np.linspace(-7, 7, 420), np.linspace(-3.5, 6, 420)); cm = coral_mats(); scatter(f, cm, 190, (-3.2, 3.2), (-1.3, 1.25), 5, (.16, .5)); build("hero", wet=.3, sandy=0); build("low", wet=.3, sandy=0); ceiling(U, 1.5, k=.7, chop=.5, sc_=1.6)
    h = spawn("hero", size=H); P = lambda fr: (.0, .15 * (fr - a) / 30, .0 - .018 * (fr - a) / 30); swim(h, F, 1.9, .3, path=lambda fr: (P(fr), (-6, 5 * math.sin(fr * .07), 2 * math.sin(fr * .05)))); r = np.random.default_rng(3)
    for i in range(9): x, y, z_ = r.uniform(-.9, .9), r.uniform(.5, 2.0), r.uniform(-.15, .35); t_ = spawn("low", size=H); v = r.uniform(.12, .18); swim(t_, F[::2], r.uniform(1.6, 2.1), r.uniform(0, 6), path=lambda fr, x=x, y=y, z_=z_, v=v: ((x, y + v * (fr - a) / 30, z_), (0, 0, r.normal(0, 0))))
    s1 = shark((-2.4, 6.4, -3.1), (0, 0, -84), 3.6, belly=(.07, .09, .10)); [(setattr(s1["root"], "location", (-2.6 + 2.5 * u, 4.6 - .3 * u, -2.5 - .2 * u)), s1["root"].keyframe_insert("location", frame=a + u * n)) for u in (0, 1)]; fish_swim(s1["parts"], F, .55); bpy.data.materials["shark"]["nocaust"] = 1; sp_ = next(q for q in bpy.data.materials["shark"].node_tree.nodes if q.type == "BSDF_PRINCIPLED"); [bpy.data.materials["shark"].node_tree.links.remove(l_) for l_ in list(sp_.inputs["Base Color"].links)]; sp_.inputs["Base Color"].default_value = (.010, .016, .020, 1); sp_.inputs["Roughness"].default_value = .8; sp_.inputs["Coat Weight"].default_value = 0; sp_.inputs["Specular IOR Level"].default_value = .1; g1 = grouper((.95, 1.9, -2.3), (0, 0, 130), 1.0); fish_swim(g1["parts"], F, .5, k=.4); school(46, F[::3], a, lambda fr: ((1.6 - .6 * (fr - a) / n, 4.6, -1.3), 70 + 30 * (fr - a) / n, 0), spread=(.8, 1.0, .5))
    bubbles((0, .0, -.02), 420, (.075, .085, .09), a=a, b=b, v=(.30, .75)); rays(U, 14, 1.5, 9, (3.5, 2.4), (0, 2.9), k=.055, w=(.2, .7)); motes((0, .6, 0), (2.2, 3, 1.6), 900, (.0006, .0018), a=a, b=b); x1 = P(b)
    view(sc, [(a, (.045, -.17, .030), (0, .02, .0)), (a + n * .35, (.05, -.13, .075), (0, .12, -.005)), (a + n * .65, (.03, -.03, .17), (0, .42, -.16)), (b, (.0, .05, .27), (0, .85, -.34))], [(a, 26), (b, 24)], focus=h["root"], fstop=4, roll={a: 176, a + n * .18: 168, a + n * .58: 8, b: -3}, shake=.006); fog(U, .13, .5, 2.2); sc.render.motion_blur_shutter = .16


def S11(sc, a, b, pv):
    """A slow slide through the coral. Small shapes cross the bright surface, then focus pulls to the eye that is watching them."""
    U = under(sc, sun=(30, 60), k=.85, lamp=3.0, col=DUSK); under_post(sc); n = b - a; F = np.arange(a - 2, b + 3); f = lambda X, Y: .16 * fbm(X, Y, .9, 4, 5) + .08 * np.abs(fbm(X, Y, 3, 5, 5)) + .9 * np.clip((Y - .5) / 1.6, 0, 1) ** 1.5; seabed(f, np.linspace(-5, 5, 420), np.linspace(-2.5, 6, 420)); cm = coral_mats(); scatter(f, cm, 46, (-2.6, 2.6), (.75, 3.0), 7, (.35, .8)); reef(f, cm, [("stag", -.95, -.52, .55, 20), ("fan", .62, -.62, .5, 80), ("brain", -.48, -.30, .55, 0), ("sponge", .80, .15, .7, 0), ("stag", .5, .62, .9, 70), ("brain", -.1, .78, .9, 0), ("fan", -.75, .5, .8, 20)], 3); ceiling(U, 2.6, k=.9, chop=.45, sc_=1.0)
    g1 = grouper((.06, .14, .40), (4, 0, 212), 1.05); fish_swim(g1["parts"], F, .55, k=.35); rt = g1["root"]; [(setattr(rt, "rotation_euler", (math.radians(4 + 9 * sm(u, .45, 1)), 0, math.radians(214 - 8 * u))), setattr(rt, "location", (-.12 - .02 * u, .20 - .06 * u, .40 + .05 * sm(u, .4, 1))), rt.keyframe_insert("rotation_euler", frame=a + u * n), rt.keyframe_insert("location", frame=a + u * n)) for u in np.linspace(0, 1, 9)]
    build("low", wet=.3, sandy=0); r = np.random.default_rng(9)
    for i in range(14): x, y, z_ = r.uniform(-.55, .75), r.uniform(.0, 1.7), r.uniform(1.5, 2.1); t_ = spawn("low", size=H * 1.5); v = r.uniform(.16, .24); swim(t_, F, r.uniform(1.6, 2.1), r.uniform(0, 6), path=lambda fr, x=x, y=y, z_=z_, v=v: ((x - v * (fr - a) / 30, y + .05 * (fr - a) / 30, z_), (0, 0, 80)))
    school(12, F[::3], a, lambda fr: ((1.2 - 1.3 * (fr - a) / n, 2.6, 1.45), 80, 0), spread=(.5, .5, .25)); rays(U, 12, 2.6, 7, (2.6, 1.6), (.2, 1.9), k=.15, w=(.2, .7)); motes((0, .2, .6), (2.4, 2.4, 1.6), 900, (.0008, .0022), a=a, b=b); area("eye", (.75, -.55, 1.25), (0, 0, .45), .35, 5.0, (.60, .88, 1.0)); area("rimg", (-.9, .9, 1.3), (-.1, .1, .45), .3, 9.0, (.45, .85, 1.0))
    ey = V((.02, -.20, .50)); view(sc, [(a, (-.56, -.98, .44), (.12, .5, .98)), (a + n * .45, (-.36, -.90, .42), (.06, .4, .80)), (b, (-.16, -.78, .47), (.03, -.1, .53))], [(a, 25), (b, 30)], focus=[(a, (0, .8, 1.9)), (a + n * .42, (0, .8, 1.9)), (a + n * .68, tuple(ey)), (b, tuple(ey))], fstop=.7, roll={a: -6, b: 3}, shake=.008); fog(U, .18, .8, 2.4)


def S12(sc, a, b, pv):
    """Chase: racing backwards in front of her as the jacks tear through the group, the picture corkscrewing."""
    U = under(sc, sun=(150, 55), k=.85, lamp=3.4, col=DUSK); under_post(sc); n = b - a; F = np.arange(a - 2, b + 3); build("hero", wet=.3, sandy=0); ceiling(U, .55, k=.9, chop=.6, sc_=2.6); v = .36; P = lambda fr: (.02 * math.sin(fr * .3), v * (fr - a) / 30, .02 * math.sin(fr * .22)); h = spawn("hero", size=H); swim(h, F, 3.0, .3, k=1.15, path=lambda fr: (P(fr), (4 * math.sin(fr * .2), 24 * math.sin(fr * .21), 10 * math.cos(fr * .3)))); r = np.random.default_rng(4)
    for i, (x, y, z_) in enumerate(((-.10, -.10, .03), (.12, -.14, -.03), (-.06, -.26, -.05), (.07, -.30, .06), (.16, -.02, .05), (-.17, -.24, .06), (-.15, .05, -.06))): t_ = spawn("hero", size=H); swim(t_, F, r.uniform(2.3, 3.0), r.uniform(0, 6), path=lambda fr, x=x, y=y, z_=z_: ((x, y + v * .9 * (fr - a) / 30, z_), (0, 14 * math.sin(fr * .2 + x * 30), 0)))
    vj, fj = jack_mesh(); m = jack_mat()
    school(40, F[::3], a, lambda fr: ((0, -1.5 + 1.0 * (fr - a) / 30, .0), 0, 0), size=(.28, .36), spread=(.5, .7, .22), rate=4)
    for i, (x, z_, t0, sp, dx) in enumerate(((-.17, .03, -12, 1.5, .06), (.20, .05, -6, 1.6, -.06), (-.20, -.12, 0, 1.5, .03), (.19, -.10, 6, 1.6, -.02), (-.24, .07, 10, 1.5, .08), (.17, .15, 15, 1.6, -.03), (.30, -.04, 18, 1.5, -.08), (-.28, -.08, 22, 1.5, .04))):
        e = empty("jack"); e.scale = (.40,) * 3; o = mesh("jk", vj, fj, m, parent=e); bend_keys(o, .13); fish_swim([o], F, 5.0, i)
        for fr in F: t = (fr - a - t0) / 30; e.location = (x + dx * t * 2, -1.25 + sp * t, z_); e.rotation_euler = (0, math.radians(20 * math.sin(fr * .2 + i)), math.atan2(-dx * 2, sp)); e.keyframe_insert("location", frame=fr); e.keyframe_insert("rotation_euler", frame=fr)
    bubbles((0, .3, 0), 160, (.14, .25, .10), a=a, b=b); motes((0, .2, 0), (1.2, 2.0, .9), 900, (.0006, .0016), a=a, b=b); area("rim", (.3, -.6, .5), (0, .2, 0), .3, 2.5, (.6, .9, 1)); K = [(a + k, (.02 + .05 * math.sin(k * .1), P(a + k)[1] + .17, .012 + .035 * math.cos(k * .12)), (P(a + k)[0] * .6, P(a + k)[1], P(a + k)[2] * .6)) for k in range(0, n + 1, 3)]; K[-1] = (b, *K[-1][1:]); view(sc, K, 23, focus=h["root"], fstop=1.6, roll={a: -35, b: 55}, shake=.02); fog(U, .20, .8, 7.0); sc.render.motion_blur_shutter = .2


def S13(sc, a, b, pv):
    """From inside a fish's mouth: one of them, close, and the jaws shut. Black."""
    U = under(sc, sun=(20, 50), k=1.0, lamp=3.0, col=DUSK); under_post(sc); n = b - a; F = np.arange(a - 2, b + 3); build("hero", wet=.3, sandy=0); ceiling(U, .9, k=1.0, chop=.5, sc_=2.2); shut = a + n * .50
    m, g = mat("mouth", (.42, .16, .13), .28, Subsurface_Weight=.35, Subsurface_Radius=(.012, .004, .003), Coat_Weight=.9, Coat_Roughness=.08); m["nofog"] = 1; p = g.obj(); nn = g.n("TexNoise", Vector=p, Scale=70.0, Detail=7.0)[0]; rg = g.n("TexWave", {"bands_direction": "Y"}, Vector=p, Scale=42.0, Distortion=11.0, Detail=3.0)[0]; g.set(Base_Color=g.ramp(nn, [(.3, (.30, .050, .050)), (.55, (.52, .15, .14)), (.75, (.68, .34, .31))]), Normal=g.bump(g.m("ADD", nn, g.m("MULTIPLY", rg, .5)), .7, .004)); tm, tg = mat("teeth", (.84, .80, .68), .25, Coat_Weight=.6); tm["nofog"] = 1; J = []
    for sd in (1, -1):
        e = empty("jaw", (0, -.02, 0)); u, w = np.meshgrid(np.linspace(0, np.pi, 90), np.linspace(0, 1, 70)); L = .225; wd = .105 * np.sqrt(np.clip(1 - (np.clip(w - .25, 0, 1) / .75) ** 2.4, 0, 1)) + .002; X = np.cos(u) * wd; Y_ = w * L; Z = sd * (np.sin(u) ** .7 * (.060 * (1 - w ** 2.5) + .006) + .004 * fbm(X, Y_, 30, 6, 4) * np.sin(u)); i = np.arange(u.size).reshape(u.shape); o = fastmesh("jawm", np.stack([X, Y_, Z], -1).reshape(-1, 3), np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4), m, e); r = np.random.default_rng(5 + sd)
        lip = [((.105 * math.sqrt(max(0, 1 - max(0, q - .25) ** 2.4 / .75 ** 2.4)) + .003) * s_, q * L, 0) for s_, Q in ((-1, np.linspace(.0, 1, 34)), (1, np.linspace(1, .0, 34))) for q in Q]; v, fa = tube(curve(lip, 2), .0095, 12); mesh("lip", v, fa, m, parent=e)
        for q in np.linspace(.40, 1, 34):
            for s_ in (-1, 1): x = .105 * math.sqrt(max(0, 1 - ((q - .25) / .75) ** 2.4)) * s_ * .97; hh = r.uniform(.009, .017) * (1.5 if q > .9 and abs(x) > .02 else 1); v, fa = tube([(x, q * L - .004, sd * .002), (x * .97, q * L - .007, -sd * hh * .55), (x * .93, q * L - .012, -sd * hh)], lambda t: .0026 * (1 - t) + .0001, 7); mesh("tooth", v, fa, tm, parent=e)
        for fr in F: op = 14 + 1.5 * math.sin(fr * .3) + 5 * sm(fr, a, shut - 8); e.rotation_euler.x = math.radians(sd * op * (1 - sm(fr, shut - 6, shut + 2)) + sd * .2); e.keyframe_insert("rotation_euler", index=0, frame=fr)
        J.append(e)
    h = spawn("hero", size=H); swim(h, F, 3.2, .3, k=1.2, path=lambda fr: ((.012 * math.sin(fr * .2), .46 - .10 * (fr - a) / 30 - .26 * sm(fr, shut - 11, shut) ** 2, .006 + .01 * math.sin(fr * .17)), (6 * math.sin(fr * .3), 20 * math.sin(fr * .25), -24 + 20 * math.sin(fr * .13)))); [swim(spawn("hero", size=H), F, 2.6, x * 9, path=lambda fr, x=x, y=y, z_=z_: ((x, y + .2 * (fr - a) / 30, z_), (0, 0, 10 * x))) for x, y, z_ in ((.16, .9, .08), (-.2, 1.1, -.05), (.05, 1.4, .15))]
    her = spawn("hero", size=H); swim(her, F, 3.6, 1.1, k=1.25, path=lambda fr: ((.055 + .16 * ((fr - a) / n) ** 1.2, .40 - .30 * (fr - a) / n, .030 + .03 * (fr - a) / n), (10, -28, -150 + 30 * (fr - a) / n)))
    motes((0, .5, 0), (.5, 1.2, .5), 500, (.0006, .0016), a=a, b=b); rays(U, 7, .9, 3, (.9, .5), (0, 1.2), k=.2, w=(.08, .3)); area("in", (0, .6, .05), (0, 0, 0), .2, 1.6, (.5, .85, 1.0)); area("in2", (.0, -.012, .0), (0, .2, 0), .02, .010, (1.0, .6, .5), glossy=True); view(sc, [(a, (.0, -.015, .004), (0, .4, .010)), (shut - 8, (.0, .0, .0), (0, .4, .006)), (b, (0, -.01, 0), (0, .3, 0))], 17, focus=h["root"], fstop=1.0, shake=.012, roll={a: -5, b: 4}); fog(U, .5, .8, 7.0)


def S14(sc, a, b, pv):
    """One day in three seconds: the camera rides with her at the waterline while stars, sunrise, noon and sunset go over."""
    n = b - a; u_ = lambda f: (f - a) / n; U = timesky(sc, lambda f: -14 + 44 * math.sin(math.pi * min(1, max(0, u_(f)))) ** 1.15, lambda f: -19 + 38 * u_(f), a, b); sc.view_settings.exposure = .2; F = np.arange(a - 2, b + 3); build("hero", wet=1.0, sandy=0); h = spawn("hero", size=H); swim(h, F, 2.6, .3, path=lambda fr: ((.006 * math.sin(fr * .09), 0, -.040 + .006 * math.sin(fr * .21)), (4 * math.sin(fr * .2), 6 * math.sin(fr * .13), -84 + 4 * math.sin(fr * .07))))
    m, g = mat("skin_sea", (.004, .03, .045), .05); g.set(IOR=1.33); nz = g.n("TexNoise", {"noise_dimensions": "4D"}, Vector=g.obj(), Scale=26.0, Detail=4.0); bf = g.n("NewGeometry")["Backfacing"]; g.set(Normal=g.bump(nz[0], .25, .004)); inc = vm(g, "SCALE", g.n("NewGeometry")["Incoming"], scale=-1.0); nn = g.n("NewGeometry")["Normal"]; lit = g.value(1.0); key(lit, [(f, U["lit"](f)) for f in range(a - 1, b + 2)]); c = vm(g, "SCALE", fogcol(g, vm(g, "MULTIPLY", inc, (1, 1, -.5)), **SEA), scale=lit); e = g.n("LayerWeight", Blend=.25)["Facing"]; em = g.n("Emission", Color=g.mix(g.m("POWER", e, 3.0), vm(g, "ADD", c, vm(g, "SCALE", (.20, .45, .50), scale=lit)), c), Strength=1.0)[0]; o_ = next(q for q in g.t.nodes if q.type == "OUTPUT_MATERIAL"); g.t.links.new(g.n("MixShader", _0=bf, _1=g.p.outputs[0], _2=em)[0], o_.inputs[0]); m["nofog"] = 1; m.cycles.emission_sampling = "NONE"
    ys = -.218 + np.concatenate([np.linspace(0, .9, 300), .9 + np.geomspace(.004, 300, 260)]); o = waves(m, a, b, comps=((.9, .0035, 5.0), (.34, .0022, 9.0), (.13, .0008, 15.0)), xs=np.concatenate([-np.geomspace(300, 1.0, 90), np.linspace(-.99, .99, 420), np.geomspace(1.0, 300, 90)]), ys=ys); o.visible_shadow = False
    motes((0, .2, -.3), (1.4, 1.2, .55), 700, (.0005, .0016), a=a, b=b, drift=(-.45, 0, 0)); L_ = area("night", (-.10, -.20, .16), (0, 0, -.035), .10, .25, (.45, .70, 1.0)); [(setattr(bpy.data.lights["night"], "energy", .25 * (1 - U["fac"][f][0]) ** 2), bpy.data.lights["night"].keyframe_insert("energy", frame=f)) for f in range(a - 1, b + 2)]; view(sc, [(a, (.0, -.238, .0005), (.0, .0, .004)), (b, (.0, -.238, .0005), (.0, .0, .006))], 19, focus=h["root"], fstop=3.0, roll={a: -3, a + n * .5: 3, b: -2}); fog(U, .05, 0)


def S15(sc, a, b, pv):
    """Gold light. Through hanging weed to where she has stopped at last."""
    U = under(sc, sun=(25, 52), k=1.0, lamp=4.2); under_post(sc); n = b - a; F = np.arange(a - 2, b + 3); build("hero", wet=.3, sandy=0); ceiling(U, .16, k=1.15, chop=.5, sc_=3.0); wm = weed_mat(); r = np.random.default_rng(5); S = []
    for k in range(6): v, f, _ = sprig(k, 1.6); o = mesh("sprig", v, f, wm); S.append(o.data); bpy.data.objects.remove(o)
    hp = np.array([0, .05, .03]); c0, c1 = np.array([-.035, -.30, -.035]), np.array([.022, -.105, .012])
    def clear(x, y, z_, rad): q = np.array([x, y, z_]); return all(np.linalg.norm(np.cross(hp - c, q - c)) / np.linalg.norm(hp - c) > rad * (.35 + .65 * np.clip((q - c) @ (hp - c) / ((hp - c) @ (hp - c)), 0, 1)) or (q - c) @ (hp - c) < 0 for c in (c0, c1, (c0 + c1) / 2)) and np.linalg.norm(q - hp) > rad
    def weed(x, y, z_, s, tilt=70):
        if not clear(x, y, z_, .085): return
        e = empty("weed", (x, y, z_)); o = link(bpy.data.objects.new("sprig", S[int(r.integers(6))]), e); e.scale = (s,) * 3; rx, rz = math.radians(r.normal(100, tilt * .5)), r.uniform(0, 6.28); p0 = r.uniform(0, 6)
        for fr in F[::4]: e.rotation_euler = (rx + .09 * math.sin(fr * .05 + p0), .08 * math.sin(fr * .06 + p0), rz + .05 * math.sin(fr * .04)); e.keyframe_insert("rotation_euler", frame=fr)
    for i in range(210): an, q = r.uniform(0, 6.28), r.uniform(.045, .62) ** 1.0; weed(math.cos(an) * q, .05 + math.sin(an) * q * 1.1, .145 - abs(r.normal(0, .035)) - .05 * math.exp(-q * 6), r.uniform(.055, .10))
    for x, y, z_ in ((-.055, -.20, .03), (.06, -.16, .05), (-.07, -.12, -.01), (.085, -.08, .0), (.02, -.24, .07), (-.02, -.14, .085)): weed(x, y, z_, .07, 60)
    h = spawn("hero", size=H); swim(h, F, .55, .9, k=.35, path=lambda fr: ((.0, .05 - .002 * (fr - a) / 30, .030 + .003 * math.sin(fr * .08)), (10 + 3 * math.sin(fr * .07), 5 * math.sin(fr * .05), 152))); rays(U, 16, .15, 1.4, (.6, .5), (0, .45), k=.2, w=(.04, .14)); motes((0, .0, 0), (.8, .9, .4), 900, (.0003, .0010), a=a, b=b, col=(1.0, .85, .5)); area("warm", (.25, -.25, .10), (0, .05, .03), .2, .8, (1.0, .80, .45))
    view(sc, [(a, (-.035, -.30, -.035), (.0, .05, .040)), (b, (.022, -.105, .012), (-.002, .05, .036))], [(a, 26), (b, 30)], focus=h["root"], fstop=2.2, roll={a: 6, b: -2}, shake=.008); fog(U, .28, .8, 9.0)


def S16(sc, a, b, pv):
    """One pull, from her eye straight up, until she is nothing in an empty ocean and the clouds close over."""
    n = b - a; w = bpy.data.worlds.new("noon"); sc.world = w; w.node_tree.nodes.clear(); g = NT(w); d = g.n("TexCoord")["Generated"]; g.n("OutputWorld", Surface=g.n("Background", Color=g.mix(g.n("SeparateXYZ", _0=d)[2], (.50, .68, .82, 1), (.06, .18, .42, 1)), Strength=.9)[0]); L = direction(35, 48); l = bpy.data.lights.new("sun", "SUN"); l.energy = 4.0; l.angle = math.radians(.6); l.color = (1, .95, .87); o = link(bpy.data.objects.new("sun", l)); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = L.to_track_quat("Z", "Y"); sc.view_settings.exposure = .1
    F = np.arange(a - 2, b + 3); build("hero", wet=1.0, sandy=0); h = spawn("hero", size=H); swim(h, F, .5, .9, k=.4, path=lambda fr: ((0, 0, .002), (4, 3 * math.sin(fr * .05), 20))); r = np.random.default_rng(5); wm = weed_mat()
    for k in range(5):
        v, f_, _ = sprig(k, 1.6); S0 = mesh("sprig", v, f_, wm); S0_ = S0; S0 = S0.data; bpy.data.objects.remove(S0_)
        for i in range(56): an, q = r.uniform(0, 6.28), .20 + abs(r.normal(0, .17)); o = link(bpy.data.objects.new("sprig", S0)); s = r.uniform(.05, .09); o.scale = (s,) * 3; o.location = (math.cos(an) * q, math.sin(an) * q * 1.6, -.008 - .012 * r.random()); o.rotation_euler = (math.radians(r.normal(90, 12)), 0, r.uniform(0, 6.28))
    m, g = mat("opensea", (.002, .020, .050), .09); g.set(IOR=1.33); p = g.obj(); dist = g.n("CameraData")[2]; H_ = None
    for sc_, am, fa in ((38, .004, .8), (9, .018, 4), (2.2, .07, 16), (.5, .28, 90), (.11, 1.1, 600)): nn = g.m("MULTIPLY", g.m("MULTIPLY", g.n("TexNoise", Vector=g.n("Mapping", Vector=p, Scale=(1, 1.6, 1), Rotation=(0, 0, .5))[0], Scale=float(sc_), Detail=5.0, Roughness=.55)[0], am), g.m("EXPONENT", g.m("DIVIDE", dist, -fa * 6.0))); H_ = nn if H_ is None else g.m("ADD", H_, nn)
    lines = g.n("TexNoise", Vector=g.n("Mapping", Vector=p, Scale=(.16, .010, 1), Rotation=(0, 0, .35))[0], Scale=1.0, Detail=8.0, Roughness=.66)[0]; sg = g.m("MULTIPLY", g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=lines, From_Min=.66, From_Max=.74)[0], g.n("MapRange", Value=dist, From_Min=6.0, From_Max=60.0)[0]); big = g.n("TexNoise", Vector=p, Scale=.006, Detail=4.0)[0]; al = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=dist, From_Min=.3, From_Max=2.5, To_Min=.35, To_Max=1.0)[0]; g.set(Base_Color=g.mix(g.m("MULTIPLY", sg, .55), g.mix(big, (.001, .014, .042, 1), (.004, .045, .085, 1)), (.20, .13, .02, 1)), Normal=g.bump(H_, 1.0, 1.0), Alpha=al); mesh("sea", [(-4000, -4000, 0), (4000, -4000, 0), (4000, 4000, 0), (-4000, 4000, 0)], [(0, 1, 2, 3)], m); dm, dg = mat("deepsea", (.002, .030, .055), .9, Emission_Color=(.002, .040, .075, 1), Emission_Strength=.8); mesh("deep", [(-4, -4, -.12), (4, -4, -.12), (4, 4, -.12), (-4, 4, -.12)], [(0, 1, 2, 3)], dm)
    cm, cg = mat("cloud", (1, 1, 1), 1.0); u = cg.n("TexCoord")["Object"]; rr = vm(cg, "LENGTH", u); cn = cg.n("TexNoise", Vector=vm(cg, "ADD", u, cg.n("ObjectInfo")[0]), Scale=2.3, Detail=10.0, Roughness=.6)[0]; den = cg.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=cg.m("SUBTRACT", cn, cg.m("MULTIPLY", cg.m("POWER", rr, 2.0), .42)), From_Min=.28, From_Max=.58)[0]; o_ = next(q for q in cg.t.nodes if q.type == "OUTPUT_MATERIAL"); cg.t.links.new(cg.n("MixShader", _0=cg.m("MULTIPLY", den, .93), _1=cg.n("BsdfTransparent")[0], _2=cg.n("Emission", Color=cg.mix(den, (.55, .66, .78, 1), (.98, .99, 1.0, 1)), Strength=1.0)[0])[0], o_.inputs[0]); cm.cycles.emission_sampling = "NONE"
    for i in range(26): z_ = r.uniform(120, 330); s = r.uniform(40, 90); o = mesh("cl", [(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [(0, 1, 2, 3)], cm); an = r.uniform(0, 6.28); q = r.uniform(.05, .5) * z_ * .5; o.location = (math.cos(an) * q, math.sin(an) * q, z_); o.scale = (s, s * .8, 1); o.rotation_euler.z = r.uniform(0, 6); o.visible_shadow = False
    ex = np.array([.0, .004, .010]); K = []; ey = V((.0033, .0300, .006)); ey.rotate(Euler((0, 0, math.radians(20))))
    for k in range(0, n + 1, 2): u = k / n; u = (u + .09 * (math.exp(-u / .09) - 1)) / (1 + .09 * (math.exp(-1 / .09) - 1)); D = .055 * (430 / .055) ** u; w_ = max(0, 1 - u * 5); K.append((a + k, tuple(ey * w_ + V((.034 * w_ + .45 * D * (1 - u) ** 2 * (1 - w_), .020 * w_ - .30 * D * (1 - u) ** 2 * (1 - w_) - .0002, D * (1 - .70 * w_)))), tuple(ey * w_)))
    K[-1] = (b, *K[-1][1:]); view(sc, K, 28, focus=h["neck"], fstop=7, roll={a: 20, b: -75}); sc.camera.data.clip_end = 9000; sc.render.motion_blur_shutter = .18


# ------------------------------------------------------------------------------------------------ S17 and S18: the map she was born with
def geo(lat, lon, r=1.0): a, o = math.radians(lat), math.radians(lon); return np.array([math.cos(a) * math.cos(o), math.cos(a) * math.sin(o), math.sin(a)]) * r
def glow_tube(parts, name, stops, k, parent, grow=None, flow=0.0, waves_=3.0, a=0, b=100, base_=.35):
    """Glowing lines. Each part: (points, radius, id). grow: [(frame, 0..1)] draws them from one end; light runs along them."""
    V_, F_, U_, I_ = [], [], [], []; o = 0
    for P, rad, id_ in parts: v, f = tube(P, rad, 6, cap=False); v = np.asarray(v, float); n_ = len(P); V_.append(v); F_ += [tuple(q + o for q in f_) for f_ in f]; U_.append(np.repeat(np.linspace(0, 1, n_), len(v) // n_)); I_.append(np.full(len(v), id_)); o += len(v)
    m = bpy.data.materials.new(name); m.node_tree.nodes.clear(); g = NT(m); u = at(g, "lu")["Fac"]; i_ = at(g, "li")["Fac"]; gr = g.value(1.0); t = g.value(0.0); key(t, [(a, 0), (b, (b - a) / 30)]); _lin(m)
    if grow: key(gr, grow)
    hd = g.m("SUBTRACT", gr, u); vis = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=hd, From_Min=0.0, From_Max=.02)[0]; tip = g.m("EXPONENT", g.m("MULTIPLY", g.m("MAXIMUM", hd, 0.0), -22.0)); pul = g.m("POWER", g.m("ADD", .5, g.m("MULTIPLY", .5, g.m("SINE", g.m("SUBTRACT", g.m("ADD", g.m("MULTIPLY", u, waves_ * 6.28), g.m("MULTIPLY", i_, 40.0)), g.m("MULTIPLY", t, flow))))), 5.0); e = g.m("MULTIPLY", vis, g.m("ADD", base_, g.m("ADD", g.m("MULTIPLY", pul, .9), g.m("MULTIPLY", tip, 2.2)))); g.n("OutputMaterial", Surface=g.n("AddShader", _0=g.n("BsdfTransparent")[0], _1=g.n("Emission", Color=g.ramp(i_, stops), Strength=g.m("MULTIPLY", e, k))[0])[0]); m.cycles.emission_sampling = "NONE"; o = mesh(name, np.concatenate(V_), F_, m, parent=parent); attrs(o, lu=np.concatenate(U_), li=np.concatenate(I_)); o.visible_shadow = False; return o


def field(par, R=6.371, n=16, Ls=(1.25, 1.6, 2.2, 3.3), rad=.016, **kw):
    """Earth's dipole field: lines leave the south magnetic pole's side and come back in the north (poles at 80.7 N, 72.7 W)."""
    ax = V(geo(80.7, -72.7)); q = ax.to_track_quat("Z", "Y"); P = []
    for k, L in enumerate(Ls):
        t0 = math.asin(math.sqrt(1 / L)); th = np.linspace(math.pi - t0, t0, 90)
        for i in range(n): ph = (i + .5 * (k % 2)) / n * 2 * math.pi; r = L * np.sin(th) ** 2 * R; pts = np.stack([r * np.sin(th) * math.cos(ph), r * np.sin(th) * math.sin(ph), r * np.cos(th)], -1); P.append((np.array([q @ V(p) for p in pts]), rad * (1 + .25 * k), (k + .5 * ((i * 7) % n) / n) / len(Ls)))
    return glow_tube(P, "field", [(0, (.10, .85, 1.0)), (.45, (.16, .45, 1.0)), (1, (.55, .25, 1.0))], parent=par, **kw)


GYRE = [(27.2, -80), (31, -79), (35.5, -73.5), (38.5, -64), (40.5, -50), (40.5, -37), (37.5, -27.5), (32, -20), (26.5, -19), (19, -24), (14.5, -36), (14.5, -50), (18, -62), (22.5, -71), (26, -77.5)]
def route(par, R=6.371, rad=.026, **kw): P = curve([geo(*q, R * 1.006) for q in GYRE], 14); P = np.array([p / np.linalg.norm(p) * R * 1.006 for p in P]); return glow_tube([(P, rad, .5)], "route", [(0, (1.0, .62, .16)), (1, (1.0, .62, .16))], parent=par, **kw)


def S17(sc, a, b, pv):
    """Up out of the clouds over the Atlantic, back and back, and the field that only she can feel draws itself round the planet."""
    S = orb.space(sc, tuple(geo(12, 8)), stars=.5, fill=.0012); sc.view_settings.exposure = .25; orb.earth(S, 6.371, (0, 0, 0), lon=0, rot=(0, 0, 0), spin=.0004, clouds=.8); e = empty("gf"); g0 = Fr(CUE.get("field", a / 30 + 1.2)); field(e, k=2.6, grow=[(g0 - 6, 0.0), (g0 + 48, 1.02)], flow=5.0, a=a, b=b); n = b - a; K = []
    for k in range(0, n + 1, 5): u = (sm(k, -n * .34, n * .80) - sm(0, -n * .34, n * .80)) / (1 - sm(0, -n * .34, n * .80)); d = 6.371 + .55 * (25.0 / .55) ** u; p = geo(25 - 14 * u, -62 - 16 * u + 10 * sm(k, n * .6, n * 1.3), d); K.append((a + k, tuple(p), tuple(geo(27, -60, 6.2) * (1 - sm(u, .2, .9)))))
    K[-1] = (b, *K[-1][1:]); view(sc, K, [(a, 24), (b, 32)], roll={a: -35, a + n * .6: 6, b: 10})


def S18(sc, a, b, pv):
    """A dream picture: she swims over the whole Atlantic, along the lines, and her road round it lights up underneath."""
    c0 = geo(29, -46); up = V(c0); ea = V((0, 0, 1)).cross(up).normalized(); no = up.cross(ea); from mathutils import Matrix
    M = Matrix((ea, no, up)); sunv = M @ V(geo(20, -5)); S = orb.space(sc, tuple(sunv), stars=.5, fill=.0015); sc.view_settings.exposure = .25; E, A = orb.earth(S, 6.371, (0, 0, 0), lon=0, rot=(0, 0, 0), spin=.0002, clouds=.55); E.rotation_mode = "QUATERNION"; E.rotation_quaternion = M.to_quaternion(); e = empty("gf"); e.rotation_mode = "QUATERNION"; e.rotation_quaternion = M.to_quaternion(); n = b - a; field(e, k=1.5, flow=5.0, a=a, b=b, Ls=(1.18, 1.35, 1.6, 2.2), n=22, rad=.010); route(e, k=3.2, base_=.8, grow=[(a + 2, .02), (b - 8, 1.02)], flow=3.0, waves_=2.0, a=a, b=b)
    build("teen", adult=.45, wet=.35, sandy=0); F = np.arange(a - 2, b + 3); h = spawn("teen", size=1.15); P = lambda fr: (-.75 + 1.25 * (fr - a) / n, -5.0 + 1.5 * (fr - a) / n, 10.0 + .25 * math.sin((fr - a) / n * 3)); swim(h, F, .62, .3, path=lambda fr: (P(fr), (-10 + 5 * math.sin(fr * .05), 16 * math.sin((fr - a) / n * 3.6), -38 - 14 * (fr - a) / n)))
    area("key", (5, -6, 14), (-.5, -4, 10), 3, 900, (1.0, .93, .82)); area("rim", (-6, 0, 10), (-.5, -4, 10), 3, 700, (.25, .65, 1.0)); area("under", (0, -3, 7.2), (-.3, -4.2, 10), 4, 160, (.30, .60, 1.0)); view(sc, [(a, (.9, -9.2, 11.4), (-.5, -3.6, 9.4)), (b, (-.6, -8.6, 13.6), (.1, -2.3, 8.3))], 26, roll={a: 10, b: -6})


# ------------------------------------------------------------------------------------------------ S19 to S21: the lost years
def S19(sc, a, b, pv):
    """Looking straight up, turning: small turtles in the bright water, then a tiger shark slides over the Sun and takes the light away."""
    U = under(sc, sun=(10, 74), k=1.0, lamp=3.0, fill=.22); under_post(sc); n = b - a; F = np.arange(a - 2, b + 3); ceiling(U, 1.6, k=.50, chop=.60, sc_=.8, sunk=1.4, col=(.035, .22, .32), wide=.55); build("teen", adult=.35, wet=.3, sandy=0); q_ = V(U["S"])
    for i, (x, y, z_, yw) in enumerate(((-1.05, 1.25, .6, 62), (-.95, -.55, .7, 25))): t_ = spawn("teen", size=.30); d = (-math.sin(math.radians(yw)), math.cos(math.radians(yw))); swim(t_, F, 1.0 + .2 * i, i * 2, path=lambda fr, x=x, y=y, z_=z_, yw=yw, d=d: ((x + d[0] * .5 * (fr - a) / 30, y + d[1] * .5 * (fr - a) / 30, z_), (0, 10 * math.sin(fr * .06 + x), yw)))
    sh = shark((0, 0, 0), (0, 0, 0), 2.7, belly=(.20, .23, .23)); fish_swim(sh["parts"], F, .8); c = V((0, 0, -2.2)); at_ = lambda z_: c + q_ * ((z_ - c.z) / q_.z)
    for fr in F: u = (fr - a) / n; p = at_(.45) + V((1.5 - 2.5 * u, -1.5 + 2.2 * u, -.55 * u)); sh["root"].location = p; hd = math.radians(49); cam_ = V((-.15 + .30 * u, -.25 + .35 * u, -2.5 + .75 * u)); tl = p - V((-math.sin(hd), math.cos(hd), 0)) * 1.25 - cam_; sh["root"].rotation_euler = (math.radians(-4), math.atan2(math.cos(hd) * tl.x + math.sin(hd) * tl.y, tl.z), hd); sh["root"].keyframe_insert("location", frame=fr); sh["root"].keyframe_insert("rotation_euler", frame=fr)
    ub = .52; fb = int(a + ub * n); f_ = V((-math.sin(math.radians(49)), math.cos(math.radians(49)), 0)); pb = at_(.45) + V((1.5 - 2.5 * ub, -1.5 + 2.2 * ub, -.55 * ub)) + f_ * 1.33 + V((0, 0, -.02)); v_ = spawn("teen", size=.30); swim(v_, F, 1.5, .5, path=lambda fr: (tuple(pb + V((-.30, -.42, .10)) * ((fb - fr) / 30)), (0, 12 * math.sin(fr * .2), 40))); st_ = [v_["root"]]
    while st_:
        o = st_.pop(); st_ += list(o.children)
        if o.type == "MESH": [(setattr(o, "hide_render", hid), o.keyframe_insert("hide_render", frame=fr)) for fr, hid in ((a - 3, False), (fb + 1, True))]
    bu = bubbles(tuple(pb), 160, (.10, .10, .06), (.003, .022), (.25, .7), fb, b, 5); [(setattr(bu, "hide_render", hid), bu.keyframe_insert("hide_render", frame=fr)) for fr, hid in ((a - 3, True), (fb, False))]
    rays(U, 20, 1.6, 8, (2.6, 2.6), (0, .4), k=.02, w=(.15, .6)); motes((0, 0, -.6), (3, 3, 3), 1100, (.0012, .0035), a=a, b=b); view(sc, [(a, (-.15, -.25, -2.5), tuple(at_(0) + V((-.05, .1, 0)))), (b, (.15, .1, -1.75), tuple(at_(0) + V((-.1, .15, 0))))], 20, roll={a: 20, b: 95}, shake=.01); area("shape", (-1.5, -1.2, -2.4), (.1, .1, -.1), .5, 11, (.45, .82, 1.0), size_y=.15); fog(U, .022, .5, 1.6)


def sea_z(obs, frames, pts, rad=.35):
    """Height of a moving sea at some points, by looking at the evaluated mesh."""
    out = []; sc = bpy.context.scene
    for f in frames:
        sc.frame_set(int(f)); dg = bpy.context.evaluated_depsgraph_get(); row = []
        for q in pts:
            best = None
            for o in obs:
                ev = o.evaluated_get(dg); iv = ev.matrix_world.inverted(); ok, loc, *_ = ev.ray_cast(iv @ V((*q(f), 60)), (iv.to_3x3() @ V((0, 0, -1))).normalized())
                if ok: z = (ev.matrix_world @ loc).z; best = z if best is None else max(best, z)
            row.append(best or 0.0)
        out.append(row)
    return np.array(out)


def S20(sc, a, b, pv):
    """Storm. The camera floats in it: up a wall of water with her, lightning, rain, and the next wave coming over."""
    n = b - a; fl = {a + int(n * .16): 1, a + int(n * .22): .5, a + int(n * .58): 1.2, a + int(n * .64): .7, a + int(n * .69): 1.0}
    def flash(f): return sum(k * math.exp(-max(0, f - q) / 1.8) if f >= q else 0 for q, k in fl.items())
    w = bpy.data.worlds.new("storm"); sc.world = w; w.node_tree.nodes.clear(); g = NT(w); d = g.n("TexCoord")["Generated"]; s = g.n("SeparateXYZ", _0=d); up = g.m("MAXIMUM", s[2], 0.0); inv = g.m("DIVIDE", 1.0, g.m("ADD", up, .10)); cn = g.n("TexNoise", Vector=g.n("CombineXYZ", X=g.m("MULTIPLY", s[0], inv), Y=g.m("MULTIPLY", inv, .7), Z=1.0)[0], Scale=.9, Detail=12.0, Roughness=.66, Distortion=.25)[0]; fk = g.value(0.0); key(fk, [(f, flash(f)) for f in range(a - 1, b + 2)]); L = direction(6, 16); nr = g.m("POWER", g.m("MAXIMUM", vm(g, "DOT_PRODUCT", d, L), 0.0), 5.0); c = vm(g, "SCALE", g.ramp(cn, [(.3, (.020, .030, .038)), (.55, (.075, .105, .120)), (.75, (.16, .21, .225))]), scale=.55); c = vm(g, "ADD", c, vm(g, "SCALE", vm(g, "MULTIPLY", g.ramp(cn, [(.3, (.25, .30, .42)), (.7, (.95, 1.0, 1.15))]), (.80, .88, 1.1)), scale=g.m("MULTIPLY", fk, g.m("ADD", .035, g.m("MULTIPLY", nr, .75))))); g.n("OutputWorld", Surface=g.n("Background", Color=c)[0])
    l = bpy.data.lights.new("bolt", "SUN"); l.angle = .03; l.color = (.78, .88, 1.0); o = link(bpy.data.objects.new("bolt", l)); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = direction(25, 30).to_track_quat("Z", "Y"); [(setattr(l, "energy", .25 + 1.9 * flash(f)), l.keyframe_insert("energy", frame=f)) for f in range(a - 1, b + 2)]; sc.view_settings.exposure = .45
    wm, wg = water("stormsea", deep=(.004, .020, .024), shallow=(.02, .08, .08), rough=.09, chop=.9); z = wg.n("SeparateXYZ", _0=wg.n("NewGeometry")["Position"])[2]; n1 = wg.n("TexNoise", Vector=wg.n("Mapping", Vector=wg.n("NewGeometry")["Position"], Scale=(1, .5, 1))[0], Scale=1.6, Detail=10.0, Roughness=.72)[0]; fo = wg.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=wg.m("ADD", wg.m("MULTIPLY", z, .30), wg.m("MULTIPLY", n1, 1.25)), From_Min=.98, From_Max=1.20)[0]; dz_ = wg.n("MapRange", Value=wg.n("CameraData")[2], From_Min=10.0, From_Max=90.0)[0]; fo = wg.m("MULTIPLY", fo, wg.m("SUBTRACT", 1.0, wg.m("MULTIPLY", dz_, .75))); wg.set(Base_Color=wg.mix(fo, (.004, .022, .026, 1), (.55, .63, .66, 1)), Roughness=wg.m("ADD", .09, wg.m("MULTIPLY", fo, .7))); ocean(wm, 0, near=70, scale=1.15, wind=13, rep=3, centre=(0, 0), res=15, seed=7); obs = [o for o in bpy.data.objects if o.name.startswith("sea_")]; bw = breaker(15.5, 14.6 / (n / 30), 2.5, 90, a, b, 5, .8, .95, 1.25); bw2 = breaker(30, 3.5, 2.2, 120, a, b, 9, .5, .7, .5); bw.delta_location.z = -.42; bw2.delta_location.z = -.45; r0 = np.random.default_rng(8); nd = 9000; cx_ = r0.uniform(-9, 9, nd); hgt = np.abs(r0.normal(0, .55, nd)); dm, dg_ = mat("spray", (.7, .8, .85), .6, Emission_Color=(.6, .75, .85, 1), Emission_Strength=.45); rs = np.exp(r0.uniform(np.log(.003), np.log(.016), nd)); dp = np.stack([cx_, -.5 - hgt * .9 + r0.normal(0, .35, nd), 2.3 + hgt * .8 + r0.normal(0, .18, nd)], -1); dr = fastmesh("spray", (dp[:, None] + ICO[0][None] * rs[:, None, None]).reshape(-1, 3), (ICO[1][None] + 12 * np.arange(nd)[:, None, None]).reshape(-1, 3), dm, bw); dr.visible_shadow = False; T_ = list(range(a, b + 1, 4)); cp = lambda f: (.0, -2.0 + .5 * (f - a) / n); tp = lambda f: (-.06 + .18 * (f - a) / n, -.9 + .5 * (f - a) / n); Z = sea_z(obs, T_, (cp, tp, lambda f: (0, -1.5))); cz = np.maximum(Z[:, 0], Z[:, 2] - .05) + .26
    for _ in range(2): cz = np.maximum(np.convolve(np.pad(cz, 1, "edge"), (.25, .5, .25), "valid"), np.maximum(Z[:, 0], Z[:, 2] - .05) + .15)
    build("teen", adult=.5, wet=1.0, sandy=0); h = spawn("teen", size=.42); F = np.arange(a - 2, b + 3); swim(h, F, 1.1, .3, path=lambda fr: ((*tp(fr), float(np.interp(fr, T_, Z[:, 1])) - .03), (16 + 8 * math.sin(fr * .12), 12 * math.sin(fr * .09), -50)))
    r = np.random.default_rng(3); m, rg = mat("rain", (0, 0, 0), 1); o_ = next(q for q in rg.t.nodes if q.type == "OUTPUT_MATERIAL"); rg.t.links.new(rg.n("MixShader", _0=.30, _1=rg.n("BsdfTransparent")[0], _2=rg.n("Emission", Color=(.55, .68, .78, 1), Strength=.35)[0])[0], o_.inputs[0]); N_ = 2600; P0 = np.stack([r.uniform(-4, 4, N_), r.uniform(-1.7, 9, N_), r.uniform(-1, 14, N_)], -1); wi = np.array([.16, .02, -1.0]); ln = r.uniform(.10, .22, N_)[:, None]; V_ = np.stack([P0, P0 + [.0028, 0, 0], P0 + wi * ln + [.0028, 0, 0], P0 + wi * ln], 1).reshape(-1, 3); ro = fastmesh("rain", V_, np.arange(4 * N_).reshape(-1, 4), m); ro.visible_shadow = False; [(setattr(ro, "location", (1.5 * (f - a) / 30 - 1, 0, -7.0 * (f - a) / 30 + 4)), ro.keyframe_insert("location", frame=f)) for f in range(a - 1, b + 2)]
    bm_ = bpy.data.materials.new("bolt"); bm_.node_tree.nodes.clear(); bg = NT(bm_); bk = bg.value(0.0); key(bk, [(f, max(0, flash(f) - .25)) for f in range(a - 1, b + 2)]); bg.n("OutputMaterial", Surface=bg.n("AddShader", _0=bg.n("BsdfTransparent")[0], _1=bg.n("Emission", Color=(.80, .88, 1.0, 1), Strength=bg.m("MULTIPLY", bk, 26.0))[0])[0]); P = [np.array([38.0, 300.0, 190.0])]; br = []
    while P[-1][2] > 0: P.append(P[-1] + np.array([r.normal(-2.2, 6.5), 0, -r.uniform(5, 11)])); br.append(P[-1]) if r.random() < .3 else None
    parts = [(*tube(np.array(P), .48, 5, cap=False), 0)]
    for q in br: Q = [q]; sg = r.choice((-1, 1)); [Q.append(Q[-1] + np.array([sg * r.uniform(2, 8), 0, -r.uniform(1, 7)])) for _ in range(6)]; parts.append((*tube(np.array(Q), lambda t: .24 * (1 - t) + .05, 4, cap=False), 0))
    v, f_, _ = merge(parts); bo = mesh("bolt", v, f_, bm_); [(setattr(bo, "location", (x, 0, z)), setattr(bo, "scale", (sx, 1, sz)), bo.keyframe_insert("location", frame=f), bo.keyframe_insert("scale", frame=f)) for f, x, z, sx, sz in ((a, 0, 0, 1, 1), (a + int(n * .45), 0, 0, 1, 1), (a + int(n * .46), -46, -4, -1.25, .82), (b, -46, -4, -1.25, .82))]; ty = lambda i: float(np.interp(T_[i], T_, Z[:, 1])); view(sc, [(f, (*cp(f), float(cz[i])), (tp(f)[0] * .6, tp(f)[1] + 1.2, .45 * ty(i) + .55 * float(cz[i]) + .12)) for i, f in enumerate(T_)] + ([(b, (*cp(b), float(cz[-1])), (tp(b)[0] * .6, tp(b)[1] + 1.2, .45 * ty(-1) + .55 * float(cz[-1]) + .12))] if T_[-1] != b else []), 24, focus=h["root"], fstop=9, roll={a: -16, a + n * .5: 14, b: -12}, shake=.012); sc.frame_set(a)


def S21(sc, a, b, pv):
    """Thirty years in one look. Days and nights race across her eye, and each time the light comes back she is older."""
    n = b - a; w = bpy.data.worlds.new("eyew"); sc.world = w; w.node_tree.nodes.clear(); g = NT(w); d = g.n("TexCoord")["Generated"]; s = g.n("SeparateXYZ", _0=d); st = a + n * .58; cyc = 7.0
    ph = lambda f: cyc * sm(f, a - n * .10, st) ** 1.0; day = lambda f: (.5 + .5 * math.cos(2 * math.pi * ph(f))) if f < st else 1.0; dv = g.value(1.0); F = range(a - 1, b + 2); key(dv, [(f, .03 + .97 * day(f) ** 1.3) for f in F]); c = g.ramp(g.n("MapRange", Value=s[2], From_Min=-1.0, From_Max=1.0)[0], [(0, (.002, .010, .020)), (.44, (.010, .050, .075)), (.52, (.10, .26, .32)), (.60, (.30, .52, .60)), (1, (.10, .26, .42))]); g.n("OutputWorld", Surface=g.n("Background", Color=c, Strength=g.m("MULTIPLY", dv, .75))[0]); sc.view_settings.exposure = .25; ages = (0.0, .35, .7, 1.0); sw = []
    for q in (1, 2, 3): tgt = {1: 2.5, 2: 4.5, 3: 6.5}[q]; sw.append(min(range(a, int(st)), key=lambda f: abs(ph(f) - tgt)))
    H_ = []
    for i, A in enumerate(ages):
        build(f"age{i}", adult=A, wet=.55, sandy=0); h = spawn(f"age{i}", size=1.0); swim(h, np.arange(a - 2, b + 3, 2), .18, .0, k=.12, path=lambda fr: ((0, 0, .004 * math.sin(fr * .05)), (0, 1.5 * math.sin(fr * .04), 0))); f0, f1 = ([a - 5] + sw)[i], (sw + [b + 9])[i]; obs = []; st_ = [h["root"]]
        while st_: o = st_.pop(); obs.append(o); st_ += list(o.children)
        for o in obs:
            if o.type == "MESH": [(setattr(o, "hide_render", hid), o.keyframe_insert("hide_render", frame=f)) for f, hid in ((a - 6, i > 0), (f0, False), (f1, True)) if not (f == a - 6 and i == 0)]
        H_.append(h)
    l = bpy.data.lights.new("day", "SUN"); l.angle = math.radians(3); lo = link(bpy.data.objects.new("day", l)); lo.rotation_mode = "QUATERNION"
    for f in F: p = 2 * math.pi * ph(f) if f < st else 2 * math.pi * cyc; e_ = day(f); lo.rotation_quaternion = V((.75, .55 * math.sin(p) + .30, .25 + .75 * max(0, math.cos(p)))).normalized().to_track_quat("Z", "Y"); lo.keyframe_insert("rotation_quaternion", frame=f); l.energy = .10 + 3.3 * e_ ** 1.5; l.color = (1.0, .62 + .32 * e_, .36 + .50 * e_); l.keyframe_insert("energy", frame=f); l.keyframe_insert("color", frame=f)
    area("win", (1.5, .9, .9), (.08, .7, .06), .7, 9, (.75, .92, 1.0), glossy=False); hs0, hs1 = 1.0, .84; E0, E1 = V((.095, .742, .066)), V((.082, .40 + .342 * .84, .056)); view(sc, [(a, tuple(E0 + V((.36, .07, .03))), tuple(E0 + V((0, -.010, -.006)))), (st, tuple(E1 + V((.29, .055, .025))), tuple(E1 + V((0, -.006, -.004)))), (b, tuple(E1 + V((.80, .34, .06))), tuple(E1 + V((-.02, .015, -.025))))], [(a, 50), (b, 46)], focus=[(a, tuple(E0)), (st, tuple(E1 + V((.01, 0, 0)))), (b, tuple(E1 + V((.01, 0, 0))))], fstop=9, roll={a: -4, b: 3}); sc.render.motion_blur_shutter = .2


# ------------------------------------------------------------------------------------------------ S22 to S24: home
def S22(sc, a, b, pv):
    """The same beach, the same Moon. This time something huge walks out of the sea."""
    seaward(sc, moon=(1.0, 4.2), stars=4, glow=1.4, moon_k=.55, size=2.7, cloud=.15); n = b - a; f, g = beach(sc, 0, -1.9, near=(1.3, 1.7), res=(480, 640), wet_y=-1.35, rough=.5); litter(f, (0, -2.5), 1.0, .9, 9000, big=(.0003, .0012)); surf(scale=.10); breaker(3.2, .45, .34, a=a, b=b, seed=2, glow=.5); breaker(7.5, .6, .45, a=a, b=b, seed=6); z = zf(f); build("big", adult=1.0, wet=.55, sandy=.15); h = spawn("big", size=AD); F = np.arange(a - 2, b + 3); pr = lambda fr: (fr - a) / 30 * .52 + .045 * math.sin(2 * math.pi * .9 * fr / 30 * 2); crawl(h, F, .9, 1.0, path=lambda fr: (.03, .55 - pr(fr), 180 + 2.5 * math.sin(fr * .09)), zfn=lambda x, y: max(z(x, y), -.05) + .022, k=1.25, lift=.045); nk = h["neck"]; [(setattr(nk, "location", (0, .452, .012)), setattr(nk, "rotation_euler", (math.radians(9 + 5 * math.sin(2 * math.pi * .9 * fr / 30)), 0, math.radians(7 * math.sin(fr * .045)))), nk.keyframe_insert("location", frame=fr), nk.keyframe_insert("rotation_euler", frame=fr)) for fr in F]
    r = np.random.default_rng(4); area("cool", (-1.7, -2.6, 1.3), (0, -.5, .3), .9, 52, COOL); area("warm", (1.6, 1.2, .9), (0, -.3, .3), .6, 34, WARM); area("face", (.5, -3.2, .5), (0, -.8, .2), .6, 9, COOL); e = empty("fp"); e.parent = h["neck"]; e.location = (0, .33, .05); zz = z(0, -2.4); view(sc, [(a, (-.30, -2.35, zz + .050), (.02, .0, zz + .14)), (a + n * .5, (-.42, -2.36, zz + .060), (.02, -.2, zz + .15)), (b, (-.66, -2.50, zz + .11), (.10, -1.20, zz + .15))], [(a, 40), (b, 29)], focus=e, fstop=7, roll={a: -5, b: 2}, shake=.006)


def S23(sc, a, b, pv):
    """The nest in section, like the dig at the start: she scoops with her back flippers, the eggs drop onto the pile, and the camera sinks with them."""
    landward(sc, moon=(-34, 20), stars=20, lamp=1.0, fill=.15); sc.view_settings.exposure = 1.0; n = b - a; f0 = lambda X, Y: beach_h(np.asarray(X, float), np.asarray(Y, float)); yc = -9.0; z0 = float(f0(np.array(0.), np.array(yc))); m, g = grain_sand(99, name="cutsand", k=.9, wall=True); mt, _ = grain_sand(99, name="topsand"); F = np.arange(a - 2, b + 3); egg0 = a + 36; cov = a + int(n * .74)
    xs = np.linspace(-.5, .5, 520); zs = np.linspace(-.62, 0, 420); X, Z = np.meshgrid(xs, zs); top = f0(X, X * 0 + yc); w = np.interp(Z, [-.62, -.43, -.40, -.33, -.25, -.16, -.06, 0], [.0, .0, .070, .118, .112, .072, .064, .085]) * (1 + .07 * fbm(X * 0, Z, 8, 3, 3)); hol = np.clip(1 - (np.abs(X + .006 * np.sin(Z * 17)) / np.maximum(w, .001)) ** 2, 0, 1) ** .5; D = .17 * hol * np.clip((Z + .435) / .03, 0, 1) + .006 * fbm(X, Z, 8, 4, 5) + .003 * fbm(X, Z, 45, 5, 4) + .0035 * np.sin((Z + .03 * fbm(X, Z, 3, 8, 3)) * 120) * (1 - hol); i = np.arange(X.size).reshape(X.shape); fastmesh("cut", np.stack([X, yc + D, top + Z], -1).reshape(-1, 3), np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4), m)
    ys = np.concatenate([np.linspace(0, .6, 260), np.linspace(.6, 12, 70)[1:]]); xx = np.concatenate([np.linspace(-16, -.5, 50)[:-1], np.linspace(-.5, .5, 360), np.linspace(.5, 16, 50)[1:]]); X2, Y2 = np.meshgrid(xx, ys); Yt = yc + Y2 + np.interp(X2, xs, D[-1]) * np.exp(-Y2 / .09); i = np.arange(X2.size).reshape(X2.shape); fastmesh("top", np.stack([X2, Yt, f0(X2, Yt)], -1).reshape(-1, 3), np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4), mt)
    build("big", adult=1.0, wet=.15, sandy=.55); h = spawn("big", size=AD); crawl(h, F, .25, 0, k=.1); [setattr(h[q], "scale", (.66, 1.12, 1.0)) for q in ("RR", "RL")]; hy = yc + .115
    for fr in F:
        t = (fr - a) / 30; dg = 1 - sm(fr, egg0 - 8, egg0 + 6); cu = sm(fr, cov - 4, cov + 10); h["root"].location = (.475, hy, z0 + .085 + .004 * math.sin(t * 5)); h["root"].rotation_euler = (math.radians(3), 0, math.radians(-90)); h["root"].keyframe_insert("location", frame=fr); h["root"].keyframe_insert("rotation_euler", frame=fr)
        for q, sd, p0 in (("RR", 1, 0), ("RL", -1, math.pi)): o = h[q]; s_ = math.sin(t * 6.5 + p0); act = max(dg, .75 * cu); o.rotation_euler = (math.radians(24 * sd * s_ * act), math.radians(sd * (16 + 20 * max(0, s_) * act)), math.radians(sd * (-58 - 24 * act * s_))); o.keyframe_insert("rotation_euler", frame=fr)
    em = egg_mat(); r = np.random.default_rng(8); v, f_ = lathe([(0, -1)] + [(math.sin(t), -math.cos(t)) for t in np.linspace(.08, math.pi - .08, 24)] + [(0, 1)], 40); E0 = mesh("egg", v, f_, em); EM = E0.data; bpy.data.objects.remove(E0); rad = .0212; P = []
    for lay in range(6):
        zz = -.395 + .034 * lay; rw = float(np.interp(zz, [-.43, -.40, -.33, -.25, -.16], [.03, .068, .110, .104, .070])) - rad * .9
        for k in range(90):
            x, y = r.uniform(-rw, rw), r.uniform(.022, .135); q = np.array([x, y, zz + r.uniform(-.004, .004)])
            if (x / rw) ** 2 + ((y - .02) / .14) ** 2 < 1.05 and all(np.linalg.norm(q - p) > rad * 1.86 for p in P): P.append(q)
    def egg(p): o = link(bpy.data.objects.new("egg", EM)); o.location = (p[0], yc + p[1], z0 + p[2]); o.scale = (rad * r.uniform(.96, 1.04), rad, rad * r.uniform(.94, 1.0)); o.rotation_euler = r.uniform(0, 6, 3); return o
    wf = lambda z_: np.interp(z_, [-.445, -.42, -.40, -.33, -.25, -.16], [.03, .052, .068, .112, .106, .072]); Q = np.stack([r.uniform(-.06, .06, 104), r.uniform(.03, .13, 104), np.linspace(-.42, .05, 104)], 1)
    for it in range(900):
        Q[:, 2] -= .0009
        for _ in range(3):
            D_ = Q[:, None] - Q[None]; L_ = np.linalg.norm(D_, axis=2) + np.eye(len(Q)); ov = np.clip(2 * rad * .985 - L_, 0, None) * (1 - np.eye(len(Q))); Q += (D_ / L_[..., None] * ov[..., None]).sum(1) * .42; w_ = np.maximum(wf(Q[:, 2]) - rad * .9, .004); Q[:, 0] = np.clip(Q[:, 0], -w_, w_); Q[:, 1] = np.clip(Q[:, 1], .020, np.maximum(.155 * np.sqrt(np.clip(1 - (Q[:, 0] / (w_ + rad)) ** 2, .05, 1)), .024)); Q[:, 2] = np.maximum(Q[:, 2], -.420 + rad * .9)
    P = list(Q)
    P = sorted(P, key=lambda p: p[2]); nf = 26; st = P[:max(0, len(P) - nf)]; [[(setattr(o, "hide_render", hid), o.keyframe_insert("hide_render", frame=fr)) for fr, hid in ((a - 3, True), (egg0 - 1, False))] for o in [egg(p) for p in st[:int(len(st) * .72)]]]; fall_ = st[int(len(st) * .72):] + P[len(st):]; fall_ = fall_[:40]
    for i, e_ in enumerate(fall_):
        t0 = egg0 - 4 + i * (cov + 2 - egg0) / len(fall_); s_ = np.array([.035 + r.normal(0, .004), .095 + r.normal(0, .004), .035]); o = egg(s_); sp = r.normal(0, 2.0, 3); fl = math.sqrt(2 * (s_[2] - e_[2]) / 3.0); [(setattr(o, "hide_render", hid), o.keyframe_insert("hide_render", frame=fr)) for fr, hid in ((a - 3, True), (max(a - 2, int(t0)), False))]
        for fr in range(a - 2, b + 3): t = (fr - t0) / 30; u = min(1, max(0, t / fl)); bo = .007 * abs(math.sin(min(1, max(0, (t - fl) / .2)) * math.pi)); o.location = (s_[0] + (e_[0] - s_[0]) * u, yc + s_[1] + (e_[1] - s_[1]) * u, z0 + s_[2] - (s_[2] - e_[2]) * u ** 2 + bo); o.rotation_euler = sp * min(max(t, 0), fl + .08); o.keyframe_insert("location", frame=fr); o.keyframe_insert("rotation_euler", frame=fr)
    for k in range(4): spray_sand((-.03 + .02 * k, yc + .08, z0 - .01), 1500, (.05, .30, .0), a - 6 + k * 10, 70 + k, None, dur=34, sp=.03, spread=.3, size=(.0003, .0012), g_=2.4)
    spray_sand((.0, yc + .08, z0 + .02), 16000, (.05, .03, .0), cov, 5, None, dur=46, sp=.045, spread=1.1, g_=2.2, size=(.0004, .0019)); ca = lambda nm, E_, loc, tg, sz, col, sy: area(nm, loc, tg, sz, E_, col, size_y=sy); ca("warm", 1.5, (.30, yc - .16, z0 - .12), (0, yc + .05, z0 - .28), .12, WARM, .4); ca("cool", 1.5, (-.34, yc - .28, z0 - .02), (0, yc + .05, z0 - .25), .14, COOL, .5); ca("rim", 9.0, (-.6, yc + .8, z0 + .9), (.2, yc + .1, z0 + .1), .4, COOL, .4); ca("moonk", 5.0, (.5, yc - 1.1, z0 + .8), (.1, yc + .1, z0 + .1), .4, WARM, .4)
    view(sc, [(a, (-.05, yc - .74, z0 + .12), (.050, yc + .08, z0 + .085)), (egg0, (-.03, yc - .70, z0 + .07), (.040, yc + .08, z0 + .045)), (cov, (.0, yc - .60, z0 - .20), (.005, yc + .08, z0 - .215)), (b, (.0, yc - .54, z0 - .22), (.0, yc + .08, z0 - .235))], [(a, 40), (egg0, 41), (cov, 34), (b, 36)], focus=[(a, (.03, yc + .09, z0)), (b, (0, yc + .07, z0 - .3))], fstop=1.0, roll={a: -5, b: 4}, shake=.006); sc.render.motion_blur_shutter = .2


def S24(sc, a, b, pv):
    """Her shadow slides off the nest as she goes back to the sea. Still sand, stars: the picture the film began with."""
    landward(sc); f, g = beach(sc, NEST[0], NEST[1], near=(.42, .55), res=(520, 680)); litter(f, (NEST[0], NEST[1] + .04), .30, .42, 22000); dune_grass(f); zz = zf(f)(*NEST); area("glow", (.30, NEST[1] + .60, .28 + zz), (NEST[0], NEST[1] + .05, zz), .30, 2.6, WARM); area("rim", (-.35, NEST[1] - .55, .55 + zz), (NEST[0], NEST[1], zz), .5, 3.0, COOL)
    n = b - a; build("big", adult=1.0, wet=.2, sandy=.6); h = spawn("big", size=AD); z = zf(f); F = np.arange(a - 2, b + 3); crawl(h, F, .8, .5, k=.9, path=lambda fr: (.10, NEST[1] + 1.05 + 1.5 * sm(fr, a - 20, b - 8) * (b - a) / 60, 4 * math.sin(fr * .05)), zfn=z);
    spray_sand((NEST[0], NEST[1] - .02, zz + .015), 2500, (.07, .10, .0), a - 6, 9, f, dur=26, sp=.05, spread=.5); [spray_sand((NEST[0] + dx, NEST[1] + dy, zz), nn, (.018, vz, .0), b - q, 90 + q, f, dur=q + 2 - q % 2, sp=.012, spread=.12) for dx, dy, nn, vz, q in ((.010, .000, 160, .07, 52), (-.004, .010, 220, .09, 38), (.002, .006, 260, .10, 24), (-.008, .012, 420, .13, 15), (.004, .006, 900, .18, 7))]; c, t = nest_view(f); view(sc, [(a, c + V((0, .02, .004)), t), (a + n * .75, c, t), (b, c, t)], 32, focus=[(a, (0, NEST[1] + .0, zz)), (b, (0, NEST[1] + .0, zz))], fstop=1.6)


SAMPLES = {}


def main():
    args = sys.argv[sys.argv.index("--") + 1:]; shot, out = args[0], args[1]; pv = "preview" in args; kw = dict(x.split("=") for x in args[2:] if "=" in x)
    sc = lib.reset(); base(sc, pv); a, b = rng(shot); globals()[shot](sc, a, b - 1, pv); fit()
    if not pv: sc.cycles.samples = int(kw.get("samples", SAMPLES.get(shot, 112)))
    elif "samples" in kw: sc.cycles.samples = int(kw["samples"])
    sc.render.resolution_percentage = int(kw.get("pct", 100)); os.makedirs(out, exist_ok=True); sc.frame_start, sc.frame_end = a, b - 1
    if "still" in kw:
        for f in map(int, kw["still"].split("+")): sc.frame_set(f); sc.render.filepath = os.path.join(out, f"{shot}_{f:04d}.jpg"); bpy.ops.render.render(write_still=True)
        return
    sc.frame_step = int(kw.get("every", 1)); sc.render.filepath = os.path.join(out, f"{shot}_"); bpy.ops.render.render(animation=True)


if __name__ == "__main__": main()
