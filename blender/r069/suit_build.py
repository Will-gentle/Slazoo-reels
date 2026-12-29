"""Build a posed, wrinkled spacesuit from NASA's Z2 model (public domain). Run once per pose on the cloud CPU:
   python suit_build.py -- <z2_parts.blend> <pose> <out.blend> [quick]
Low-poly parts are posed with analytic weights, subdivided, then each fabric part is blown up as real cloth (excess fabric +
inner pressure, hems pinned) so it buckles into creases. The result carries vertex groups + an armature at the posed joints."""
import bpy, bmesh, sys, math, time, heapq
import numpy as np
from mathutils import Vector, Matrix, Quaternion
a = sys.argv[sys.argv.index("--") + 1:]; SRC, POSE, OUT = a[:3]; QUICK = "quick" in a
R = math.radians
J = {}
for s, x in (("L", 1), ("R", -1)):
    J[s] = dict(sho=Vector((x * .255, -.03, 1.52)), elb=Vector((x * .305, -.30, 1.30)), wri=Vector((x * .285, -.505, 1.135)),
                hip=Vector((x * .13, -.02, .95)), kne=Vector((x * .165, -.03, .50)), ank=Vector((x * .205, -.01, .225)))
# joint rotations in degrees: axis is world X/Y/Z, applied Z*Y*X; arm: sho, elb, wri; leg: hip, kne, ank
POSES = {
    "grab": dict(L=dict(sho=(-29.5, 3.7, -36.7), elb=(-7.9, 0, -4.1), wri=(-14, 0, -16), hip=(-40, -12, 0), kne=(66, 0, 0), ank=(20, 0, 0)),       # left hand clamps the right forearm
                 R=dict(sho=(-24.5, 0, -6.0), elb=(-36.7, 0, 40.2), wri=(6, 0, 6), hip=(-10, 13, 0), kne=(38, 0, 0), ank=(26, 0, 0))),
    "float": dict(L=dict(sho=(18, -62, 10), elb=(-10, 0, -28), wri=(-10, 0, 0), hip=(-30, -14, 0), kne=(48, 0, 0), ank=(22, 0, 0)),
                  R=dict(sho=(-52, 6, -14), elb=(-42, 0, 36), wri=(8, 0, 10), hip=(-6, 14, 0), kne=(30, 0, 0), ank=(28, 0, 0))),
    "stand": dict(L=dict(sho=(26, -10, 0), elb=(12, 0, 0), wri=(6, 0, 0), hip=(0, -3, 0), kne=(3, 0, 0), ank=(0, 0, 0)),
                  R=dict(sho=(24, 10, 0), elb=(8, 0, 0), wri=(6, 0, 0), hip=(-3, 3, 0), kne=(6, 0, 0), ank=(0, 0, 0))),
}
FAB = {"P01": (3, 1.0), "P02": (3, .9), "P03": (3, .9), "P04": (3, 1.25), "P05": (3, 1.25), "P06": (3, .8), "P17": (3, 1.0), "P18": (3, 1.0), "P19": (3, 1.0), "P20": (3, 1.0)}
bpy.ops.wm.open_mainfile(filepath=SRC); sc = bpy.context.scene; sc.gravity = (0, 0, 0)
parts = [o for o in bpy.data.objects if o.type == "MESH"]
def only(o):
    for x in bpy.context.selected_objects: x.select_set(False)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
for o in parts: only(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
def side(o): return "L" if sum(v.co.x for v in o.data.vertices) > 0 else "R"
def sst(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def weld(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0012)
    bmesh.ops.dissolve_degenerate(bm, dist=.0008, edges=bm.edges)
    e = [e for e in bm.edges if e.is_boundary]                      # loops; short ones are gaps in the skin
    seen = set()
    for x in e:
        if x in seen: continue
        lp, st = [], [x]; seen.add(x)
        while st:
            y = st.pop(); lp.append(y)
            for v in y.verts:
                for z in v.link_edges:
                    if z.is_boundary and z not in seen: seen.add(z); st.append(z)
        if sum(y.calc_length() for y in lp) < .28:
            try: bmesh.ops.holes_fill(bm, edges=lp, sides=60)
            except Exception: pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    c = sum((v.co for v in bm.verts), Vector()) / len(bm.verts)
    if sum((f.calc_center_median() - c).dot(f.normal) * f.calc_area() for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bmesh.ops.join_triangles(bm, faces=bm.faces, angle_face_threshold=R(50), angle_shape_threshold=R(60), cmp_uvs=False)
    bm.to_mesh(o.data); bm.free()

def geod(o, src):
    me = o.data; D = np.full(len(me.vertices), 9.0); adj = [[] for _ in me.vertices]
    for e in me.edges:
        i, j = e.vertices; d = (me.vertices[i].co - me.vertices[j].co).length; adj[i].append((j, d)); adj[j].append((i, d))
    h = [(0.0, i) for i in src]
    for _, i in h: D[i] = 0
    while h:
        d, i = heapq.heappop(h)
        if d > D[i]: continue
        for j, w in adj[i]:
            if d + w < D[j]: D[j] = d + w; heapq.heappush(h, (D[j], j))
    return D

def n_(o): return o.name

def bverts(o):
    bm = bmesh.new(); bm.from_mesh(o.data); r = [v.index for v in bm.verts if v.is_boundary]; bm.free(); return r

for o in [x for x in parts if x.name in ("P11", "P12")]:                # a proper lugged sole under each boot
    weld(o); q = o.copy(); q.data = o.data.copy(); q.name = "S" + o.name[1:]; sc.collection.objects.link(q); bm = bmesh.new(); bm.from_mesh(q.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > .034], context="VERTS"); bm.to_mesh(q.data); bm.free(); parts.append(q)
W = {}                                                               # part -> {bone: weights}
for o in parts:
    if len(o.data.vertices) > 100 and n_(o) not in ('S11', 'S12'): weld(o)
    n = o.name; P = np.array([v.co[:] for v in o.data.vertices]); s = side(o); one = np.ones(len(P)); w = {}
    if n == "P01":
        bv = bverts(o); rest = one.copy()
        for q, x in (("L", 1), ("R", -1)):
            src = [i for i in bv if P[i, 0] * x > .15 and P[i, 1] < -.06 and 1.3 < P[i, 2] < 1.56]
            g = 1 - sst(geod(o, src), .03, .20) if src else 0 * one; w["arm" + q] = g; rest = rest - g; print("hem", q, len(src))
        w["torso"] = np.clip(rest, 0, 1)
    elif n in ("P17", "P18"): w["arm" + s] = one
    elif n in ("P02", "P03"):
        ax = (J[s]["wri"] - J[s]["elb"]).normalized(); t = (P - np.array(J[s]["wri"])) @ np.array(ax); g = sst(t, -.03, .04); w["fore" + s] = 1 - g; w["hand" + s] = g
    elif n in ("P19", "P20"): g = sst(P[:, 2], .82, 1.02); w["torso"] = g; w["thigh" + s] = 1 - g
    elif n in ("P09", "P10"): w["thigh" + s] = one
    elif n in ("P04", "P05"): g = sst(P[:, 2], .42, .58); w["thigh" + s] = g; w["shin" + s] = 1 - g
    elif n in ("P07", "P08"): w["shin" + s] = one
    elif n in ("P11", "P12", "S11", "S12"): g = sst(P[:, 2], .13, .22); w["shin" + s] = g; w["foot" + s] = 1 - g
    elif len(P) in (171, 97) or (abs(P[:, 0]).min() > .2 and P[:, 2].min() > 1.48 and P[:, 2].max() < 1.62): w["drop"] = one   # agency patches: not used
    else: w["torso"] = one
    W[n] = w

def rot(d): return (Matrix.Rotation(R(d[2]), 4, "Z") @ Matrix.Rotation(R(d[1]), 4, "Y") @ Matrix.Rotation(R(d[0]), 4, "X"))
def about(p, m): return Matrix.Translation(p) @ m @ Matrix.Translation(-p)
M = {"torso": Matrix.Identity(4)}; PJ = {}
for s in "LR":
    p = POSES[POSE][s]; j = J[s]
    A = about(j["sho"], rot(p["sho"])); B = A @ about(j["elb"], rot(p["elb"])); C = B @ about(j["wri"], rot(p["wri"]))
    T = about(j["hip"], rot(p["hip"])); S = T @ about(j["kne"], rot(p["kne"])); F = S @ about(j["ank"], rot(p["ank"]))
    M.update({"arm" + s: A, "fore" + s: B, "hand" + s: C, "thigh" + s: T, "shin" + s: S, "foot" + s: F})
    PJ.update({"arm" + s: (j["sho"], A @ j["elb"]), "fore" + s: (A @ j["elb"], B @ j["wri"]), "hand" + s: (B @ j["wri"], C @ (j["wri"] + (j["wri"] - j["elb"]).normalized() * .12)),
               "thigh" + s: (j["hip"], T @ j["kne"]), "shin" + s: (T @ j["kne"], S @ j["ank"]), "foot" + s: (S @ j["ank"], F @ (j["ank"] + Vector((0, -.18, -.18))))})
PAR = {"arm": "torso", "fore": "arm", "hand": "fore", "thigh": "torso", "shin": "thigh", "foot": "shin"}
keep = []
for o in parts:
    w = W[o.name]
    if "drop" in w: bpy.data.objects.remove(o); continue
    P = np.array([v.co[:] for v in o.data.vertices]); H = np.c_[P, np.ones(len(P))]; Q = 0 * P
    for b, g in w.items(): Q += (H @ np.array(M[b]).T)[:, :3] * np.broadcast_to(np.asarray(g, float), len(P))[:, None]
    o.data.vertices.foreach_set("co", Q.ravel()); o.data.update()
    for b, g in w.items():
        vg = o.vertex_groups.new(name=b); g = np.broadcast_to(np.asarray(g, float), len(P))
        for i in np.nonzero(g > .001)[0]: vg.add([int(i)], float(g[i]), "REPLACE")
    keep.append(o)

for o in keep:
    if o.name[0] == 'S':
        only(o); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .017; m.offset = 1.0; bpy.ops.object.modifier_apply(modifier='s'); m = o.modifiers.new('b', 'BEVEL'); m.width = .004; m.segments = 2; bpy.ops.object.modifier_apply(modifier='b'); o.data.shade_smooth(); continue
    if o.name not in FAB:
        if len(o.data.vertices) > 60 and o.name != "P24":
            only(o); m = o.modifiers.new("s", "SUBSURF"); m.levels = 2
            if o.name not in ("P00", "P15", "P16", "P21", "P23", "P25", "P11", "P12"): m.subdivision_type = "SIMPLE"; m.levels = 1
            bpy.ops.object.modifier_apply(modifier="s")
        o.data.shade_smooth(); continue
    lv, k = FAB[o.name]; lv = min(lv, 2) if QUICK else lv
    only(o); m = o.modifiers.new("s", "SUBSURF"); m.levels = lv; bpy.ops.object.modifier_apply(modifier="s")
    bm = bmesh.new(); bm.from_mesh(o.data); ring = {v for v in bm.verts if v.is_boundary}; w = {v.index: 1.0 for v in ring}
    for i in range(4):
        nr = set()
        for v in ring:
            for e in v.link_edges:
                y = e.other_vert(v)
                if y.index not in w: w[y.index] = 1 - .22 * (i + 1); nr.add(y)
        ring = nr
    bm.free(); g = o.vertex_groups.new(name="pin")
    for i, x in w.items(): g.add([i], x, "REPLACE")
    c = o.modifiers.new("c", "CLOTH"); st = c.settings; st.quality = 7; st.mass = .25
    st.tension_stiffness = st.compression_stiffness = 25; st.shear_stiffness = 8; st.bending_stiffness = .6
    st.tension_damping = st.compression_damping = 10; st.shear_damping = 8; st.bending_damping = 1; st.air_damping = 4
    st.vertex_group_mass = "pin"; st.pin_stiffness = 6; st.shrink_min = st.shrink_max = -.055 * k
    st.use_pressure = True; st.uniform_pressure_force = 2.2
    c.collision_settings.use_collision = False; c.collision_settings.use_self_collision = False
    N = 18 if QUICK else 46; c.point_cache.frame_end = N; t0 = time.time()
    for f in range(1, N + 1): sc.frame_set(f)
    bpy.ops.object.modifier_apply(modifier="c"); sc.frame_set(1); o.data.shade_smooth()
    print("SIM", o.name, len(o.data.vertices), round(time.time() - t0), "s", flush=True)
arm = bpy.data.armatures.new("rig"); ro = bpy.data.objects.new("rig", arm); sc.collection.objects.link(ro); only(ro)
bpy.ops.object.mode_set(mode="EDIT"); e = arm.edit_bones.new("torso"); e.head = (0, 0, 1.0); e.tail = (0, 0, 1.5)
for b, (h, t) in PJ.items(): e = arm.edit_bones.new(b); e.head, e.tail = h, t
for b in PJ: arm.edit_bones[b].parent = arm.edit_bones[PAR[b[:-1]] + ("" if PAR[b[:-1]] == "torso" else b[-1])]
bpy.ops.object.mode_set(mode="OBJECT")
for o in keep: o.parent = ro; md = o.modifiers.new("rig", "ARMATURE"); md.object = ro
for o in list(bpy.data.objects):
    if o.type in ("CAMERA", "LIGHT"): bpy.data.objects.remove(o)
bpy.ops.outliner.orphans_purge(do_recursive=True); bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True); print("BONES", {k: [tuple(round(x, 3) for x in v) for v in q] for k, q in PJ.items()})
