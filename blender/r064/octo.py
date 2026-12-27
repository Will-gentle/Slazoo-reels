"""Procedural octopus for reel 064 (Blender Cycles).

Arms are rebuilt every frame (fixed topology, so motion blur works) from an analytic centreline:
each arm's tangent is integrated along its length from an elevation angle alpha(s) and a heading
offset beta(s) set by the pose, then swept into a tapered tube with parallel-transport frames.
Suckers (two alternating rows on the oral side) are a point cloud instanced by geometry nodes.
Nerve cords (X-ray mode) reuse the same centrelines at a smaller radius with a 'u' (0 base .. 1 tip)
UV so emission pulses can travel along them. Units: metres; the octopus sits on z=0 sand.
"""
import math
import bpy
import numpy as np

N_ARM = 8
NS = 110          # samples along an arm
NR = 22           # ring segments
ARM_L = 0.95
R_BASE = 0.036
BASE_RING = 0.07
BASE_Z = 0.075
SUCK_PER_ARM = 96  # per row pair -> 2 rows offset (192 per arm, "over 200" with the tiny tip ones not modelled)
CORD_NR = 8


def smooth(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * x * (x * (6 * x - 15) + 10)


def radius(s):
    return R_BASE * (1 - s) ** 1.05 + 0.0025


# ----------------------------------------------------------------------------------------- poses
class Pose:
    """Pose parameters (all may be animated by the shot functions per frame)."""
    def __init__(self):
        self.t = 0.0             # seconds, drives the idle wave
        self.spread = 1.0        # 1 = arms laid out around the body, 0 = gathered under it
        self.curl = 1.0          # tip curl amount
        self.wave = 1.0          # idle wave amplitude
        self.lift = np.zeros(N_ARM)   # extra elevation (rad) at the base, per arm
        self.reach_arm = -1      # arm index doing the bend-propagation reach
        self.reach_target = (0.6, -0.3, 0.06)
        self.reach_bend = 0.0    # 0..1 position of the travelling bend along the arm (Sumbre 2001)
        self.reach_grab = 0.0    # 0..1 tip wraps the target
        self.rise = 0.0          # body lift off the sand (m)
        self.yaw = 0.0           # whole-animal heading (rad)
        self.splay = np.zeros(N_ARM)  # per-arm heading offset (rad)
        self.touch = None        # (x, y, z) a point being tasted: suckers near it light up ('near' attribute)
        self.touch_r = 0.07
        self.clear = 0.0         # hold the arms this far above the sand (m), so ripples don't bury a thin nerve seen from above


def arm_angles(pose, i, s):
    th = (i + 0.5) * 2 * math.pi / N_ARM + pose.yaw + pose.splay[i]
    ph = i * 1.71
    # elevation: down to the sand at the base, flat along it, curling up and back at the tip
    a = -0.55 + 0.55 * smooth(s / 0.2) + pose.lift[i] * smooth(s / 0.2) * (1 - smooth(s / 0.6))   # the root stays put: tilting it swung the open end of the arm out of the body
    a = a + pose.curl * (3.4 * smooth((s - 0.6) / 0.4) ** 1.3) * (0.55 + 0.45 * math.sin(ph * 1.3 + 0.4))
    # sideways wave travelling to the tip; grows with s
    w = pose.wave * (0.18 + 0.5 * s) * np.sin(2 * math.pi * (1.1 * s - 0.17 * pose.t) + ph)
    b = w + (1 - pose.spread) * (-0.9 * smooth(s / 0.6)) * 0.0
    # gather: arms fold under the body (heading turns inwards)
    a = a - (1 - pose.spread) * 1.1 * smooth(s / 0.35)
    if i == pose.reach_arm:
        bx, by = pose.reach_target[0], pose.reach_target[1]
        base = np.array([BASE_RING * math.cos(th), BASE_RING * math.sin(th)])
        d = np.array([bx, by]) - base
        th_t = math.atan2(d[1], d[0])
        dist = np.hypot(*d)
        el = math.atan2(pose.reach_target[2] - BASE_Z, dist)
        s_hit = min(0.92, dist / ARM_L * 1.04)
        arc = el + 0.42 * (1 - 2 * np.clip(s / s_hit, 0, 1.2))  # rise then come down onto the target
        k = smooth((pose.reach_bend * 1.15 - s) / 0.09)          # 1 behind the bend (unrolled), 0 ahead (still folded)
        folded = a + 5.2 * s + 0.6 * smooth(s / 0.15)             # coiled up tight near the body before the reach
        a = k * arc + (1 - k) * folded
        a = a - pose.reach_grab * 2.6 * smooth((s - s_hit) / (1 - s_hit + 1e-3))   # tip curls down round the target
        dth = math.atan2(math.sin(th_t - th), math.cos(th_t - th))
        b = b * (1 - k) + k * dth
        b = b * 1.0
        w2 = 0.0
    return th, a, b


def centreline(pose, i):
    s = np.linspace(0, 1, NS)
    th, a, b = arm_angles(pose, i, s)
    ds = ARM_L / (NS - 1)
    p = np.zeros((NS, 3))
    p[0] = (BASE_RING * math.cos(th), BASE_RING * math.sin(th), BASE_Z + pose.rise)
    for k in range(1, NS):
        h = th + b[k - 1]
        t = np.array([math.cos(a[k - 1]) * math.cos(h), math.cos(a[k - 1]) * math.sin(h), math.sin(a[k - 1])])
        p[k] = p[k - 1] + t * ds
    # rest on the sand: never below z = radius (soft)
    r = radius(s)
    floor = r * 0.92 + pose.clear * smooth(s / 0.25)
    under = p[:, 2] < floor
    p[under, 2] = floor[under] + (p[under, 2] - floor[under]) * 0.15
    return s, p, r


def frames(p):
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9
    n = np.zeros_like(p)
    ref = np.array([0.0, 0.0, -1.0])            # oral side faces the sand at the base
    v = ref - np.dot(ref, t[0]) * t[0]
    if np.linalg.norm(v) < 1e-4:
        v = np.array([1.0, 0, 0]) - t[0, 0] * t[0]
    n[0] = v / np.linalg.norm(v)
    for k in range(1, len(p)):
        v = n[k - 1] - np.dot(n[k - 1], t[k]) * t[k]
        n[k] = v / (np.linalg.norm(v) + 1e-9)
    bn = np.cross(t, n)
    return t, n, bn


# ------------------------------------------------------------------------------------ mesh build
def _tube_topology(ns, nr, n_tubes, cap=True):
    faces = []
    for a in range(n_tubes):
        o = a * (ns * nr + 1)
        for k in range(ns - 1):
            for j in range(nr):
                j2 = (j + 1) % nr
                faces.append((o + k * nr + j, o + k * nr + j2, o + (k + 1) * nr + j2, o + (k + 1) * nr + j))
        tip = o + ns * nr
        for j in range(nr):
            faces.append((o + (ns - 1) * nr + j, o + (ns - 1) * nr + (j + 1) % nr, tip))
    return faces


def _make_mesh(name, nverts, faces, uvs=None):
    me = bpy.data.meshes.new(name)
    me.vertices.add(nverts)
    me.loops.add(sum(len(f) for f in faces))
    me.polygons.add(len(faces))
    loop_v = [v for f in faces for v in f]
    me.loops.foreach_set("vertex_index", loop_v)
    starts, acc = [], 0
    for f in faces:
        starts.append(acc); acc += len(f)
    me.polygons.foreach_set("loop_start", starts)
    me.update(calc_edges=True)
    if uvs is not None:
        uvl = me.uv_layers.new(name="UVMap")
        uvl.data.foreach_set("uv", uvs[np.array(loop_v)].ravel())
    me.polygons.foreach_set("use_smooth", [True] * len(faces))
    return me


class Octopus:
    def __init__(self, skin_mat, sucker_mat, cord_mat, brain_mat, eye_mat, loc=(0, 0, 0), name="octo"):
        self.pose = Pose()
        self.loc = np.array(loc, float)
        # arms
        nv = N_ARM * (NS * NR + 1)
        faces = _tube_topology(NS, NR, N_ARM)
        uv = np.zeros((nv, 2))
        for a in range(N_ARM):
            o = a * (NS * NR + 1)
            for k in range(NS):
                uv[o + k * NR: o + (k + 1) * NR, 0] = k / (NS - 1)
                uv[o + k * NR: o + (k + 1) * NR, 1] = np.arange(NR) / NR
            uv[o + NS * NR] = (1, 0)
        me = _make_mesh(name + "_arms", nv, faces, uv)
        me.materials.append(skin_mat)
        # oral-side attribute (1 on the sucker side) for the paler underside
        self.arms = bpy.data.objects.new(name + "_arms", me)
        bpy.context.scene.collection.objects.link(self.arms)
        attr = me.attributes.new("oral", "FLOAT", "POINT")
        orl = np.zeros(nv)
        ang = np.arange(NR) / NR * 2 * math.pi
        for a in range(N_ARM):
            o = a * (NS * NR + 1)
            for k in range(NS):
                orl[o + k * NR: o + (k + 1) * NR] = np.clip(np.cos(ang), 0, 1) ** 1.5
        attr.data.foreach_set("value", orl)
        mod = self.arms.modifiers.new("sub", "SUBSURF"); mod.levels = 0; mod.render_levels = 1
        # nerve cords (inside the arms)
        nvc = N_ARM * (NS * CORD_NR + 1)
        uvc = np.zeros((nvc, 2))
        for a in range(N_ARM):
            o = a * (NS * CORD_NR + 1)
            for k in range(NS):
                uvc[o + k * CORD_NR: o + (k + 1) * CORD_NR, 0] = k / (NS - 1)
                uvc[o + k * CORD_NR: o + (k + 1) * CORD_NR, 1] = a / N_ARM
            uvc[o + NS * CORD_NR] = (1, a / N_ARM)
        mc = _make_mesh(name + "_cords", nvc, _tube_topology(NS, CORD_NR, N_ARM), uvc)
        mc.materials.append(cord_mat)
        # position round the nerve (cos, sin), so fibre streaks run along it and stay put as the arm moves
        fa = mc.attributes.new("fibre", "FLOAT_VECTOR", "POINT"); fv = np.zeros((nvc, 3))
        for a in range(N_ARM):
            o = a * (NS * CORD_NR + 1); th = np.arange(CORD_NR) / CORD_NR * 2 * math.pi
            for k in range(NS): fv[o + k * CORD_NR: o + (k + 1) * CORD_NR] = np.c_[np.cos(th) + 7 * a, np.sin(th), 0 * th]
            fv[o + NS * CORD_NR] = (7 * a, 0, 0)
        fa.data.foreach_set("vector", fv.ravel())
        self.cords = bpy.data.objects.new(name + "_cords", mc)
        bpy.context.scene.collection.objects.link(self.cords)
        # suckers: point cloud + GN instancing
        npts = N_ARM * SUCK_PER_ARM * 2
        mp = bpy.data.meshes.new(name + "_suckpts"); mp.vertices.add(npts)
        for nm, tp in (("rot", "FLOAT_VECTOR"), ("scl", "FLOAT"), ("near", "FLOAT")):
            mp.attributes.new(nm, tp, "POINT")
        self.suck_pts = bpy.data.objects.new(name + "_suckers", mp)
        bpy.context.scene.collection.objects.link(self.suck_pts)
        self.sucker_proto = sucker_proto(sucker_mat)
        gn_instance(self.suck_pts, self.sucker_proto)
        # web between arm bases + mantle/head + eyes + brain + nerve ring (built once, follow pose.rise/yaw)
        self.web = None
        self._build_web(skin_mat, name)
        self.body = mantle(skin_mat, name)
        self.eyes = eyes(eye_mat, skin_mat, name)
        self.brain = brain(brain_mat, name)
        self.ring = nerve_ring(cord_mat, name)
        self.static = [self.body, self.brain, self.ring]
        for e in self.eyes:          # eyes keep their socket offsets: children of the head, not reset each frame
            e.parent = self.body
        for o in [self.arms, self.cords, self.suck_pts, self.web] + self.static:
            o.location = tuple(self.loc)
        # root empty: whole-animal moves (e.g. jetting away) without touching the arm maths
        self.root = bpy.data.objects.new(name + "_root", None); bpy.context.scene.collection.objects.link(self.root)
        self.root.location = tuple(self.loc)
        for o in [self.arms, self.cords, self.suck_pts, self.web] + self.static:
            o.parent = self.root; o.location = (0, 0, 0)
        self.loc = np.zeros(3)
        self.update()

    # web: quads between neighbouring arms near the base (s < WEB_S), sagging in the middle
    WEB_S = 0.2
    WEB_N = 16
    WEB_M = 6

    def _build_web(self, mat, name):
        n, m = self.WEB_N, self.WEB_M
        nv = N_ARM * n * (m + 1)
        faces = []
        for a in range(N_ARM):
            o = a * n * (m + 1)
            for k in range(n - 1):
                for j in range(m):
                    faces.append((o + k * (m + 1) + j, o + k * (m + 1) + j + 1, o + (k + 1) * (m + 1) + j + 1, o + (k + 1) * (m + 1) + j))
        me = _make_mesh(name + "_web", nv, faces)
        me.materials.append(mat)
        self.web = bpy.data.objects.new(name + "_web", me)
        bpy.context.scene.collection.objects.link(self.web)
        mod = self.web.modifiers.new("sub", "SUBSURF"); mod.levels = 0; mod.render_levels = 1

    def update(self):
        P = self.pose
        verts, cverts, spts, srot, sscl = [], [], [], [], []
        lines = []
        ang = np.arange(NR) / NR * 2 * math.pi
        angc = np.arange(CORD_NR) / CORD_NR * 2 * math.pi
        for i in range(N_ARM):
            s, p, r = centreline(P, i)
            t, n, bn = frames(p)
            lines.append((p, n, bn, r))
            ring = (np.cos(ang)[None, :, None] * n[:, None, :] + np.sin(ang)[None, :, None] * bn[:, None, :])
            # slightly flattened on the oral side, sucker side wider
            v = p[:, None, :] + ring * r[:, None, None]
            verts.append(v.reshape(-1, 3)); verts.append((p[-1] + t[-1] * r[-1] * 0.6)[None])
            rc = r * 0.16 + 0.0018
            ringc = (np.cos(angc)[None, :, None] * n[:, None, :] + np.sin(angc)[None, :, None] * bn[:, None, :])
            vc = p[:, None, :] + ringc * rc[:, None, None] + n[:, None, :] * r[:, None, None] * 0.12
            cverts.append(vc.reshape(-1, 3)); cverts.append(p[-1][None])
            # suckers: two staggered rows along the oral side
            for row in (0, 1):
                ss = np.linspace(0.06 + row * 0.004, 0.97, SUCK_PER_ARM) + row * (0.9 / SUCK_PER_ARM) * 0.5
                ss = np.clip(ss, 0, 0.985)
                idx = np.clip((ss * (NS - 1)).astype(int), 0, NS - 2)
                f = ss * (NS - 1) - idx
                pp = p[idx] * (1 - f)[:, None] + p[idx + 1] * f[:, None]
                nn = n[idx] * (1 - f)[:, None] + n[idx + 1] * f[:, None]
                bb = bn[idx] * (1 - f)[:, None] + bn[idx + 1] * f[:, None]
                rr = radius(ss)
                side = (0.36 if row else -0.36)
                d = nn * math.cos(side) + bb * math.sin(side)
                pos = pp + d * rr[:, None] * 0.93
                spts.append(pos)
                # rotation: instance +Z along d (euler from vector)
                srot.append(_euler_z_to(d))
                sscl.append(rr * 0.64 * (1.0 - 0.2 * (ss > 0.9)))
        V = np.concatenate(verts)
        self.arms.data.vertices.foreach_set("co", V.ravel())
        self.arms.data.update()
        C = np.concatenate(cverts)
        self.cords.data.vertices.foreach_set("co", C.ravel())
        self.cords.data.update()
        SP = np.concatenate(spts)
        mp = self.suck_pts.data
        mp.vertices.foreach_set("co", SP.ravel())
        mp.attributes["rot"].data.foreach_set("vector", np.concatenate(srot).ravel())
        mp.attributes["scl"].data.foreach_set("value", np.concatenate(sscl))
        if P.touch is not None:
            dd = np.linalg.norm(SP - (np.array(P.touch) - self.loc), axis=1)
            near = np.clip(1 - dd / P.touch_r, 0, 1) ** 1.5
        else:
            near = np.zeros(len(SP))
        mp.attributes["near"].data.foreach_set("value", near)
        mp.update()
        # web
        n, m = self.WEB_N, self.WEB_M
        W = np.zeros((N_ARM, n, m + 1, 3))
        for i in range(N_ARM):
            p0, n0, b0, r0 = lines[i]
            p1, n1, b1, r1 = lines[(i + 1) % N_ARM]
            for k in range(n):
                ss = k / (n - 1) * self.WEB_S * (0.55 + 0.45 * P.spread)
                kk = int(ss * (NS - 1))
                a0 = p0[kk] + b0[kk] * r0[kk] * 0.85   # side of arm i facing arm i+1
                a1 = p1[kk] - b1[kk] * r1[kk] * 0.85
                depth = 1 - (k / (n - 1)) ** 1.6       # web edge recedes towards the base in the gaps
                for j in range(m + 1):
                    u = j / m
                    q = a0 * (1 - u) + a1 * u
                    sag = math.sin(math.pi * u)
                    # in the middle of the gap the web stops earlier (scalloped edge) and sags upward slightly
                    q = q * (1 - sag * (1 - depth) * 0.0) + np.array([0, 0, 0.012]) * sag * depth
                    if k == n - 1:
                        q = a0 * (1 - u) + a1 * u
                    W[i, k, j] = q
            # scallop: pull the outer edge rows towards the base where u is mid-gap
            for k in range(n):
                for j in range(m + 1):
                    u = j / m; sag = math.sin(math.pi * u)
                    kk = max(0, int(k * (1 - 0.55 * sag)))
                    W[i, k, j] = W[i, kk, j] if kk != k else W[i, k, j]
        self.web.data.vertices.foreach_set("co", W.ravel())
        self.web.data.update()
        # static parts follow rise + yaw
        for o in self.static:
            o.rotation_euler[2] = P.yaw
            o.location = (self.loc[0], self.loc[1], self.loc[2] + P.rise)


def _euler_z_to(d):
    """XYZ euler that rotates +Z onto each row of d."""
    d = d / (np.linalg.norm(d, axis=1)[:, None] + 1e-9)
    # XYZ order turns about X first, then Y: +Z -> (sin ry cos rx, -sin rx, cos ry cos rx). (It was solved for the other
    # order, which tilted suckers into the skin wherever an arm curled sideways.)
    rx = np.arcsin(np.clip(-d[:, 1], -1, 1))
    ry = np.arctan2(d[:, 0], d[:, 2])
    return np.stack([rx, ry, np.zeros_like(rx)], 1)


# ----------------------------------------------------------------------------------- body parts
def _uvsphere(name, r, seg=48, ring=32, loc=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=r, location=loc)
    o = bpy.context.object; o.name = name
    bpy.ops.object.shade_smooth()
    return o


def mantle(mat, name):
    """Head + mantle: smooth union of ellipsoids (arm crown, head, eye bulges, mantle sac tilted back),
    meshed once with marching cubes (r064/body.npz, made by gen_body.py) and loaded here."""
    import os
    d = np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "body.npz"))
    v, f = d["v"].astype(float), d["f"]
    me = bpy.data.meshes.new(name + "_body")
    me.from_pydata(v.tolist(), [], f.tolist())
    me.update()
    o = bpy.data.objects.new(name + "_body", me); bpy.context.scene.collection.objects.link(o)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.materials.append(mat)
    a = me.attributes.new("oral", "FLOAT", "POINT"); a.data.foreach_set("value", np.zeros(len(me.vertices)))
    return o


def eyes(eye_mat, skin_mat, name):
    out = []
    for sgn in (1, -1):
        e = _uvsphere(f"{name}_eye{sgn}", 0.022, 48, 32, (0.062, sgn * 0.082, BASE_Z + 0.116))
        e.rotation_euler = (0, math.radians(-10), math.radians(sgn * 70))
        e.data.materials.append(eye_mat)
        lid = _uvsphere(f"{name}_lid{sgn}", 0.0245, 48, 32, (0.062, sgn * 0.082, BASE_Z + 0.116))
        lid.data.materials.append(skin_mat)
        a = lid.data.attributes.new("oral", "FLOAT", "POINT"); a.data.foreach_set("value", np.zeros(len(lid.data.vertices)))
        # keep only the upper cap (eyelid); rotated down to close
        import bmesh
        bm = bmesh.new(); bm.from_mesh(lid.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < 0.45 * 0.0245], context="VERTS")
        bm.to_mesh(lid.data); bm.free()
        lid.rotation_euler = (0, math.radians(-10), math.radians(sgn * 70))
        lid["sgn"] = sgn
        sol = lid.modifiers.new("t", "SOLIDIFY"); sol.thickness = 0.003
        out += [e, lid]
    return out


def brain(mat, name):
    """Central brain (ring of lobes round the oesophagus) + kidney-shaped optic lobes: SDF mesh from gen_brain.py."""
    import os
    d = np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "brain.npz"))
    me = bpy.data.meshes.new(name + "_brain"); me.from_pydata(d["v"].astype(float).tolist(), [], d["f"].tolist()); me.update()
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    o = bpy.data.objects.new(name + "_brain", me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat)
    return o


def nerve_ring(mat, name):
    """The interarm nerve ring at the arms' base (Chang & Hale 2023): a torus joining the 8 cords."""
    bpy.ops.mesh.primitive_torus_add(major_radius=BASE_RING * 0.92, minor_radius=0.0095, major_segments=96, minor_segments=10,
                                     location=(0, 0, BASE_Z + 0.004))
    o = bpy.context.object; o.name = name + "_ring"
    bpy.ops.object.shade_smooth()
    me = o.data
    # UV: u = angle round the ring (for the travelling pulse)
    uvl = me.uv_layers.active or me.uv_layers.new()
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            uvl.data[li].uv = ((math.atan2(v.y, v.x) / (2 * math.pi)) % 1.0, 0.99)
    o.data.materials.append(mat)
    return o


def sucker_proto(mat):
    """One sucker: a short cup (outer rim, inner dimple) of radius 1 facing +Z; scaled per instance."""
    import bmesh
    bm = bmesh.new()
    n = 20
    rings = [(1.0, 0.0), (1.0, 0.35), (0.92, 0.55), (0.55, 0.42), (0.28, 0.25), (0.0, 0.22)]
    vs = []
    for (rr, zz) in rings:
        vs.append([bm.verts.new((rr * math.cos(2 * math.pi * k / n), rr * math.sin(2 * math.pi * k / n), zz)) for k in range(n)])
    for a in range(len(vs) - 1):
        for k in range(n):
            bm.faces.new((vs[a][k], vs[a][(k + 1) % n], vs[a + 1][(k + 1) % n], vs[a + 1][k]))
    me = bpy.data.meshes.new("sucker"); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    me.materials.append(mat)
    o = bpy.data.objects.new("sucker_proto", me)
    bpy.context.scene.collection.objects.link(o)
    o.hide_render = True; o.hide_viewport = True
    return o


def gn_instance(points_obj, proto, rot_attr="rot", scale_attr="scl"):
    ng = bpy.data.node_groups.new("inst_" + points_obj.name, "GeometryNodeTree")
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N = ng.nodes; L = ng.links
    gi = N.new("NodeGroupInput"); go = N.new("NodeGroupOutput")
    oi = N.new("GeometryNodeObjectInfo"); oi.inputs["Object"].default_value = proto
    iop = N.new("GeometryNodeInstanceOnPoints")
    ra = N.new("GeometryNodeInputNamedAttribute"); ra.data_type = "FLOAT_VECTOR"; ra.inputs["Name"].default_value = rot_attr
    sa = N.new("GeometryNodeInputNamedAttribute"); sa.data_type = "FLOAT"; sa.inputs["Name"].default_value = scale_attr
    L.new(gi.outputs[0], iop.inputs["Points"])
    L.new(oi.outputs["Geometry"], iop.inputs["Instance"])
    L.new(ra.outputs["Attribute"], iop.inputs["Rotation"])
    L.new(sa.outputs["Attribute"], iop.inputs["Scale"])
    L.new(iop.outputs["Instances"], go.inputs[0])
    m = points_obj.modifiers.new("inst", "NODES"); m.node_group = ng
    return ng
