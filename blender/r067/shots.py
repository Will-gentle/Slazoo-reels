"""Reel 067: 72 speakers make an ant float. One function per shot, cut to the words. Units: cm.
blender -b -P r067/shots.py -- S01 <out> [preview pct=30 samples=24 still=20+60 every=6]"""
import math, os, sys
sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]
from kit import *
import ant, field, lady, machine, things
import importlib.util
FPS = 30
# shot: (start, end) in seconds, from words.json
T = dict(S01=(0, 2.2), S02=(2.2, 4.0), S03=(4.0, 6.0), S04=(6.0, 9.6), S05=(9.6, 11.0), S06=(11.0, 13.2), S07=(13.2, 14.7), S08=(14.7, 16.0), S09=(16.0, 19.0), S10=(19.0, 23.2), S11=(23.2, 24.5), S12=(24.5, 25.8), S13=(25.8, 27.2), S14=(27.2, 30.6), S15=(30.6, 32.6), S16=(32.6, 35.6), S17=(35.6, 37.8), S18=(37.8, 40.4))
CUE = dict()
if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), "timing.json")): import json; _t = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "timing.json"))); T.update({k: tuple(v) for k, v in _t["T"].items()}); CUE.update(_t["CUE"])
F = lambda s: int(round(s * FPS))
def rng(s): return F(T[s][0]), F(T[s][1])
END = F(max(b for a, b in T.values()))
sm = lambda x, a=0.0, b=1.0: (lambda t: t * t * (3 - 2 * t))(max(0.0, min(1.0, (x - a) / (b - a))))
COOL, WARM, SOFT = (.72, .86, 1.0), (1.0, .60, .30), (1.0, .97, .93)


def post(sc, bloom=.35, threshold=1.2, disp=.012, gain=(1.02, 1.0, .985), lift=(.99, 1.0, 1.012)):
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "r028")); import env; env.post(sc, bloom=bloom, threshold=threshold, gain=gain, lift=lift)


def base(sc, pv, samples=112, **kw):
    lib.setup_render(sc, samples=samples, preview=pv); c = sc.cycles; c.max_bounces = 20; c.transmission_bounces = 18; c.transparent_max_bounces = 24; c.glossy_bounces = 6; c.volume_step_rate = 1.0 if not pv else 2.5; c.volume_max_steps = 512; c.sample_clamp_indirect = 6; c.use_light_tree = True; post(sc, **kw)


def lab(sc, hdr="machine_shop_02", light=.10, back=.045, rot=2.2, tint=(.55, .75, 1.0), bokeh=8, bench=True, props=False):
    """A dark workshop at night, thrown far out of focus; the machine stands on a walnut bench."""
    p = lib.A("hdri", hdr + ".hdr"); w = lib.world_hdri(sc, p, light, rot, back); g = NT(w); 
    for l in list(g.t.links):
        if l.from_node.type == "TEX_ENVIRONMENT" and l.to_node.type == "BACKGROUND": a, b = l.from_socket, l.to_socket; g.t.links.remove(l); g.t.links.new(g.mix(1.0, a, tint, "MULTIPLY"), b)
    if bench:
        o = lib.plane("bench", 220, 130, (0, 34, machine.FLOOR), mat=lib.pbr("bench", "black_walnut_veneer_01" if os.path.exists(lib.A("tex", "black_walnut_veneer_01_diff.jpg")) else "blue_metal_plate", scale=1.0, rough_mul=.75, coat=.25), uv_size=60)
    if bokeh:
        r = np.random.default_rng(bokeh)
        for i in range(15):
            c = [(1, .55, .22), (.25, .65, 1), (1, .72, .42)][i % 3]; m, g = mat("bk%d" % i, (0, 0, 0), .5, 0.0, Emission_Color=c, Emission_Strength=float(r.uniform(5, 19))); v, f = things.ball("b", float(r.uniform(.25, .7)), 16); o = mesh("bokeh", v + (float(r.uniform(-75, 75)), float(r.uniform(70, 140)), float(r.uniform(-14, 60))), f, m); o.visible_diffuse = o.visible_shadow = False


def rig(k=1.0, at=(0, 0, 0), s=1.0):
    """Macro lighting: cold strip behind, warm kicker, soft strip in front. s scales the set-up."""
    A = V(at); return [area("strip", A + V((-.6, 1.3, 1.5)) * s, at, .9 * s, 46 * k * s * s, COOL, size_y=.22 * s), area("kick", A + V((1.45, .75, -.15)) * s, at, .5 * s, 24 * k * s * s, WARM), area("front", A + V((-.9, -1.9, 1.1)) * s, at, .9 * s, 15 * k * s * s, SOFT, size_y=.2 * s)]


def machine_lights(k=1.0): return [area("mk", (-15, 12, 9), (0, 0, 0), 7, 3400 * k, COOL), area("mw", (17, 7, -3), (0, 0, -1), 5, 1900 * k, WARM), area("mf", (-6, -24, 15), (0, 0, 0), 12, 700 * k, SOFT)]


def ants(a, b, run=1.0, loop=True, look=0.0, clear=0.0, **kw):
    """The floating ant, keyed for the shot. Time runs on the reel's clock (and wraps), so the last shot flows into the first."""
    A = ant.build(**kw); r = A["root"]; r.rotation_mode = "XYZ"
    for f in range(a - 4, b + 6):
        t = (f if f < END - 90 else f - END) / FPS; ant.pose(A, f, t, run, look, clear=clear); r.location = (.012 * math.sin(3.1 * t), .010 * math.sin(2.3 * t + 1), .006 + .010 * math.sin(4.3 * t)); r.rotation_euler = (math.radians(4 * math.sin(1.7 * t)), math.radians(-5 + 5 * math.sin(1.3 * t + .4)), math.radians(HERO + 7 * math.sin(.9 * t))); r.keyframe_insert("location", frame=f); r.keyframe_insert("rotation_euler", frame=f)
    return A


HERO = -38
H0, H1 = ((.78, -1.72, -.82), (.0, 0, .30)), ((.40, -1.02, -.28), (.03, 0, .0)); L0, L1 = 20, 27


def hero(sc, a, b, keys, gain=.032, lens=30, fstop=5.0, **snd):
    lab(sc, bench=False); L = machine.levitator(); rig(1.0); area("bowl", (-3, -7, -2), (0, 1, 4.5), 2.5, 260, COOL); area("bowlw", (5.5, 2.5, 1.5), (0, 1, 5), 1.5, 160, WARM); o, K = machine.sound(gain, **snd); K["stand"].default_value = 1; M = machine.M; M["glow_top"].default_value = .9; M["glow_bot"].default_value = .9; A = ants(a, b); cam(sc, keys, lens, focus=[(a, (.06, -.12, .02)), (b, (.06, -.12, .02))], fstop=fstop, shake=.0025); return A, K


def S01(sc, a, b, pv): hero(sc, a, b, [(a, *H0), (b, *H1)], lens=[(a, L0), (b, L1)])


def S02(sc, a, b, pv):
    """Face to face: feelers, facets, jaws."""
    lab(sc, bench=False); machine.levitator(); rig(1.1); A = ants(a, b, look=4, clear=1.0); area('face', (1.5, -1.5, .9), (.25, -.15, 0), .7, 26, SOFT, size_y=.35); machine.M["glow_top"].default_value = .9; h = math.radians(HERO); d = np.array((math.cos(h), math.sin(h), 0)); s = np.array((-d[1], d[0], 0)); e = d * .25
    cam(sc, [(a, e + d * .95 - s * .75 + (0, 0, .10), e + (0, 0, .0)), (b, e + d * .72 - s * .40 + (0, 0, .02), e + d * .02 + (0, 0, -.01))], 50, focus=[(a, e + d * .05), (b, e + d * .06)], fstop=7.0, shake=.002)


def bench_props():
    def put(n, loc, rz, k=100.0, rx=0):
        p = lib.A("models", n, n + ".gltf")
        if not os.path.exists(p): return None
        old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=p); new = [o for o in bpy.data.objects if o not in old]; e = empty(n, (*loc[:2], machine.FLOOR + (loc[2] if len(loc) > 2 else 0))); e.scale = (k,) * 3; e.rotation_euler = (math.radians(rx), 0, math.radians(rz))
        for o in new:
            if o.parent is None: o.parent = e
        return e
    put("desk_lamp_arm_01", (-34, 34, 8.8), -35); put("retro_multimeter", (31, 27), -28); put("screwdrivers_02", (-15, -3, 1.4), 38); put("industrial_microscope", (34, 46), 20); put("book_encyclopedia_set_01", (-62, 74), 16); put("vintage_spacecraft_instrument", (-42, 34, 13.5), 30)


def S03(sc, a, b, pv):
    """Pull right back: one quiet machine on a bench at night. You can barely see the ant."""
    lab(sc, light=.07, back=.05); Lv = machine.levitator(); Lv["root"].rotation_euler = (0, 0, math.radians(27)); machine.M["glow_top"].default_value = 5.0; machine.M["glow_bot"].default_value = 5.0; machine_lights(.8); bench_props(); ants(a, b, hair=False); area("lampglow", (-22, 14, 26), (-6, 0, -7), 5, 2000, (1, .62, .30)); area("benchkey", (-14, -16, 26), (0, 0, -8), 9, 3300, (.62, .80, 1)); area("back", (26, 34, 26), (6, 26, -8), 9, 3800, (1, .62, .32)); area("antkey", (-3, 5, 4), (0, 0, 0), 1.2, 2600, COOL)
    P = []
    for i, c in enumerate((0, 1, 0, 1)): v, f = tube(curve([(2.6 + .1 * i, 2.6, -6.3), (4.4 + .2 * i, 3.4, -7.4), (7.5 + .2 * i, 3.2 + .35 * i, machine.FLOOR + .25), (13 + .2 * i, 6.5 + .4 * i, machine.FLOOR + .10), (22, 9 + .5 * i, machine.FLOOR + .10), (40, 8 + .5 * i, machine.FLOOR + .10)], 14), .085, 10); P.append((v, f, c))
    v, f, i = merge(P); mesh("leads", v, f, [machine.M["wr"], machine.M["wk"]], idx=i)
    cam(sc, [(a, (1.5, -6.5, .5), (0, 0, 0)), (a + (b - a) * .35, (5, -23, 3.4), (0, 0, -.8)), (b, (6.6, -33, 5.6), (0, 0, -1.5))], 46, focus=[(a, (0, 0, 0)), (b, (0, 0, 0))], fstop=5.0, roll=[(a, 0), (b, -1.2)])


def S04(sc, a, b, pv, end=False):
    """Along the speakers of the lower bowl, close enough to see the cones ring behind the mesh, ending square on one."""
    lab(sc, bench=False); L = machine.levitator(); S = field.seats(False); area("rake", (-5, 5, 1.5), (0, 0, -5.5), 2.0, 300, COOL, size_y=.5); area("rakew", (6, 1, .5), (0, 0, -5.5), 1.2, 170, WARM, size_y=.4); area("top", (0, -2, 5), (0, 0, -5), 1.6, 40, SOFT); M = machine.M; g = [(f, .5 + .5 * (1 + math.sin(f * 2.4))) for f in range(a - 2, b + 3)]; key(M["glow_bot"], g); i, j = 24, 21; p = S[i]; n = -p / np.linalg.norm(p); q = S[8]; nq = -q / np.linalg.norm(q)
    if end: cam(sc, [(a, p + n * 2.9 + (.5, -.5, 0), p), (b, p + n * 1.60, p)], 42, focus=[(a, p), (b, p)], fstop=6.0, roll=[(a, -16), (b, 0)], shake=.001); return
    q2, q3 = S[25], S[22]; m1, m2 = q2 * .80 + (0, -.3, .2), q3 * .80 + (-.2, -.2, .15); cam(sc, [(a, q + nq * 1.35 + (-1.3, -.9, .35), q + (.1, .1, 0)), (a + (b - a) * .5, (q + p) / 2 + nq * 1.3 + (-.2, -.7, .15), (q + p) / 2), (b, p + n * 1.7 + (.9, -.8, .3), p + (.35, .2, 0))], 40, focus=[(a, q), (a + (b - a) * .5, (q + p) / 2), (b, p)], fstop=3.6, roll=[(a, -12), (b, 6)], shake=.001)


def S19(sc, a, b, pv):
    """Push into one speaker until its round face fills the frame; the jet cuts in on the same circle."""
    S04(sc, a, b, pv, True)


def S05(sc, a, b, pv):
    """If you could hear it: the waves go past the ant like a gale."""
    A, K = hero(sc, a, b, [(a, (-2.05, -3.50, .62), (.0, 0, .04)), (b, (-1.40, -2.45, .36), (.02, 0, .0))], .62, 30, 5.5, front=(.5, .87, 0), sharp=3.2, clear=(-.40, .10)); K["stand"].default_value = 0; K["top"].default_value = 1; key(K["phase"], [(a - 5, 0), (b + 5, -2 * math.pi * 2.6 * (b - a + 10) / 30)]); 
    for c in K["phase"].id_data.animation_data.action.layers[0].strips[0].channelbags[0].fcurves if hasattr(K["phase"].id_data.animation_data.action, "layers") else K["phase"].id_data.animation_data.action.fcurves:
        for k in c.keyframe_points: k.interpolation = "LINEAR"
    r = A["root"]
    for f in range(a - 2, b + 4): r.location = V(r.location) + V((.006 * math.sin(f * 2.9), .005 * math.sin(f * 3.7), .007 * math.sin(f * 4.3))); r.keyframe_insert("location", frame=f)


def S06(sc, a, b, pv):
    """Match cut: round mesh to round fan, and it is a jet engine at full power."""
    w = lib.world_hdri(sc, lib.A("hdri", "hangar_interior.hdr"), .35, 1.2, .16); J, h = things.turbofan()
    for f in range(a - 3, b + 4): h.rotation_euler = (0, math.radians(11.5 * (f - a) + .16 * (f - a) ** 2), 0); h.keyframe_insert("rotation_euler", frame=f)
    area("jk", (-62, -52, 48), (0, 0, 0), 44, 1300000, COOL); area("jw", (64, -40, -22), (0, 0, 0), 30, 700000, WARM); area("jin", (0, -90, 60), (0, 0, 0), 30, 90000, SOFT); m, g = mat("heat", (0, 0, 0), .5, 0.0, Emission_Color=(1, .32, .06), Emission_Strength=2.2); v, f = lathe([(5.4, 0), (18, 0)], 96); mesh("core", v[:, [0, 2, 1]] + (0, 17, 0), f, m)
    cam(sc, [(a, (0, -58, 0), (0, 0, 0)), (b, (5, -34, -3), (.6, 0, .4))], 36, focus=[(a, (0, -2, 0)), (b, (0, -2, 0))], fstop=60, roll=[(a, 0), (b, 7)], shake=.012)
    r = np.random.default_rng(2); m, g = mat("streak", (.8, .85, .9), .3, 0.0, Emission_Color=(.7, .85, 1), Emission_Strength=.8)
    for i in range(70):
        an, rr = r.uniform(0, 6.28), r.uniform(6, 26); v, f = things.ball("d", float(r.uniform(.05, .13)), 10); o = mesh("grit", v, f, m); y0 = r.uniform(-150, 0)
        for fr in (a - 3, b + 4): y = y0 + 9.0 * (fr - a); o.location = (rr * math.sin(an), y, rr * math.cos(an)); o.keyframe_insert("location", frame=fr)


def waves(K, a, b, rate=1.7):
    key(K["phase"], [(f, -2 * math.pi * rate * (f - a) / FPS) for f in range(a - 3, b + 4)])


def S07(sc, a, b, pv):
    """Look up: 36 speakers scream down."""
    lab(sc, bench=False); machine.levitator(); rig(1.1); area("bowl", (-3, -6, -1), (0, 0, 5), 2.5, 170, COOL); area("belly", (-1.6, -.6, -1.5), (0, 0, 0), .8, 30, COOL, size_y=.3); o, K = machine.sound(.42, front=(-.2, .45, 1), sharp=2.6); K["top"].default_value = 1; waves(K, a, b); ants(a, b); key(machine.M["glow_top"], [(f, 2.2 + 1.6 * math.sin(f * 1.1)) for f in range(a - 2, b + 3)])
    cam(sc, [(a, (.55, -1.35, -2.9), (0, .12, 1.55)), (b, (.32, -1.0, -2.1), (0, .08, .85))], 24, focus=[(a, (0, 0, 3.5)), (b, (0, 0, 2.5))], fstop=6.5, roll=[(a, -10), (b, 5)])


def S08(sc, a, b, pv):
    """Look down: 36 scream up."""
    lab(sc, bench=False); machine.levitator(); rig(1.0); area("bowl", (-3, -6, 1), (0, 0, -5), 2.5, 170, COOL); o, K = machine.sound(.62, front=(-.2, .6, -1), sharp=2.6); K["bot"].default_value = 1; waves(K, a, b); ants(a, b); key(machine.M["glow_bot"], [(f, 2.4 + 1.7 * math.sin(f * 1.1)) for f in range(a - 2, b + 3)])
    cam(sc, [(a, (.6, -2.0, 2.7), (0, .1, -1.6)), (b, (.3, -1.35, 2.05), (0, .1, -1.35))], 24, focus=[(a, (0, 0, -3.5)), (b, (0, 0, -2.5))], fstop=6.5, roll=[(a, 10), (b, -5)])


def S09(sc, a, b, pv):
    """They meet, and the sound freezes into layers: the computed field of all 72 speakers."""
    lab(sc, bench=False, back=.03, bokeh=21); L = machine.levitator(); L["root"].rotation_euler = (0, 0, math.radians(27)); machine_lights(.42); rig(.7); ants(a, b, hair=not pv); o, K = machine.sound(.44, front=(0, 1, 0), clear=(-.45, -.12)); c = F(CUE.get("freezes", (a / 30 + b / 30) / 2)); waves(K, a, b, 1.5); key(K["top"], [(a, 1.0), (c - 5, 1.0), (c + 7, .05)]); key(K["bot"], [(a, 1.0), (c - 5, 1.0), (c + 7, .05)]); key(K["stand"], [(a, 0.0), (c - 6, .05), (c + 5, 1.25), (c + 20, 1.0)])
    for q in ("glow_top", "glow_bot"): machine.M[q].default_value = 2.0
    cam(sc, [(a, (2.2, -17.5, 1.6), (0, 0, 0)), (c, (1.2, -14.5, .8), (0, 0, 0)), (b, (-.4, -7.0, .15), (0, 0, 0))], 42, focus=[(a, (0, 0, 0)), (b, (0, 0, 0))], fstop=5.5)


def S10(sc, a, b, pv):
    """Something tiny drops through the layers and the quiet gap catches it."""
    lab(sc, bench=False, back=.03, bokeh=False); machine.levitator(); rig(1.5); area("beadrim", (1.4, 1.6, .9), (0, 0, .2), .5, 34, WARM, size_y=1.6); o, K = machine.sound(.13); K["stand"].default_value = 1; hit = F(CUE.get("gaps", a / 30 + 1.4)); g0 = .47; B = []
    for i, (z, dt, sz, x) in enumerate(((-g0, 0, .095, -.015), (0.0, 27, .105, .0), (g0, 47, .085, .02), (2 * g0, 63, .075, .0))):
        q = things.foam(sz); h = hit + dt
        for f in range(a - 3, b + 5):
            u = (f - h) / FPS
            zz = z + 1.9 * max(0, -u / .42) ** 1.0 * (1.35 - .35 * u / .42 if u < 0 else 1) if u < 0 else z - .17 * math.exp(-3.4 * u) * math.sin(19 * u); q.location = (x + .02 * math.sin(3 * u + i), .02 * math.cos(2.3 * u + i), min(zz, 6.0)); q.rotation_euler = (2.1 * u + i, 1.3 * u, 0); q.keyframe_insert("location", frame=f); q.keyframe_insert("rotation_euler", frame=f)
    cam(sc, [(a, (1.1, -4.4, 1.2), (0, 0, .60)), (hit, (.6, -3.7, .30), (0, 0, .14)), (b, (-.45, -3.1, .05), (0, 0, .18))], 44, focus=[(a, (0, 0, 0)), (b, (0, 0, 0))], fstop=6.5)


def sample(sc, a, b, make, spin, d=1.0, az=0.0, lens=40, anim=None, fs=7.5, back=.07):
    lab(sc, bench=False, light=.16, back=back); machine.levitator(); rig(1.25); area("under", (.3, -.4, -1.6), (0, 0, 0), .6, 16, (.4, .7, 1)); area("halo", (.2, 2.6, .3), (0, 0, 0), 1.1, 22, (.35, .6, 1), camera=False).visible_transmission = False; o, K = machine.sound(.022); K["stand"].default_value = 1; q = make(); q.rotation_mode = "XYZ"; r0 = V(q.rotation_euler)
    for f in range(a - 3, b + 4):
        t = (f - a) / FPS; q.location = (.006 * math.sin(5 * t), .004 * math.sin(4 * t), .008 * math.sin(7 * t)); q.rotation_euler = (r0[0] + spin[0] * t, r0[1] + spin[1] * t, r0[2] + spin[2] * t); q.keyframe_insert("location", frame=f); q.keyframe_insert("rotation_euler", frame=f)
        if anim: anim(q, f, t)
    c0, c1 = math.radians(az - 14), math.radians(az + 10); cam(sc, [(a, (1.25 * d * math.sin(c0), -1.25 * d * math.cos(c0), .20 * d), (0, 0, 0)), (b, (.95 * d * math.sin(c1), -.95 * d * math.cos(c1), .06 * d), (0, 0, 0))], lens, focus=[(a, (0, -.10, 0)), (b, (0, -.10, 0))], fstop=fs); return q


def S11(sc, a, b, pv): sample(sc, a, b, things.drop, (0, 0, .3), d=1.32, back=.20, anim=things.shiver)


def S12(sc, a, b, pv): sample(sc, a, b, things.ketchup, (.1, .15, 1.5), d=1.22, az=10)


def S13(sc, a, b, pv):
    def mk(): q = things.sapphire(); q.rotation_euler = (1.15, .25, .4); return q
    sample(sc, a, b, mk, (.35, .2, 1.1), d=1.16, az=-8)


def xian(sc, w=1.0, face=True):
    """The 2006 lab: daylight from tall windows, steel machine, a ladybird and an ant in their own gaps."""
    n = "aerodynamics_workshop"; lib.world_hdri(sc, lib.A("hdri", n + ".hdr"), .42 * w, float(os.environ.get("ROT", 3.14)), .50 * w); R = things.rig2006(3.0); win = area("win", (-7, 5, 5), (0, 0, 0), 4.4, 1150 * w, (.80, .91, 1.0), size_y=2.4); area("fil", (5, -8, 3), (0, 0, 0), 3, 130 * w, (1, .93, .84), size_y=.8); area("rim", (4, 6, 1), (0, 0, 0), 1.2, 520 * w, (1, .72, .44))
    if not face:                                             # close-ups: the window would mirror straight into the lens off the steel face
        c = bpy.data.collections.new("nowin"); c.objects.link(bpy.data.objects["face"]); win.light_linking.receiver_collection = c; c.collection_objects[0].light_linking.link_state = "EXCLUDE"
    return R


GA, GL = .52, -.50


def ladies(a, b, z=GL, yaw=-30, open_=None, beat=None, run=1.0, hair=True, at=None):
    A = lady.build(hair=hair); r = A["root"]; r.rotation_mode = "XYZ"
    for f in range(a - 3, b + 5):
        t = f / FPS; o = open_(f) if open_ else 0.0; bt = beat(f) if beat else 0.0; lady.pose(A, f, t, o, bt, run); p = at(f) if at else ((.02 * math.sin(2.1 * t), .015 * math.sin(1.7 * t), z + .014 * math.sin(3.7 * t)), (3 * math.sin(1.9 * t), -6 + 5 * math.sin(1.4 * t), yaw + 9 * math.sin(.8 * t))); r.location = p[0]; r.rotation_euler = [math.radians(q) for q in p[1]]; r.keyframe_insert("location", frame=f); r.keyframe_insert("rotation_euler", frame=f)
    return A


def S14(sc, a, b, pv):
    xian(sc); ladies(a, b); A = ants(a, b); e = empty("up", (0, 0, GA)); A["root"].parent = e
    cam(sc, [(a, (3.2, -13.5, 1.6), (0, 0, -.5)), (a + (b - a) * .5, (2.0, -8.6, .8), (0, 0, -.25)), (b, (1.15, -6.3, .20), (0, 0, -.12))], 46, focus=[(a, (0, 0, 0)), (b, (.05, -.2, 0))], fstop=6.0)


def S15(sc, a, b, pv):
    """Thirty minutes later: still walking on nothing, perfectly fine."""
    xian(sc, face=False); ladies(a, b, yaw=-28, run=1.25); A = ants(a, b); e = empty("up", (0, 0, GA)); A["root"].parent = e
    cam(sc, [(a, (.75, -2.5, -.62), (.0, 0, GL - .10)), (b, (1.55, -1.95, -.22), (.0, 0, GL - .10))], 48, focus=[(a, (.12, -.22, GL)), (b, (.16, -.18, GL))], fstop=7.0)


def S16(sc, a, b, pv):
    """Ladybirds can fly: the cases snap up, the wings unfold, and she's off."""
    xian(sc, face=False); c = F(CUE.get("fly", b / 30 - .6)); go = c + 7
    op = lambda f: sm(f, c - 12, c + 3) * (1 + .06 * math.sin((f - c) * 1.4) * math.exp(-max(0, f - c) / 6)); bt = lambda f: 62 * math.sin(2 * math.pi * 6.2 * (f - c + 4) / FPS) * sm(f, c - 4, c + 5)
    def at(f):
        t = f / FPS; u = max(0, f - go) / FPS; return ((.05 * math.sin(2 * t) + 1.5 * u ** 1.8, -.02 - 3.2 * u ** 1.7, GL + .014 * math.sin(3.7 * t) + 1.7 * u ** 1.6 - .05 * sm(f, c - 6, c) * (1 - sm(f, c, go + 3))), (4 * math.sin(2 * t) - 14 * u, -8 - 26 * sm(f, c - 4, go + 6), -24 + 5 * math.sin(.8 * t)))
    ladies(a, b, open_=lambda f: min(1.0, op(f)), beat=bt, at=at)
    cam(sc, [(a, (2.05, -1.55, .55), (.0, 0, GL + .06)), (c - 14, (1.80, -1.36, .50), (-.02, 0, GL + .03)), (go, (3.05, -2.45, .92), (-.02, 0, GL + .16)), (b, (3.4, -3.0, .75), (.20, -.3, GL + .36))], 46, focus=[(a, (.1, -.15, GL)), (go, (.1, -.15, GL + .05)), (b, (.35, -.7, GL + .4))], fstop=8.0)


def S17(sc, a, b, pv):
    """And somebody has to catch them: a glass jar comes down."""
    xian(sc); FL = -7.5; lib.plane("table", 120, 90, (0, 20, FL), mat=lib.pbr("table", "oak_veneer_01" if os.path.exists(lib.A("tex", "oak_veneer_01_diff.jpg")) else "blue_metal_plate", scale=1.0, rough_mul=.8, coat=.2), uv_size=50); c = F(CUE.get("catch", a / 30 + 1.2)); P0 = V((1.1, -3.0, FL + .32)); area("jarkey", (-1.2, -1.2, FL + 5.0), P0, 1.2, 150, (.85, .93, 1), size_y=.5); area("jarwarm", (4.6, -1.6, FL + 1.8), P0, .8, 90, (1, .68, .38), size_y=1.4)
    def at(f):
        u = (c - 5 - f) / FPS; w = max(0, u); land = 1 - sm(f, c - 14, c - 5); return ((P0.x - 2.2 * w ** 1.3, P0.y + 3.0 * w ** 1.2, P0.z + 3.4 * w ** 1.15 + .05 * math.sin(f * .9) * land), (0, -20 * land, -60 + 24 * land + (6 * math.sin(f * .3) if f > c else 0)))
    ladies(a, b, open_=lambda f: 1 - sm(f, c - 8, c + 3), beat=lambda f: 62 * math.sin(2 * math.pi * 6.2 * f / FPS) * (1 - sm(f, c - 9, c - 2)), at=at, run=.8); j = things.jar(.98, 2.35); j.cycles.use_motion_blur = False; area("jarrim", (P0.x - 3.2, P0.y + 2.4, FL + 2.6), P0 + V((0, 0, 1)), .5, 190, (.85, .93, 1), size_y=3.2)
    for f in range(a - 3, b + 5): u = (f - c) / FPS; h = 5.5 * max(0, -u / .30) ** 1.5 if u < 0 else .16 * math.exp(-9 * u) * abs(math.sin(24 * u)); j.location = (P0.x, P0.y, FL + .01 + min(h, 9)); j.rotation_euler = (math.radians(-14 * sm(-u, 0, .3)), math.radians(9 * sm(-u, 0, .3)), 0); j.keyframe_insert("location", frame=f); j.keyframe_insert("rotation_euler", frame=f)
    cam(sc, [(a, (3.6, -10.6, FL + 3.2), (.5, -2.2, FL + 2.5)), (c, (2.9, -10.4, FL + 2.3), (1.05, -2.9, FL + 1.15)), (b, (2.45, -9.9, FL + 1.9), (1.1, -3.0, FL + .70))], 46, focus=[(a, (1.1, -3, FL + .4)), (b, (1.1, -3.2, FL + .4))], fstop=6.5, shake=.002)


def S18(sc, a, b, pv):
    """Back to the ant, going nowhere, ending exactly on the first frame."""
    hero(sc, a, b, [(a, (-1.25, -1.30, .10), (.0, 0, .02)), (a + (b - a) * .5, (-.35, -1.75, -.55), (.01, 0, .16)), (b, *H0)], lens=[(a, 30), (b, L0)])


SAMPLES = {}


def main():
    args = sys.argv[sys.argv.index("--") + 1:]; shot, out = args[0], args[1]; pv = "preview" in args; kw = dict(x.split("=") for x in args[2:] if "=" in x)
    sc = lib.reset(); base(sc, pv); a, b = rng(shot); globals()[shot](sc, a, b - (0 if shot == "S18" else 1), pv)
    if not pv: sc.cycles.samples = int(kw.get("samples", SAMPLES.get(shot, 112)))
    elif "samples" in kw: sc.cycles.samples = int(kw["samples"])
    sc.render.resolution_percentage = int(kw.get("pct", 100)); os.makedirs(out, exist_ok=True); sc.frame_start, sc.frame_end = a, b - 1
    if "still" in kw:
        for f in map(int, kw["still"].split("+")): sc.frame_set(f); sc.render.filepath = os.path.join(out, f"{shot}_{f:04d}.jpg"); bpy.ops.render.render(write_still=True)
        return
    sc.frame_step = int(kw.get("every", 1)); sc.render.filepath = os.path.join(out, f"{shot}_"); bpy.ops.render.render(animation=True)


if __name__ == "__main__": main()
