"""Reel 069 shots: "Your spacesuit just sprang a leak. You have about 15 seconds."
Usage: shots.py -- <shot> <out_dir> [preview] [pct=N] [every=N] [still=FRAME[+FRAME]] [samples=N]
T holds shot start/end seconds on the reel timeline (from words.json); CUE holds the words that events land on."""
import math, os, sys, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix, Euler
import space, mouth, xray, chamber
from space import lib, key, val
import env                                                            # r028 helpers (compositor)
FPS = 30; V = Vector
T = {"S01": (0.0, 1.85), "S02": (1.85, 3.6), "S03": (3.6, 5.95), "S04": (5.95, 8.1), "S05": (8.1, 11.05), "S06": (11.05, 13.2), "S07": (13.2, 15.0),
     "S08": (16.1, 18.5), "S09": (18.5, 20.6), "S10": (20.6, 24.3), "S11": (24.3, 25.4), "S12": (25.4, 27.4), "S13": (27.4, 29.65), "S14": (29.65, 30.8), "S15": (30.8, 34.3), "S16": (34.3, 36.4)}
CUE = dict(tear=5.42, boil=7.61, popped=24.58, out=25.75, on=28.26)
F = lambda s: int(round(s * FPS))
def rng(k): a, b = T[k]; return F(a), F(b) + 1


def base(sc, preview, samples=96, bloom=.55, threshold=1.6, **kw):
    lib.setup_render(sc, samples=samples, preview=preview); cy = sc.cycles; cy.max_bounces = 32; cy.transmission_bounces = 32; cy.glossy_bounces = 6; cy.transparent_max_bounces = 32; cy.volume_step_rate = 1.0 if not preview else 3.0
    cy.use_light_tree = True; env.post(sc, bloom=bloom, threshold=threshold, **{"gain": (1.02, 1.0, .985), "lift": (.995, 1.0, 1.008), **kw})


def cam(sc, lens, keys, dof=None, fstop=2.8, roll=()):
    """keys: [(frame, pos, target)]; smooth eased path. dof: [(frame, distance)] or an object."""
    c = bpy.data.cameras.new("cam"); o = bpy.data.objects.new("cam", c); sc.collection.objects.link(o); sc.camera = o; c.lens = lens if not isinstance(lens, list) else lens[0][1]; c.clip_start = .01; c.clip_end = 30000; c.sensor_width = 36; c.sensor_fit = "VERTICAL"; c.sensor_height = 36
    if isinstance(lens, list):
        for f, v in lens: c.lens = v; c.keyframe_insert("lens", frame=f)
    rl = dict(roll)
    P = [(f, V(p), V(t)) for f, p, t in keys]; f0, f1 = P[0][0], P[-1][0]
    def cr(a, b, c_, d, t): return .5 * ((2 * b) + (c_ - a) * t + (2 * a - 5 * b + 4 * c_ - d) * t * t + (3 * b - a - 3 * c_ + d) * t ** 3)
    for f in range(f0, f1 + 1):
        i = max(j for j in range(len(P)) if P[j][0] <= f); i = min(i, len(P) - 2); t = (f - P[i][0]) / (P[i + 1][0] - P[i][0])
        q = [P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]]; p, g = (cr(*[x[k] for x in q], t) for k in (1, 2))
        rr = 0
        if rl:
            ks = sorted(rl); a = max([k for k in ks if k <= f], default=ks[0]); b = min([k for k in ks if k >= f], default=ks[-1]); u = 0 if a == b else (f - a) / (b - a); rr = rl[a] + (rl[b] - rl[a]) * u
        o.location = p; o.rotation_mode = "QUATERNION"; qn = (g - p).to_track_quat("-Z", "Y") @ Euler((0, 0, math.radians(rr))).to_quaternion()
        if f > f0 and qn.dot(last) < 0: qn = -qn
        last = qn.copy(); o.rotation_quaternion = qn; o.keyframe_insert("location", frame=f); o.keyframe_insert("rotation_quaternion", frame=f)
    if dof is not None:
        c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.aperture_blades = 9
        if isinstance(dof, list):
            for f, v in dof: c.dof.focus_distance = v; c.dof.keyframe_insert("focus_distance", frame=f)
        else: c.dof.focus_object = dof
    return o


LEAK, JET = (-.42, -.52, .74), (-.30, -.10, .62)                    # where the sleeve burst, and which way it blows (up and to his right)


def surf(ob, name, origin, direction):
    """First hit on a suit part from outside: point and normal in root space (posed rest)."""
    o = ob[name]; d = V(direction).normalized(); hit, p, n, i = o.ray_cast(V(origin) + d * 1.0, -d); assert hit, name; return p, n


def flyer(sc, sun_dir, sub, gain=1.0, leak=True, iss=None, spin=0.0, jet_start=-60, n=9000, disc=60.0, glint=1.0):
    """The hero set: astronaut (root at its waist), Earth, sky, and the leak on the right forearm."""
    space.sky(sc, sun_dir, disc=disc); space.earth(sub, sun_dir, gain, spin, glint); root, rig, ob, mats = space.suit("grab"); out = dict(root=root, rig=rig, ob=ob, mats=mats)
    if leak:
        B = rig.data.bones; e, w = B["foreR"].head_local, B["foreR"].tail_local; mid = e.lerp(w, .42); p, nr = surf(ob, "P03", mid, LEAK)
        name_tape(out); space.gear(out); out["tear"] = space.tear(p, nr, w - e, parent=root); jd = (nr + V(JET)).normalized(); out["leak"], out["jd"] = p, jd
        out["jet"] = space.jet(p + nr * .004, jd, n=n, start=jet_start, parent=root, spread=.19, size=(.0008, .0058)); out["plume"] = space.plume(p + nr * .002, jd, parent=root, length=1.0, r1=.26, dens=7.0)
    return out


def S01(sc, a, b, pv):
    """Already happening: the forearm has burst, the jet screams past the lens, Earth and his own hand in the visor."""
    w = flyer(sc, (-.74, -.30, .46), (25.2, -60.9), spin=188); r = w["root"]; r.location = (0, .12, -1.52)
    for f, q in ((a - 4, (-9, 20, -21)), (b + 4, (4, 3, -4))): r.rotation_euler = [math.radians(x) for x in q]; r.keyframe_insert("rotation_euler", frame=f)
    space.linear(r)
    for i, f in enumerate(range(a - 6, b + 12, 5)): pose(w["rig"], f, thighL=(9 * math.sin(i * .9), 0, 2 * math.sin(i * .7)), shinL=(15 * math.sin(i * .9 + 1.2), 0, 0), thighR=(9 * math.sin(i * .9 + 2.6), 0, 0), shinR=(15 * math.sin(i * .9 + 3.8), 0, 0))      # legs kick; the arms stay locked, so the hole never sinks into the sleeve
    elbows(w)
    for k in ("P28", "P29"): w["ob"][k].hide_render = True                     # two stray wire triangles on the chest
    cam(sc, 27, [(a, (-.26, -1.72, .74), (.02, 0, -.10)), (b, (-.14, -1.18, .60), (.02, 0, .04))], dof=[(a, 1.60), (b, 1.08)], fstop=8.0, roll=[(a, -13), (b, -6)])


def elbows(w):
    """Padded elbows of the suit's own cloth close the open sleeve ends; the ribbed joints would show through at this angle."""
    B = w["rig"].data.bones; fab = w["ob"]["P03"].data.materials[0]
    for s_, part in (("R", "P03"), ("L", "P02")):
        w["ob"]["bellow" + s_].hide_render = True; e, a_, w_ = B["fore" + s_].head_local, B["arm" + s_].head_local, B["fore" + s_].tail_local; d1, d2 = (e - a_).normalized(), (w_ - e).normalized(); bi = (d1 - d2).normalized()
        bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=40, radius=1, location=(0, 0, 0)); o = bpy.context.object; o.name = "elbow" + s_; o.data.materials.append(fab); bpy.ops.object.shade_smooth()
        o.parent = w["root"]; o.rotation_mode = "QUATERNION"; o.rotation_quaternion = d2.to_track_quat("Z", "Y"); o.scale = (.090, .090, .082); o.location = e + d2 * .035 + bi * .012
        tx = bpy.data.textures.new("elb" + s_, "CLOUDS"); tx.noise_scale = .35; d = o.modifiers.new("d", "DISPLACE"); d.texture = tx; d.strength = .10


def S02(sc, a, b, pv):
    """How alone you are: one small figure cartwheeling away from the station, winding a spiral of ice."""
    sun = (-.74, -.30, .46); space.sky(sc, sun, stars=.35); space.earth((21.2, -61.0), sun, spin=25); space.station((-30, 122, 40), (62, 18, -28))
    root, rig, ob, mats = space.suit("grab"); hub = bpy.data.objects.new("hub", None); sc.collection.objects.link(hub); root.parent = hub; root.location = (0, 0, -1.15); hub.rotation_mode = "QUATERNION"; ax = V((.25, 1, .12)).normalized(); w = 150.0; ph = 185; st = a - 130
    from mathutils import Quaternion
    for f in range(a - 2, b + 4): hub.rotation_quaternion = Quaternion(ax, math.radians(ph + w * (f - st) / FPS)); hub.keyframe_insert("rotation_quaternion", frame=f)
    w0 = dict(ob=ob, root=root, rig=rig, mats=mats); name_tape(w0); space.gear(w0); B = rig.data.bones; e, wr = B["foreR"].head_local, B["foreR"].tail_local; p, nr = surf(ob, "P03", e.lerp(wr, .42), LEAK); jd = (nr + V(JET)).normalized()
    space.jet(p + V((0, 0, -1.15)), jd, n=42000, spread=.10, speed=(1.2, 2.8), life=3.6, size=(.0025, .012), start=st, spin=(tuple(ax), w, ph), seed=5)
    cam(sc, 26, [(a, (1.4, -7.2, 1.5), (.1, 0, .35)), (b, (2.0, -9.4, 2.1), (.1, 0, .55))], roll=[(a, 12), (b, 17)])


def S03(sc, a, b, pv):
    """X-ray: a chest holding its breath. The lungs strain, then bright cracks open on 'tear'."""
    w = bpy.data.worlds.new("k"); sc.world = w; w.node_tree.nodes["Background"].inputs[0].default_value = (.004, .007, .014, 1)
    xray.skeleton(xray.bone_mat(), lambda n: any(k in n for k in ("skull", "rip", "spine", "clav", "scap", "humerus"))); xray.body(xray.ghost("skin", (.25, .62, 1.0), 3.2, .9, .006, .15, room=True))
    lm = xray.lung_mat(); L = xray.lungs(lm); tr = lib.principled("trachea", (.80, .72, .66, 1), .4, **{"Subsurface Weight": .4, "Subsurface Scale": .005}); space.tube("trachea", [(0, -.105, 1.592), (0, -.070, 1.600), (0, -.044, 1.578), (0, -.034, 1.52), (0, -.022, 1.44), (0, -.012, 1.375)], .0088, tr, ribs=210, rib=.07)
    for s in (1, -1): space.tube("bronchus", [(0, -.012, 1.378), (s * .022, -.010, 1.350), (s * .048, -.008, 1.332)], .0066, tr, ribs=210, rib=.07)
    n = F(CUE["tear"]) - 11
    key(lm, "strain", [(a, 0.0), (n, 1.0)]); key(lm, "rip", [(a, 0.0), (n - 1, 0.0), (n + 5, .42), (n + 14, .80), (b, 1.0)])
    for o in L:
        for f, k in ((a, .82), (n - 2, .955), (n + 3, .985), (b, .975)): o.scale = (k, k, k); o.keyframe_insert("scale", frame=f)
    for nm, loc, size, e, c in (("k", (-.5, -.8, 1.75), .3, 5.0, (.75, .9, 1)), ("r", (.7, .5, 1.5), .4, 9, (.35, .6, 1)), ("w", (.45, -.7, 1.0), .25, 3.0, (1, .6, .45))):
        o = lib.area_light(nm, loc, (0, 0, 0), size, e, c); o.rotation_euler = (V((0, 0, 1.32)) - V(loc)).to_track_quat("-Z", "Y").to_euler()
    cam(sc, 50, [(a, (-.34, -1.05, 1.42), (0, 0, 1.36)), (b, (.14, -.76, 1.38), (0, 0, 1.335))], dof=[(a, 1.05), (b, .70)], fstop=4.0, roll=[(a, 4), (b, -2)])


def S04(sc, a, b, pv):
    """Inside your own mouth, looking out at Earth: one bubble, ten, then everywhere by 'boil'."""
    t, s, w, fld = mouth.tongue(.0062 if not pv else .0085); mouth.teeth(); mouth.lips(); mouth.beyond(); mouth.light(sc)
    key(w, "boil", [(a, 0.0), (a + 20, .15), (b, 1.0)])
    mouth.bubbles(fld, a - 4, F(CUE["boil"]) + 2, n=2300, focus=(.10, -.1, .60), rmax=.17); mouth.spray(fld, a + 10, b)
    cam(sc, 24, [(a, (.50, 3.1, 1.95), (.0, -1.4, .40)), (b, (.28, 1.75, 1.26), (.03, -1.4, .34))], dof=[(a, 2.9), (b, 1.7)], fstop=.45, roll=[(a, 5), (b, -2)])


def S05(sc, a, b, pv):
    """Lower and closer: a bubble the size of a pea swells beside the lens with Earth upside down in it, and bursts."""
    t, s, w, fld = mouth.tongue(.0062 if not pv else .0085); mouth.teeth(); mouth.lips(); mouth.beyond(1.15); mouth.light(sc); key(w, "boil", [(a, 1.0)])
    B0 = (.05, -.35); mouth.bubbles(fld, a - 60, a - 10, n=1300, focus=(.05, -.2, .7), rmax=.13, seed=6, keep=lambda x, y, r: math.hypot(x - B0[0], y - B0[1]) > r + .42)
    mouth.hero_bubble(fld, B0, a, F(10.72), .40); mouth.spray(fld, a - 30, a - 5, seed=12)
    cam(sc, 30, [(a, (.46, 1.42, .98), (.06, -.60, .36)), (b, (-.12, 1.02, .82), (.03, -.60, .36))], dof=[(a, 1.62), (b, 1.25)], fstop=.85, roll=[(a, -3), (b, 3)])


def S06(sc, a, b, pv):
    """X-ray again: vapour bubbles fill you and you swell, until your skin stops it."""
    w = bpy.data.worlds.new("k"); sc.world = w; w.node_tree.nodes["Background"].inputs[0].default_value = (.004, .007, .014, 1); f1 = F(12.05); f2 = F(12.85)
    xray.skeleton(xray.bone_mat()); g = xray.ghost("skin", (.25, .62, 1.0), 2.8, 1.0, .010, .15, room=True); bd = xray.body(g); bpy.context.view_layer.update(); xray.vapour(bd, a - 4, f1 + 6)
    d = bd.modifiers.new("d", "DISPLACE"); d.mid_level = 0.0; d.direction = "NORMAL"; d.vertex_group = "swell"; sm = bd.modifiers.new("cs", "SMOOTH"); sm.factor = .5; sm.iterations = 6
    for f, v in ((a, .004), (f1, .046), (f2, .060), (f2 + 3, .056), (b + 2, .058)): d.strength = v; d.keyframe_insert("strength", frame=f)
    key(g, "on", [(a, .9), (f2 - 3, 1.15), (f2, 2.6), (b, 1.6)])
    for nm, loc, size, e, c in (("k", (-.8, -1.2, 1.9), .4, 8, (.75, .9, 1)), ("r", (1.0, .8, 1.5), .5, 14, (.35, .6, 1))):
        o = lib.area_light(nm, loc, (0, 0, 0), size, e, c); o.rotation_euler = (V((0, 0, 1.25)) - V(loc)).to_track_quat("-Z", "Y").to_euler()
    cam(sc, 40, [(a, (.46, -.92, 1.50), (0, 0, 1.44)), (b, (-.10, -1.08, 1.46), (0, 0, 1.445))], roll=[(a, -4), (b, 2)])


def S07(sc, a, b, pv):
    """Your eyes: through the inside of the visor as it ices over; hands out, Earth wheeling past, the station leaving."""
    sun = (-.62, .42, .52); space.sky(sc, sun, stars=.3); space.earth((21.8, -61.2), sun, spin=205); space.station((14, -92, 22), (70, 30, 40)); w = flyer_suit(sc); r = w["root"]; hub = bpy.data.objects.new("hub", None); sc.collection.objects.link(hub); r.parent = hub; r.location = (0, 0, -1.72)
    for k, o in w["ob"].items():                                  # from in here you only see your own arms
        if o.type == "MESH" and k not in ("P02", "P03", "P17", "P18", "bellowL", "bellowR"): o.visible_camera = o.visible_glossy = False
    q = ar((.55, -.05, .35), (.12, -.40, -.25), .5, 5.5, (.62, .78, 1)); q.parent = hub; q.visible_glossy = False      # Earthlight into the shadow side of his left arm
    space.helmet_inside(hub, [(a, .02), (a + 25, .26), (b, .66)])
    for f, rx, ry, rz in ((a - 5, 6, -10, -4), (b + 5, -26, 16, 14)): hub.rotation_euler = [math.radians(x) for x in (rx, ry, rz)]; hub.keyframe_insert("rotation_euler", frame=f)
    space.linear(hub); c = cam(sc, 17, [(a, (0, .085, .0), (0, -1, -.10)), (b, (0, .080, -.004), (.05, -1, -.16))]); c.parent = hub; c.data.clip_start = .004


def S08(sc, a, b, pv):
    """Houston, 1966: a bank-vault of a door, one lit window, and a man in a moon suit behind the glass."""
    m = chamber.door(); lit = space.suit("stand"); retro(lit); r = lit[0]; r.location = (.03, .95, -.52); r.rotation_euler = (0, 0, math.radians(-8))
    chamber.painted("VACUUM CHAMBER", .118, chamber.CZ + 1.00, (.80, .78, .68)); chamber.painted("DANGER  KEEP CLEAR", .078, chamber.CZ + .64, (.70, .05, .03)); chamber.box("wallback", (0, 4.0, 4.0), (16, .1, 14), chamber.paint("bay", (.20, .23, .22), .3, .6), 0)
    chamber.box("floor", (0, -3, -.52), (12, 12, .1), chamber.paint("floorp", (.17, .17, .16), .5, .30, 1.2), 0); hdri(sc, .10)
    for x, z in ((-1.95, 2.2), (2.02, 1.2)): space.tube("cond", [(x, .5, -.4), (x, .5, z), (x * 1.15, .5, 4)], .045, m["trim"])
    for p, e, c, sz in (((-.7, .2, 1.9), 22, (1, .78, .50), .25), ((.8, 1.9, 1.5), 40, (.60, .84, 1), .5), ((-.5, 2.6, 2.4), 60, (1, .78, .5), .5)): ar(p, r.location + V((0, 0, 1.6)), sz, e, c)
    ar((-2.6, -2.2, 3.9), (0, -.3, 1.2), .5, 85, (1, .78, .50)); ar((3.0, -2.2, 1.0), (0, -.3, 1.1), 1.0, 14, (.50, .70, 1.0)); ar((0, -1.6, 4.4), (0, -.4, 1.4), .3, 26, (1, .86, .66))
    z = chamber.CZ; cam(sc, 34, [(a, (-.95, -4.3, z + .35), (.0, 0, z + .10)), (b, (-.12, -2.15, z + .06), (0, .2, z + .08))], dof=[(a, 3.9), (b, 2.3)], fstop=2.8, roll=[(a, -3), (b, 0)])


def S09(sc, a, b, pv):
    """Face to face with him: only the drum's lamps curving across a black visor."""
    m = chamber.inside(e=.30); s = space.suit("stand"); retro(s); s[0].location = (0, .2, 0); hoses(s, m); hdri(sc, .015); H = V((0, 0, 1.73)); ar((-1.0, -1.3, 2.25), H, .30, 13, (1, .80, .55)); ar((1.1, .7, 1.9), H, .4, 26, (.55, .75, 1))
    cam(sc, 60, [(a, (.42, -1.55, 1.62), (0, 0, 1.70)), (b, (.12, -1.22, 1.70), (0, 0, 1.70))], dof=[(a, 1.45), (b, 1.08)], fstop=2.8, roll=[(a, 3), (b, -1)])


def S10(sc, a, b, pv):
    """The whole test: a man in a steel drum on one red hose. The lens rides the hose up to his chest."""
    m = chamber.inside(e=.30); s = space.suit("stand"); retro(s); s[0].location = (0, .2, 0); hoses(s, m); hdri(sc, .015); ar((-.9, -1.9, 2.3), (0, .1, 1.3), .4, 24, (1, .80, .55)); ar((1.0, 1.5, 2.1), (0, .1, 1.5), .4, 44, (.55, .78, 1))
    sway(s, a, b); cam(sc, 26, [(a, (-.72, -2.75, .62), (.05, .1, 1.05)), ((a + b) // 2, (.55, -2.2, .95), (.05, .1, 1.18)), (b, (.50, -1.15, 1.30), (.09, .02, 1.36))], dof=[(a, 2.9), ((a + b) // 2, 2.3), (b, 1.18)], fstop=2.8, roll=[(a, -5), (b, 3)])


def S11(sc, a, b, pv):
    """'Popped off': the red collar kicks loose and the air goes with it."""
    f = F(CUE["popped"]); chamber.coupling(None, pop=f); fb = space.fabric("suitfab", (.80, .74, .63)); chamber.panel(fb); hdri(sc, .15, "machine_shop_02")
    j = space.jet((0, -.050, 0), (.05, -1, .10), n=9000, spread=.34, speed=(.5, 2.6), life=.55, size=(.00015, .0011), start=f, seed=8); pl, pm = space.plume((0, -.048, 0), (.05, -1, .10), length=.42, r1=.15, dens=9); key(pm, "on", [(a, 0.0), (f - 1, 0.0), (f + 1, 1.3), (b, .7)])
    ar((-.30, -.35, .32), (0, -.05, 0), .10, 3.0, (1, .82, .60)); ar((.40, -.12, .10), (0, -.05, 0), .16, 2.2, (.55, .76, 1)); ar((.05, .10, .45), (0, -.06, 0), .08, 3.0, (1, .95, .9))
    cam(sc, 60, [(a, (-.36, -.36, .12), (.01, -.085, -.018)), (f - 1, (-.34, -.35, .115), (.01, -.085, -.018)), (f + 5, (-.33, -.40, .125), (.035, -.125, -.010)), (b, (-.32, -.44, .13), (.050, -.140, -.012))], dof=[(a, .44), (b, .48)], fstop=8.0, roll=[(a, -6), (f, -6), (f + 2, -3), (b, -5)])


def S12(sc, a, b, pv):
    """His knees go, he topples back like dropped laundry, and the lens rises over him where he lies with the lamps in his visor."""
    m = chamber.inside(); s = space.suit("stand"); retro(s); r = s[0]; hdri(sc, .02); fall(s, a - 4, b - 14); hoses(s, m, loose=(a, b)); H = a - 4 + int(.80 * (b - 10 - a))
    ar((-.9, -1.9, 2.3), (0, .3, 1.0), .4, 40, (1, .82, .58)); ar((1.0, 1.9, 2.2), (0, 1.0, .5), .4, 60, (.60, .80, 1)); ar((-.5, 1.2, 2.45), (0, 1.3, .3), .5, 34, (1, .86, .66))
    cam(sc, 21, [(a, (-.72, -1.75, .55), (.02, .15, 1.22)), ((a + H) // 2, (-.70, -1.55, .80), (.04, .40, 1.02)), (H, (-.62, -1.00, 1.32), (.06, .98, .42)), (b, (-.50, -.62, 1.60), (.06, 1.18, .30))], dof=[(a, 2.0), (H, 2.1), (b, 2.1)], fstop=4.0, roll=[(a, 5), (H - 1, 2), (H + 2, -5), (H + 6, -1), (b, -3)])


def S13(sc, a, b, pv):
    """'They got the air back on': the altitude needle falls out of the red and the room lights up."""
    f = F(CUE["on"]); g = [(a, 121)] + [(q, 121 + 1.2 * math.sin(q * 1.7)) for q in range(a + 3, f - 6, 3)] + [(f - 4, 120), (f + 6, 74), (f + 16, 34), (f + 26, 15.5), (f + 32, 13.2), (b + 4, 14)]
    chamber.gauge((0, 0, 0), .115, g); p = chamber.paint("panel", (.20, .28, .25), .22, .35, 6.0); chamber.box("panel", (0, .035, 0), (1.6, .05, 1.6), p, .004); st = space.metal("steel", (.58, .57, .55), .30); chamber.bolts("pb", [(x, .008, z) for x in (-.21, .21) for z in (-.24, .24)], [(0, -1, 0)] * 4, .010, st)
    chamber.stencil("CHAMBER", .030, (0, .0085, .172)); chamber.stencil("REPRESS", .026, (0, .0085, -.335), (.75, .10, .05)); chamber.gauge((.31, 0, .16), .055, [(a, 20), (b, 130)]); chamber.gauge((.31, 0, -.02), .055, [(a, 100), (f, 100), (b, 40)])
    chamber.lathe("vl", [(0, -.05), (.030, -.05), (.033, -.045), (.033, -.030), (.012, -.028), (.012, .01)], chamber.paint("rk", (.55, .04, .03), .3, .3), 64, at=(0, 0, -.25)); hdri(sc, .05, "machine_shop_02")
    k = lambda e: [(a, e * .30), (f - 4, e * .30), (f + 4, e * .75), (f + 12, e), (b, e)]
    for loc, e, c, sz in (((-.5, -.6, .55), 14, (1, .80, .55), .18), ((.6, -.5, .1), 7, (.55, .76, 1), .3)):
        o = ar(loc, (0, 0, 0), sz, e, c)
        for q, v in k(e): o.data.energy = v; o.data.keyframe_insert("energy", frame=q)
    cam(sc, 55, [(a, (-.24, -.72, -.06), (.03, 0, -.01)), (b, (.05, -.60, .02), (.01, 0, .0))], dof=[(a, .75), (b, .60)], fstop=4.0, roll=[(a, -5), (b, 2)])


def S14(sc, a, b, pv):
    """'Home for lunch': his helmet, a flask, a sandwich with one bite gone."""
    t = chamber.paint("bench", (.20, .27, .25), .24, .30, 5.0); chamber.box("bench", (0, .1, -.02), (1.6, .9, .04), t, .006); chamber.lunch((.02, -.02, 0)); s = space.suit("stand"); retro(s); r = s[0]
    for k, o in s[2].items():
        if o.type == "MESH" and k not in ("P21", "P25", "P15", "P16", "P23", "P13", "P14"): o.hide_render = True
    r.location = (.02, .56, -1.578); r.rotation_euler = (math.radians(-4), 0, math.radians(20)); hdri(sc, .55, "machine_shop_02", 2.2); ar((-.9, -.4, .9), (0, .1, .1), .35, 22, (1, .86, .64)); ar((.9, .7, .7), (0, .1, .1), .4, 12, (.6, .8, 1))
    cam(sc, 45, [(a, (.12, -.86, .40), (.045, .10, .105)), (b, (.06, -.76, .33), (.045, .10, .105))], dof=[(a, .92), (b, .80)], fstop=3.2)


def S15(sc, a, b, pv):
    """'Bubbling': the last thing he knew. The same tongue, 1966 lamp light, so close each bubble is a planet."""
    t, s, w, fld = mouth.tongue(.0062 if not pv else .0085); mouth.teeth(); mouth.lips(); mouth.beyond_lamps(); L = mouth.light(sc, warm=True); key(w, "boil", [(a, .3), (b, 1.0)])
    mouth.bubbles(fld, a - 30, F(33.5), n=1500, focus=(.0, -.5, .5), rmax=.15, seed=14); mouth.spray(fld, a - 10, b, seed=15)
    cam(sc, 35, [(a, (-.70, 1.75, 1.45), (.0, -.75, .18)), (b, (.10, .78, .84), (.0, -.75, .16))], dof=[(a, 2.3), (b, 1.35)], fstop=.80, roll=[(a, 6), (b, -4)])


def puncture(o, p, nr, al, root):
    """Splits the sleeve's own mesh: cloth puckers up round a small dark slit, silver layers show inside, threads fray."""
    import random; rn = random.Random(7); sd = nr.cross(al).normalized(); al = sd.cross(nr).normalized(); Mi = o.matrix_local.inverted() if o.parent else Matrix.Identity(4); bm = bmesh.new(); bm.from_mesh(o.data)
    for R in (.040, .032, .024, .019, .016, .014):
        L_ = max((e_.calc_length() for f in bm.faces if (f.calc_center_median() - p).length < R * .6 for e_ in f.edges), default=1)
        if L_ < .00045: break
        ed = {e_ for f in bm.faces if (f.calc_center_median() - p).length < R for e_ in f.edges}; bmesh.ops.subdivide_edges(bm, edges=list(ed), cuts=2 if R > .03 else 1, use_grid_fill=True)
    bm.faces.ensure_lookup_table(); hole = lib.principled("hole", (.003, .003, .004, 1), .9); foil = lib.principled("foil", (.50, .51, .53, 1), .32, 1.0); base = len(o.data.materials); o.data.materials.append(foil); o.data.materials.append(hole); mv = []
    prof = lambda q: ((q - p).dot(al), (q - p).dot(sd))
    def rad(x, y): t = math.atan2(y * 2.1, x); return math.hypot(x / .0100, y / .0046) * (1 + .10 * math.sin(3 * t + 1) + .07 * math.sin(7 * t) + .04 * math.sin(13 * t + 2)), t
    for v in bm.verts:
        d = v.co - p
        if d.length > .045 or abs(d.dot(nr)) > .02: continue
        x, y = prof(v.co); k, t = rad(x, y)
        if k < 1: h = -.0065 * (1 - k ** 3) + .0016 * k ** 6
        else: h = .0016 * math.exp(-(k - 1) / .55) * (1 + .5 * math.sin(5 * t + .6)) + .0008 * math.exp(-(k - 1) / 1.6) * math.sin(9 * t + 1.7 * math.sin(2 * t)) * min(1, (k - 1) * 3)
        mv.append((v, h))
    for f in bm.faces:
        c = f.calc_center_median()
        if (c - p).length < .02 and abs((c - p).dot(nr)) < .02:
            k, t = rad(*prof(c)); f.material_index = base + 1 if k < .90 else base if k < .97 else f.material_index
    for v, h in mv: v.co += nr * h
    bm.to_mesh(o.data); bm.free(); o.data.shade_smooth()
    white = lib.principled("thread", (.80, .79, .76, 1), .8)
    for i in range(22):                                                                                # frayed threads leaning out of the split
        t = rn.uniform(0, 2 * math.pi); q = p + al * .0098 * math.cos(t) + sd * .0045 * math.sin(t); out = (al * math.cos(t) * .5 + sd * math.sin(t)).normalized(); ln = rn.uniform(.0015, .0042); c = nr.cross(out) * rn.uniform(-.0012, .0012)
        th = space.tube("thread", [q + nr * .0008, q + out * ln * .35 + nr * ln * .55 + c, q + out * ln * rn.uniform(.5, 1.0) + nr * ln * rn.uniform(.5, 1.1) + c * 2.5], rn.uniform(.00010, .00018), white, seg=8); th.parent = root


def S16(sc, a, b, pv):
    """'If you ever hear a hiss': a pinprick in the sleeve, one thread of ice. Then the reel starts again."""
    w = flyer(sc, (-.74, -.30, .46), (20.4, -61.5), spin=25, leak=False, glint=0); r = w["root"]; r.location = (0, 0, -1.55); r.rotation_euler = [math.radians(x) for x in (-14, 12, -6)]; bpy.context.view_layer.update()
    for k, o in w["ob"].items():                                  # only the sleeve and Earth: anything else behind it is just a white blur
        if o.type == "MESH" and k not in ("P03", "bellowR"): o.hide_render = True
    B = w["rig"].data.bones; e, wr = B["foreR"].head_local, B["foreR"].tail_local; p, nr = surf(w["ob"], "P03", e.lerp(wr, .42), LEAK); jd = (nr + V(JET)).normalized(); f = F(35.45)
    puncture(w["ob"]["P03"], p, nr, (wr - e).normalized(), r); space.jet(p + nr * .001, jd, n=5200, spread=.050, speed=(.35, 1.2), life=.6, size=(.00018, .0009), start=f - 22, ramp_up=30, parent=r, seed=3)
    for o in bpy.data.objects:
        if o.name.startswith(("jet", "ice", "grain", "flake")): o.visible_shadow = False                    # its shadow drew a black crack down the sleeve
    pl, pm = space.plume(p + nr * .004, jd, length=.5, r1=.045, dens=1.6, parent=r); pl.visible_shadow = False; key(pm, "on", [(a, 0.0), (f - 20, 0.0), (b, 1.0)])
    M3 = r.matrix_world.to_3x3(); q = r.matrix_world @ p; n_ = (M3 @ nr).normalized(); u = (M3 @ (wr - e)).normalized(); sd = n_.cross(u).normalized()
    ar(q + sd * .5 + n_ * .12 + u * .2, q, .45, 3.2, (.62, .78, 1))          # Earthlight on the near, shadowed side of the sleeve
    cam(sc, 50, [(a, q + sd * .30 + u * .10 + n_ * .17, q + n_ * .058), (b, q + sd * .20 + u * .04 + n_ * .105, q + n_ * .048)], dof=[(a, .36), (b, .235)], fstop=8.0, roll=[(a, 0), (b, 0)])


# ---- small helpers for the shots above
def ar(loc, tgt, size, e, c=(1, 1, 1)):
    o = lib.area_light("ar", loc, (0, 0, 0), size, e, c); o.rotation_euler = (V(tgt) - V(loc)).to_track_quat("-Z", "Y").to_euler(); return o


def hdri(sc, k, name="machine_shop_02", rot=.6): return lib.world_hdri(sc, lib.A("hdri", name + ".hdr"), k, rot, bg_strength=.0 if k < .3 else k)


def flyer_suit(sc):
    root, rig, ob, mats = space.suit("grab"); B = rig.data.bones; e, w = B["foreR"].head_local, B["foreR"].tail_local; p, nr = surf(ob, "P03", e.lerp(w, .42), LEAK); jd = (nr + V(JET)).normalized()
    space.tear(p, nr, w - e, parent=root); space.jet(p + nr * .004, jd, n=9000, start=-60, parent=root); space.plume(p + nr * .002, jd, parent=root); return dict(root=root, rig=rig, ob=ob, mats=mats)


def name_tape(w):
    """The flash on his chest says YOU."""
    q0, q1 = (surf(w["ob"], "P01", (x, 0, 1.150), (0, -1, 0))[0] for x in (-.062, .062)); p, n = surf(w["ob"], "P01", (0, 0, 1.150), (0, -1, 0)); TS = (q1 - q0).normalized(); n = (n - TS * n.dot(TS)).normalized(); p = min(((q0 + q1) / 2, p), key=lambda v: v.y); nv = lib.principled("tape", (.012, .020, .055, 1), .85); wh = lib.principled("stitch", (.82, .80, .74, 1), .7); side_ = TS; up = n.cross(side_).normalized(); M = Matrix((side_, up, n)).transposed().to_4x4(); M.translation = p + n * .009
    o = chamber.box("tape", (0, 0, 0), (.128, .046, .003), nv, .0012); t = space.text_tag("YOU", .040, wh, .0009); t.data.space_character = 1.12
    for q, dz in ((o, 0), (t, .0020)): q.parent = w["root"]; q.matrix_parent_inverse = Matrix.Identity(4); q.matrix_basis = M @ Matrix.Translation((0, 0 if q is o else -.0005, dz))


def retro(s):
    """The Z2 dressed down for 1966: smoked visor, no headlamps."""
    root, rig, ob, mats = s
    for k in ob:
        if ob[k].type == "MESH" and k[0] == "P" and (k == "P24" or int(k[1:]) >= 26): ob[k].hide_render = True
    v = lib.principled("smoke", (.010, .010, .012, 1), .035); p = v.node_tree.nodes["Principled BSDF"]; p.inputs["Coat Weight"].default_value = 1; p.inputs["Coat Roughness"].default_value = .01; ob["P21"].data.materials[0] = v


def hoses(s, m, loose=None):
    """Two umbilicals from the chest to the wall; one is red and, in S12, loose."""
    root, rig, ob, mats = s; root_z = root.location; red = lib.principled("hred", (.42, .025, .018, 1), .45); grey = lib.principled("hgrey", (.10, .10, .11, 1), .5); st = m["st"]; bpy.context.view_layer.update()
    p1, n1 = surf(ob, "P01", (.10, 0, 1.33), (.10, -1, 0)); p2, n2 = surf(ob, "P01", (-.10, 0, 1.33), (-.10, -1, 0)); o = V((0, .2, 0))
    for p, n in ((p1, n1), (p2, n2)): q = space.ring("fit", p + n * .012, n, .036, .040, (mats["alu"] if loose else mats["red"]) if p is p1 else mats["blue"]); space.attach(q, "torso", rig, root); q.location = p + n * .012
    if loose:
        a, b = loose; sc = bpy.context.scene; cur = sc.frame_current
        for f in range(a, b + 1):
            sc.frame_set(f); bpy.context.view_layer.update(); M = root.matrix_world.copy(); c0 = M @ (p2 + n2 * .03); c1 = M @ (p2 + n2 * .15 + V((-.02, 0, -.02))); mid = c1.lerp(V((-1.30, 0, .80)), .5); mid.z = max(.12, mid.z - .22)
            g = space.tube("hy", [c0, c1, mid, (-1.30, 0, .80), (-1.50, .15, .95)], .022, grey, ribs=60, rib=.08, seg=16)
            for q, h in ((a - 1, True), (f, False), (f + 1, True)): g.hide_render = h; g.keyframe_insert("hide_render", frame=q)
        sc.frame_set(cur)
    if not loose: space.tube("hose1", [o + p1 + n1 * .03, o + p1 + n1 * .16 + V((.02, 0, -.03)), o + V((.42, -.55, .92)), (.86, -.45, .62), (1.30, -.10, .90), (1.50, .10, 1.05)], .024, red, ribs=60, rib=.08)
    else:
        a, b = loose; collar, _ = chamber.coupling(None)
        for o_ in _ + [c for c in bpy.data.objects if c.name.startswith("cb")]: o_.hide_render = True                       # the suit's half of the fitting is on his chest
        for c in collar.children:
            if c.name.startswith("chose"): c.hide_render = True
        collar.rotation_mode = "QUATERNION"; collar.scale = (1.15,) * 3
        for f in range(a, b + 1):
            t = (f - a) / FPS; w = math.exp(-t * .8); g = space.tube("hz", [(1.50, .10, 1.05), (1.16, -.10, .86 + .05 * math.sin(9 * t)), (.72 + .10 * w * math.sin(13 * t), -.30, .62 + .12 * w * math.sin(11 * t + 1)), (.36 + .16 * w * math.sin(15 * t + 2), -.40 + .10 * w * math.cos(12 * t), .80 + .22 * w * math.sin(14 * t)), (.10 + .24 * w * math.sin(16 * t + 2.4), -.46 + .14 * w * math.cos(13 * t), .98 + .26 * w * math.sin(15 * t + .6))], .024, red, ribs=60, rib=.08, seg=16)
            e_ = V((.10 + .24 * w * math.sin(16 * t + 2.4), -.46 + .14 * w * math.cos(13 * t), .98 + .26 * w * math.sin(15 * t + .6))); d_ = (e_ - V((.36 + .16 * w * math.sin(15 * t + 2), -.40 + .10 * w * math.cos(12 * t), .80 + .22 * w * math.sin(14 * t)))).normalized()
            collar.location = e_ + d_ * .085; collar.rotation_quaternion = d_.to_track_quat("Y", "Z"); collar.keyframe_insert("location", frame=f); collar.keyframe_insert("rotation_quaternion", frame=f)
            for q, h in ((a - 1, True), (f, False), (f + 1, True)): g.hide_render = h; g.keyframe_insert("hide_render", frame=q)
    space.tube("hose2", [o + p2 + n2 * .03, o + p2 + n2 * .15 + V((-.02, 0, -.04)), o + V((-.45, -.50, .85)), (-.90, -.35, .55), (-1.30, 0, .80), (-1.50, .15, .95)], .022, grey, ribs=60, rib=.08) if not loose else None


def pose(rig, f, **k):
    for b, r in k.items(): q = rig.pose.bones[b]; q.rotation_mode = "XYZ"; q.rotation_euler = [math.radians(x) for x in r]; q.keyframe_insert("rotation_euler", frame=f)


def sway(s, a, b):
    rig = s[1]
    for i, f in enumerate(range(a, b + 12, 12)): pose(rig, f, armL=(2.5 * math.sin(i * .9), 0, 2 * math.sin(i * .7)), armR=(2.5 * math.sin(i * .8 + 1), 0, 2 * math.cos(i * .6)), foreR=(4 * math.sin(i * .7), 0, 0), foreL=(3 * math.cos(i * .8), 0, 0))


def fall(s, a, b):
    """Knees go first, then he topples back like dropped laundry: heels skid, pack hits the grating, everything bounces once."""
    r, rig = s[0], s[1]; r.rotation_mode = "XYZ"; n = b - a; hit = .80
    def sm(x, p, q): x = max(0, min(1, (x - p) / (q - p))); return x * x * (3 - 2 * x)
    for i in range(0, n + 14):
        t = i / n; k = sm(t, .02, .42); th = 83 * min(1, max(0, (t - .16) / (hit - .16))) ** 2.1; bounce = 0
        if t > hit: q = (t - hit) / .26; bounce = 5.0 * math.exp(-3.2 * q) * abs(math.sin(math.pi * q)); th = 83 - bounce
        lie = math.sin(math.radians(th)); r.rotation_euler = (math.radians(-th), 0, math.radians(7 * sm(t, .2, 1))); r.location = (0, .2 + .16 * lie, -.07 * k * (1 - lie) + .243 * lie); r.keyframe_insert("rotation_euler", frame=a + i); r.keyframe_insert("location", frame=a + i)
        lg = LEG * lie; up = 1 - lie; lag = sm(t, .30, .75); fl = max(0, math.sin(math.pi * min(1, max(0, (t - hit) / .30)))) if t > hit else 0; land = sm(t, hit - .16, hit + .05)
        pose(rig, a + i, thighL=(-40 * k * up + lg - 5 * lie, 0, 0), shinL=(72 * k * up + 12 * lie + 8 * fl, 0, 0), thighR=(-34 * k * up + lg, 0, 0), shinR=(62 * k * up + 3 * lie + 6 * fl, 0, 0), footL=(-30 * k * up, 0, 0), footR=(-26 * k * up, 0, 0),
             armL=(-30 * lag * (1 - land) + 44 * land - 9 * fl, 0, 10 * lag - 38 * land), armR=(-36 * lag * (1 - land) + 42 * land - 11 * fl, 0, -8 * lag + 34 * land), foreL=(-16 * lag * (1 - land) + 6 * land, 0, 0), foreR=(-22 * lag * (1 - land) + 4 * land, 0, 0))

    sc = bpy.context.scene; ob = s[2]; low = []
    for i in range(0, n + 14):
        sc.frame_set(a + i); dg = bpy.context.evaluated_depsgraph_get(); z = 9.0
        for k in ("P11", "P12", "P00", "P06"):
            e = ob[k].evaluated_get(dg); m = e.to_mesh(); M = np.array(e.matrix_world); co = np.empty(len(m.vertices) * 3); m.vertices.foreach_get("co", co); z = min(z, float((co.reshape(-1, 3) @ M[2, :3] + M[2, 3]).min())); e.to_mesh_clear()
        low.append(z)
    for i, z in enumerate(low):
        sc.frame_set(a + i); t = i / n; r.location.z -= z - (.018 * math.exp(-((t - hit - .10) / .05) ** 2)); r.keyframe_insert("location", frame=a + i)


LEG = 12.0


SAMPLES = {}


def main():
    args = sys.argv[sys.argv.index("--") + 1:]; shot, out = args[0], args[1]; pv = "preview" in args; kw = dict(x.split("=") for x in args[2:] if "=" in x)
    sc = lib.reset(); base(sc, pv); a, b = rng(shot); globals()[shot](sc, a, b - 1, pv)
    if not pv: sc.cycles.samples = int(kw.get("samples", SAMPLES.get(shot, 96)))
    elif "samples" in kw: sc.cycles.samples = int(kw["samples"])
    sc.render.resolution_percentage = int(kw.get("pct", 100)); os.makedirs(out, exist_ok=True); sc.frame_start, sc.frame_end = a, b - 1
    if "still" in kw:
        for f in map(int, kw["still"].split("+")): sc.frame_set(f); sc.render.filepath = os.path.join(out, f"{shot}_{f:04d}.jpg"); bpy.ops.render.render(write_still=True)
        return
    sc.frame_step = int(kw.get("every", 1)); sc.render.filepath = os.path.join(out, f"{shot}_"); bpy.ops.render.render(animation=True)


if __name__ == "__main__": main()
