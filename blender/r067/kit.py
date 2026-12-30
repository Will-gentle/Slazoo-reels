"""Small tools shared by the 067 scenes. Units: 1 Blender unit = 1 cm (so an ant is 0.6 long)."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import bpy, bmesh
import numpy as np
from mathutils import Vector as V, Quaternion, Matrix, Euler
import lib
AS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets")


class NT:
    """Terse shader graphs: g = NT(mat); g.n("TexNoise", Scale=3)[0]; g.m("MULTIPLY", a, b)."""
    def __init__(s, t): s.t = t.node_tree if hasattr(t, "node_tree") else t; s.p = s.t.nodes.get("Principled BSDF")
    def put(s, sock, v):
        if v is None: return
        if hasattr(v, "is_output"): s.t.links.new(v, sock)
        else:
            try: sock.default_value = v
            except (TypeError, ValueError): sock.default_value = (*v, 1) if hasattr(v, "__len__") else (v,) * len(sock.default_value)
    def n(s, kind, props=None, **ins):
        x = s.t.nodes.new("ShaderNode" + kind)
        for k, v in (props or {}).items(): setattr(x, k, v)
        for k, v in ins.items(): s.put(x.inputs[int(k[1:])] if k[0] == "_" and k[1:].isdigit() else x.inputs[k.replace("_", " ")], v)
        return x.outputs
    def m(s, op, a, b=None, c=None, clamp=False):
        x = s.t.nodes.new("ShaderNodeMath"); x.operation = op; x.use_clamp = clamp
        for i, v in enumerate((a, b, c)): s.put(x.inputs[i], v) if v is not None else None
        return x.outputs[0]
    def mix(s, f, a, b, blend="MIX"): return s.n("Mix", {"data_type": "RGBA", "blend_type": blend}, _0=f, _6=a, _7=b)[2]
    def ramp(s, f, stops, interp="LINEAR"):
        x = s.t.nodes.new("ShaderNodeValToRGB"); s.put(x.inputs[0], f); e = x.color_ramp.elements; x.color_ramp.interpolation = interp
        while len(e) < len(stops): e.new(.5)
        for q, (t, c) in zip(e, stops): q.position = t; q.color = c if len(c) == 4 else (*c, 1)
        return x.outputs[0]
    def set(s, **kw):
        for k, v in kw.items(): s.put(s.p.inputs[k.replace("_", " ")], v)
        return s
    def bump(s, h, strength=.3, dist=.01, normal=None): return s.n("Bump", Strength=strength, Distance=dist, Height=h, Normal=normal)[0]
    def obj(s): return s.n("TexCoord")["Object"]
    def value(s, v=0.0):
        x = s.t.nodes.new("ShaderNodeValue"); x.outputs[0].default_value = v; return x.outputs[0]


def mat(name, color=(.8, .8, .8), rough=.5, metal=0.0, **kw):
    m = bpy.data.materials.new(name)
    try: m.use_nodes = True
    except Exception: pass
    g = NT(m); g.set(Base_Color=color, Roughness=rough, Metallic=metal, **kw); m["g"] = 1; return m, g


def key(sock, frames):
    for f, v in frames: sock.default_value = v; sock.keyframe_insert("default_value", frame=f)


def link(o, parent=None):
    if o.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(o)
    if parent: o.parent = parent
    return o


def mesh(name, verts, faces, mats=None, smooth=True, parent=None, idx=None):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(verts).tolist(), [], np.asarray(faces).tolist() if isinstance(faces, np.ndarray) else faces)
    for q in (mats if isinstance(mats, (list, tuple)) else [mats] if mats else []): me.materials.append(q)
    if idx is not None: me.polygons.foreach_set("material_index", np.asarray(idx, np.int32))
    if smooth: me.shade_smooth()
    me.update(); return link(bpy.data.objects.new(name, me), parent)


def empty(name, loc=(0, 0, 0), parent=None): o = bpy.data.objects.new(name, None); o.location = loc; return link(o, parent)


def lathe(prof, seg=64, close=False):
    """Profile [(r, z)] spun about Z -> verts, faces."""
    P = np.array(prof, float); a = np.linspace(0, 2 * math.pi, seg, endpoint=False); v = np.stack([np.outer(P[:, 0], np.cos(a)), np.outer(P[:, 0], np.sin(a)), np.repeat(P[:, 1:2], seg, 1)], -1).reshape(-1, 3); n = len(P); f = []
    for i in range(n if close else n - 1):
        j = (i + 1) % n
        for k in range(seg): f.append((i * seg + k, i * seg + (k + 1) % seg, j * seg + (k + 1) % seg, j * seg + k))
    return v, f


def merge(parts):
    """[(verts, faces, material index)] -> one mesh's data."""
    A, F, I, o = [], [], [], 0
    for v, f, i in parts: v = np.asarray(v, float); A.append(v); F += [tuple(int(x) + o for x in q) for q in f]; I += [i] * len(f); o += len(v)
    return np.concatenate(A), F, I


def curve(pts, k=16):
    """Catmull-Rom through points."""
    P = [np.array(p, float) for p in pts]; Q = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; out = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]
        for t in np.linspace(0, 1, k, endpoint=False): out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out + [P[-1]])


def tube(path, rad, seg=16, cap=True, flat=1.0, up=(0, 0, 1)):
    """Swept tube; rad is a number, an array, or f(u); flat squashes the section along the second axis."""
    P = np.asarray(path, float); n = len(P); u = np.linspace(0, 1, n); R = np.array([rad(x) for x in u]) if callable(rad) else np.broadcast_to(np.asarray(rad, float), (n,)) if np.ndim(rad) == 0 else np.interp(u, np.linspace(0, 1, len(rad)), rad)
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None].clip(1e-9); x = np.cross(np.array(up, float), T[0]); x = x if np.linalg.norm(x) > 1e-3 else np.cross((1, 0, 0), T[0]); x /= np.linalg.norm(x); a = np.linspace(0, 2 * math.pi, seg, endpoint=False); O = []
    for i in range(n):
        x = x - T[i] * (x @ T[i]); x /= np.linalg.norm(x); y = np.cross(T[i], x); O.append(P[i] + R[i] * (np.outer(np.cos(a), x) + flat * np.outer(np.sin(a), y)))
    v = np.concatenate(O); f = [(i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k) for i in range(n - 1) for k in range(seg)]
    if cap: v = np.concatenate([v, [P[0], P[-1]]]); f += [(n * seg, (k + 1) % seg, k) for k in range(seg)] + [(n * seg + 1, (n - 1) * seg + k, (n - 1) * seg + (k + 1) % seg) for k in range(seg)]
    return v, f


def area(name, loc, target, size, power, color=(1, 1, 1), size_y=None, glossy=True, camera=False, parent=None, spread=180):
    l = bpy.data.lights.new(name, "AREA"); l.shape = "RECTANGLE"; l.size = size; l.size_y = size_y or size; l.energy = power; l.color = color; l.spread = math.radians(spread); o = link(bpy.data.objects.new(name, l), parent); o.location = loc
    o.rotation_mode = "QUATERNION"; o.rotation_quaternion = (V(target) - V(loc)).to_track_quat("-Z", "Y"); o.visible_glossy = glossy; o.visible_camera = camera; return o


def cam(sc, keys, lens=85, focus=None, fstop=2.8, roll=(), shake=0.0):
    """keys [(frame, pos, target)] on a smooth path, eased at both ends of the whole move. focus: object, or [(frame, point)]. fstop is a macro stack look: 2.8 is dreamy, 11 is sharp."""
    c = bpy.data.cameras.new("cam"); o = link(bpy.data.objects.new("cam", c)); sc.camera = o; c.sensor_width = 36; c.sensor_fit = "VERTICAL"; c.clip_start = .02; c.clip_end = 5000; o.rotation_mode = "QUATERNION"
    L = lens if isinstance(lens, list) else [(keys[0][0], lens)]; K = [(f, np.array(p, float), np.array(t, float)) for f, p, t in keys]; f0, f1 = K[0][0], K[-1][0]; last = None; rng = np.random.default_rng(3); ph = rng.uniform(0, 6.28, 6)
    F = np.array([k[0] for k in K], float); from numpy import interp
    def at(j, f):
        P = [k[j] for k in K]
        if len(P) == 1: return P[0]
        i = int(min(np.searchsorted(F, f, "right") - 1, len(P) - 2)); t = (f - F[i]) / (F[i + 1] - F[i]); a, b = P[max(0, i - 1)], P[i]; c_, d = P[i + 1], P[min(len(P) - 1, i + 2)]
        return .5 * ((2 * b) + (c_ - a) * t + (2 * a - 5 * b + 4 * c_ - d) * t * t + (3 * b - a - 3 * c_ + d) * t ** 3)
    R = dict(roll) or {f0: 0}; rf = sorted(R); ff = focus if isinstance(focus, list) else None
    for f in range(int(f0), int(f1) + 1):
        p, g = at(1, f), at(2, f)
        if shake: s = shake * np.linalg.norm(g - p); g = g + s * np.array([math.sin(f * .11 + ph[0]) + .5 * math.sin(f * .27 + ph[1]), math.sin(f * .09 + ph[2]), math.sin(f * .13 + ph[3]) + .5 * math.sin(f * .31 + ph[4])])
        q = (V(g) - V(p)).to_track_quat("-Z", "Y") @ Euler((0, 0, math.radians(interp(f, rf, [R[k] for k in rf])))).to_quaternion()
        if last is not None and q.dot(last) < 0: q = -q
        last = q.copy(); o.location = p; o.rotation_quaternion = q; o.keyframe_insert("location", frame=f); o.keyframe_insert("rotation_quaternion", frame=f); c.lens = interp(f, [k[0] for k in L], [k[1] for k in L]); c.keyframe_insert("lens", frame=f)
        if ff:
            G = np.array([interp(f, [k[0] for k in ff], [k[1][i] for k in ff]) for i in range(3)]); c.dof.focus_distance = max(.05, (V(G) - V(p)).dot((q @ V((0, 0, -1))))); c.dof.keyframe_insert("focus_distance", frame=f)
    if focus is not None: c.dof.use_dof = True; c.dof.aperture_fstop = fstop / 10; c.dof.aperture_blades = 0
    if focus is not None and not ff: c.dof.focus_object = focus
    return o
