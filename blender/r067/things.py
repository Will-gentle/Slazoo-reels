"""The floated samples (water, ketchup, sapphire), foam beads, the jet engine, the 2006 machine and the glass jar. Scene units: cm."""
from kit import *


def ball(name, r, seg=96): 
    v, f = lathe([(max(1e-5, math.sin(t)), -math.cos(t)) for t in np.linspace(0, math.pi, seg // 2)], seg); return v * r, f


def drop(r=.17, parent=None):
    """A water drop squashed by the sound: real refraction, a shiver running through it (call shiver to key)."""
    m, g = mat("water", (1, 1, 1), 0.0, 0.0, Transmission_Weight=1.0, IOR=1.333, Specular_IOR_Level=.5); v, f = ball("drop", 1.0, 160); th = np.arccos(np.clip(v[:, 2], -1, 1)); o = mesh("drop", v * (r * 1.16, r * 1.16, r * .74), f, m, parent=parent); o.shape_key_add(name="Basis"); B = v * (r * 1.16, r * 1.16, r * .74); ph = np.arctan2(v[:, 1], v[:, 0])
    for n, D in (("bounce", v * (r * .16, r * .16, -r * .24)), ("tri", v * (np.sin(th) ** 3 * np.cos(3 * ph))[:, None] * r * .10), ("quad", v * (np.sin(th) ** 4 * np.sin(4 * ph))[:, None] * r * .06), ("ring", v * (np.cos(4 * th))[:, None] * r * .06)): k = o.shape_key_add(name=n); k.slider_min = -1; k.data.foreach_set("co", (B + D).ravel())
    bub = bpy.data.materials["water"]; w, q = ball("b", .012, 32); mesh("bubble", w + (.05, -.03, .02), [t[::-1] for t in q], bub, parent=o); return o


def shiver(o, f, t, amp=1.0):
    K = o.data.shape_keys.key_blocks
    for n, w, a, p in (("bounce", 21, .55, 0), ("tri", 33, .8, 1), ("quad", 41, .7, 2), ("ring", 57, .5, .5)): K[n].value = max(-1, min(1, a * amp * math.sin(w * t + p))); K[n].keyframe_insert("value", frame=f)


def ketchup(r=.17, parent=None):
    m, g = mat("ketchup", (.42, .012, .004), .16, 0.0, Subsurface_Weight=.75, Subsurface_Radius=(1, .12, .04), Subsurface_Scale=.05, Coat_Weight=.9, Coat_Roughness=.06); ob = g.obj(); n1 = g.n("TexNoise", Vector=ob, Scale=26.0, Detail=5.0, Roughness=.62)[0]; n2 = g.n("TexVoronoi", Vector=ob, Scale=42.0)[0]; g.set(Base_Color=g.mix(g.m("MULTIPLY", g.m("SUBTRACT", n1, .60), 5.0, clamp=True), (.50, .016, .004), (.26, .006, .002)), Normal=g.bump(g.m("ADD", n1, g.m("MULTIPLY", n2, .3)), .42, .007), Roughness=g.m("ADD", .13, g.m("MULTIPLY", n1, .30)))
    v, f = ball("k", 1.0, 200); a = np.arctan2(v[:, 1], v[:, 0]); s = np.hypot(v[:, 0], v[:, 1]); up = np.clip(v[:, 2], 0, 1); tw = a + 5.5 * up; R = 1 + .06 * np.sin(2 * a + 1) * s + .035 * np.sin(3 * a + 3 * v[:, 2]) * s + .014 * np.sin(4 * v[:, 2] + 2 * a) * s; z = v[:, 2] * .74; q = np.clip((v[:, 2] - .80) / .20, 0, 1); x = v * R[:, None]; x[:, 2] = z + .34 * q ** 2.2; x[:, 0] += .26 * q ** 2.6; x[:, :2] *= (1 + .008 * np.sin(9 * v[:, 2]) * s)[:, None]; o = mesh("ketchup", x * r, f, m, parent=parent); return o


def sapphire(r=.17, parent=None):
    """An oval-ish brilliant, cut facet by facet."""
    m, g = mat("sapphire", (.055, .16, .86), 0.0, 0.0, Transmission_Weight=1.0, IOR=1.77, Specular_IOR_Level=.6); g.t.links.new(g.n("VolumeAbsorption", Color=(.10, .28, 1.0), Density=5.0)[0], next(n for n in g.t.nodes if n.type == "OUTPUT_MATERIAL").inputs["Volume"]); bm = bmesh.new(); P = []
    def ring(n, rr, z, off): return [(rr * math.cos(2 * math.pi * (k + off) / n) * 1.12, rr * math.sin(2 * math.pi * (k + off) / n), z) for k in range(n)]
    for q in ring(8, .56, .36, 0) + ring(8, .80, .245, .5) + ring(16, 1.0, .035, .5) + ring(16, 1.0, -.035, .5) + ring(8, .52, -.44, .5) + ring(8, .20, -.76, 0) + [(0, 0, -.90)]: bm.verts.new(q)
    bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.dissolve_limit(bm, angle_limit=.02, verts=bm.verts, edges=bm.edges); bmesh.ops.scale(bm, vec=(r, r, r), verts=bm.verts); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = lib.obj_from_bm("sapphire", bm, m, smooth=False); o.parent = parent; b = o.modifiers.new("b", "BEVEL"); b.width = .0012; b.segments = 1; return o


def foam(r=.10, parent=None):
    m, g = mat("foam", (.90, .90, .88), .6, 0.0, Subsurface_Weight=.6, Subsurface_Scale=.03); vo = g.n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=g.obj(), Scale=95.0)[0]; pk = g.n("TexNoise", Vector=g.obj(), Scale=14.0, Detail=3.0)[0]; g.set(Normal=g.bump(g.m("ADD", g.m("MINIMUM", g.m("MULTIPLY", vo, 5.0), 1.0), g.m("MULTIPLY", pk, 1.6)), .42, .0022)); v, f = ball("foam", r, 64); return mesh("foam", v, f, m, parent=parent)


def turbofan(parent=None):
    """The front of a jet engine, about 40 units across, looking down -Y; spin the returned hub about Y."""
    root = empty("jet", parent=parent); ti, g = mat("titanium", (.50, .51, .54), .22, 1.0); n = g.n("TexNoise", Vector=g.n("Mapping", Vector=g.obj(), Scale=(.15, 1.5, .15))[0], Scale=5.0, Detail=5.0)[0]; g.set(Roughness=g.m("ADD", .14, g.m("MULTIPLY", n, .22)), Normal=g.bump(n, .06, .05)); lip, g = mat("lip", (.90, .91, .93), .09, 1.0); wh, g = mat("cowl", (.62, .64, .67), .28, 0.0, Coat_Weight=.6); dk, g = mat("duct", (.05, .055, .065), .45, .6); bk, g = mat("spinner", (.018, .019, .022), .22, 0.0, Coat_Weight=1.0); wt, g = mat("spiral", (.42, .42, .43), .5)
    hub = empty("hub", parent=root); R = 18.0; P = []; NB = 22; ns, nc = 40, 26
    for k in range(NB):
        V_ = []; a0 = 2 * math.pi * k / NB
        for i in range(ns):
            u = i / (ns - 1); r = 5.2 + (R - 5.35) * u; tw = math.radians(24 + 40 * u); ch = (4.6 + 3.4 * math.sin(math.pi * min(1, u * .72 + .10))) ; sw = 1.8 * u * u - 2.2 * max(0, u - .55) ** 1.4
            for j in range(nc * 2):
                c = (j if j < nc else 2 * nc - 1 - j) / (nc - 1); sd = 1 if j < nc else -1; th = .30 * (1 - .55 * u) * (math.sin(math.pi * c) ** .6) * sd * .5; x = (c - .5) * ch + sw; cam_ = .55 * math.sin(math.pi * c) * (1 - .5 * u); tx, ty = x * math.sin(tw) + (th + cam_) * math.cos(tw), x * math.cos(tw) - (th + cam_) * math.sin(tw); an = a0 + tx / r; V_.append((r * math.sin(an), ty + 2.0, r * math.cos(an)))
        w = nc * 2; P.append((np.array(V_), [(i * w + j, i * w + (j + 1) % w, (i + 1) * w + (j + 1) % w, (i + 1) * w + j) for i in range(ns - 1) for j in range(w)], 0))
    v, f, _ = merge(P); mesh("fan", v, f, ti, parent=hub).data.set_sharp_from_angle(angle=math.radians(40)); ry = lambda v: np.asarray(v)[:, [0, 2, 1]]
    v, f = lathe([(5.35 * math.sqrt(max(0, 1 - ((y + 7.6) / 7.6 - 1) ** 2)) if y < 0 else 5.35, y) for y in np.linspace(-7.6, 6, 60)], 120); mesh("nose", ry(v), f, bk, parent=hub); sp = []
    for t in np.linspace(0, 1, 120): y = -7.45 + 5.4 * t; rr = 5.35 * math.sqrt(max(0, 1 - ((y + 7.6) / 7.6 - 1) ** 2)) + .02; a = 2.3 * math.pi * t; sp.append((rr * math.cos(a), y, rr * math.sin(a)))
    v, f = tube(sp, lambda u: .16 + .55 * math.sin(math.pi * u) ** .8, 10, flat=.10); mesh("spiral", v, f, wt, parent=hub)
    v, f = lathe([(R + .12, 14), (R + .12, -3), (R + .3, -8), (R + 1.0, -11.2), (R + 2.0, -12.6), (R + 3.0, -12.9)], 200); mesh("duct", ry(v), f, dk, parent=root); v, f = lathe([(R + .5, -9.6), (R + 1.0, -11.25), (R + 1.9, -12.62), (R + 2.9, -13.0), (R + 3.9, -12.6), (R + 4.7, -11.2), (R + 5.1, -8.8)], 200); mesh("lip", ry(v), f, lip, parent=root); v, f = lathe([(R + 5.08, -8.8), (R + 5.7, -2), (R + 5.9, 14)], 200); mesh("cowl", ry(v), f, wh, parent=root)
    P = []
    for k in range(44): a = 2 * math.pi * k / 44; v, f = tube([(r * math.sin(a), 13 + .02 * r, r * math.cos(a)) for r in np.linspace(6, R, 8)], .42, 10, flat=2.6); P.append((v, f, 0))
    v, f, _ = merge(P); mesh("vanes", v, f, dk, parent=root); return root, hub


def rig2006(gap=3.0, parent=None):
    """The 2006 machine: one steel horn driving sound up at a curved reflector (Xie et al.)."""
    root = empty("rig2006", parent=parent); st, g = mat("steel", (.72, .73, .75), .20, 1.0, Anisotropic=.7); s = g.n("SeparateXYZ", _0=g.obj()); n = g.n("TexNoise", Vector=g.n("CombineXYZ", X=0.0, Y=0.0, Z=g.m("MULTIPLY", s[2], 22))[0], Scale=6.0, Detail=5.0)[0]; g.set(Roughness=g.m("ADD", .12, g.m("MULTIPLY", n, .20)), Normal=g.bump(n, .10, .004)); br, g = mat("brass", (.88, .62, .28), .18, 1.0); bl, g = mat("ceram", (.86, .85, .80), .35); bk, g = mat("blackan", (.015, .016, .018), .35, .3)
    def L(p, m, z=0, seg=160): v, f = lathe(p, seg); o = mesh("turned", v + (0, 0, z), f, m, parent=root); o.data.set_sharp_from_angle(angle=math.radians(32)); return o
    b = -gap / 2; fc = L([(0, b), (.6, b), (1.16, b)], st); fc.name = "face"; L([(1.16, b), (1.25, b - .03), (1.27, b - .10), (1.27, b - .55), (1.22, b - .62), (.80, b - .95), (.62, b - 1.5), (.58, b - 2.6), (.62, b - 3.2), (.95, b - 3.6), (1.45, b - 3.7), (1.50, b - 3.76), (1.50, b - 4.6), (0, b - 4.6)], st)
    for k in range(3): L([(0, 0), (1.42, 0), (1.45, .03), (1.45, .42), (1.42, .45), (0, .45)], (bl, br, bl)[k], b - 4.62 - .46 * (k + 1))
    t = gap / 2; prof = [(r, t + .0 + (2.6 - math.sqrt(2.6 ** 2 - r * r)) * -1 + .28) for r in np.linspace(0, 1.18, 24)]; L(prof + [(1.30, prof[-1][1] - .01), (1.34, prof[-1][1] + .05), (1.34, t + .75), (1.28, t + .82), (.5, t + .82), (.46, t + .90), (.46, t + 5), (0, t + 5)], st); L([(.46, t + 1.6), (.95, t + 1.6), (1.0, t + 1.65), (1.0, t + 2.5), (.95, t + 2.55), (.46, t + 2.55)], bk); return root


def jar(r=1.5, h=3.6, parent=None):
    m, g = mat("glass", (.97, 1, .985), 0.0, 0.0, Transmission_Weight=1.0, IOR=1.47); w = .045; out = [(0, h), (r * .62, h), (r * .90, h - .10), (r, h - .42), (r, .35), (r + .06, .22), (r + .10, .10), (r + .06, 0)]; inn = [(r - w * .4, 0), (r - w, .12), (r - w, h - .48), (r * .86 - w, h - .22), (r * .60, h - .15), (0, h - .15)]; P = curve([(a, b, 0) for a, b in out[:0]] or [(a, b, 0) for a, b in out], 6)[:, :2].tolist() + curve([(a, b, 0) for a, b in inn], 6)[:, :2].tolist(); P = [(max(0.0, a), b) for a, b in P]; v, f = lathe(P, 160); bm = bmesh.new(); bv = [bm.verts.new(q) for q in v]
    for q in f:
        try: bm.faces.new([bv[i] for i in q])
        except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = lib.obj_from_bm("jar", bm, m); o.parent = parent; return o
