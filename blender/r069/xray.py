"""See-through you: glass skin, bones, lungs with a real branching airway. Metres; figure faces -Y, feet at z 0."""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix
import space
from space import lib, nodes, val, key, newmat, vm, ramp, linear


def ghost(name, col, power=2.6, strength=1.6, base=.02, bump=0.0, scale=60.0, room=False):
    """Only the edges of a surface glow, like an X-ray of thin cloth or skin."""
    m = bpy.data.materials.new(name); nt = m.node_tree; nt.nodes.clear(); N, L, n, mm = nodes(nt); ob = n("ShaderNodeTexCoord").outputs["Object"]
    nr = n("ShaderNodeBump", Strength=bump, Distance=.004, Height=n("ShaderNodeTexNoise", Vector=ob, Scale=scale, Detail=5.0).outputs[0]).outputs[0]
    f = mm("ABSOLUTE", vm(nt, "DOT_PRODUCT", nr, n("ShaderNodeNewGeometry").outputs["Incoming"])); e = mm("ADD", base, mm("POWER", mm("SUBTRACT", 1.0, mm("MINIMUM", f, 1.0)), power))
    em = n("ShaderNodeEmission", Color=(*col, 1), Strength=mm("MULTIPLY", mm("MULTIPLY", mm("MULTIPLY", e, n("ShaderNodeAttribute", {"attribute_name": "room"}).outputs["Fac"]) if room else e, strength), val(nt, "on", 1.0))); a = n("ShaderNodeAddShader"); L.new(em.outputs[0], a.inputs[0]); L.new(n("ShaderNodeBsdfTransparent").outputs[0], a.inputs[1])
    L.new(a.outputs[0], n("ShaderNodeOutputMaterial").inputs["Surface"]); m.cycles.emission_sampling = "NONE"; return m


def load(want):
    with bpy.data.libraries.load(lib.A("suit069", "anatomy.blend")) as (a, b): b.objects = [n for n in a.objects if want(n)]
    for o in b.objects: bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update(); return list(b.objects)


def skeleton(mat, want=lambda n: True):
    O = load(lambda n: "skeletion" in n and want(n))
    for o in O: M = o.matrix_world.copy(); M.translation.x += 7.41; o.matrix_world = M; o.data.materials.clear(); o.data.materials.append(mat); o.data.shade_smooth()
    return O


def body(mat):
    o = load(lambda n: n == "GEO-body_male_realistic")[0]; M = o.matrix_world.copy(); M.translation.x += 2.26; o.matrix_world = Matrix.Translation((0, -.014, -.045)) @ Matrix.Scale(1 / .925, 4) @ M; o.data.materials.clear(); o.data.materials.append(mat); o.data.shade_smooth()
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); from mathutils.bvhtree import BVHTree; T_ = BVHTree.FromBMesh(bm)      # drop the mouth bag and eye sockets: nobody's X-ray has a balloon in it
    kill = [v for v in bm.verts if v.co.z > 1.40 and abs(v.co.x) < .052 and T_.ray_cast(v.co + v.normal * .0015, v.normal, .16)[0] is not None]; bmesh.ops.delete(bm, geom=kill, context="VERTS"); keep = set(); st = [max(bm.verts, key=lambda v: v.co.z)]
    while st:
        v = st.pop()
        if v in keep: continue
        keep.add(v); st += [e.other_vert(v) for e in v.link_edges if e.other_vert(v) not in keep]
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in keep], context="VERTS"); bm.to_mesh(o.data); bm.free()
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); T_ = BVHTree.FromBMesh(bm); bm.verts.ensure_lookup_table(); room = []      # skin facing skin (armpits, between the legs) has no room to swell
    for v in bm.verts: h = T_.ray_cast(v.co + v.normal * .002, v.normal, .30); room.append(1.0 if h[0] is None else max(0.0, min(1.0, (h[3] - .05) / .25)) ** 1.5)
    for _ in range(14): room = [.5 * room[v.index] + .5 * sum(room[e.other_vert(v).index] for e in v.link_edges) / max(1, len(v.link_edges)) for v in bm.verts]
    bm.free(); at = o.data.attributes.new("room", "FLOAT", "POINT"); at.data.foreach_set("value", np.array([.12 + .88 * r if o.data.vertices[i].co.z < 1.42 else 1.0 for i, r in enumerate(room)], np.float32)); g = o.vertex_groups.new(name="swell"); g2 = o.vertex_groups.new(name="trunk")
    for v in o.data.vertices: g2.add([v.index], max(0, min(1, (1.36 - v.co.z) / .06)) * max(0, min(1, (v.co.z - .55) / .1)), "REPLACE")
    for v in o.data.vertices: g.add([v.index], max(.08, min(1.0, 1 - (v.co.z - 1.38) / .09)) * room[v.index], "REPLACE")
    k = o.modifiers.new("soft", "SMOOTH"); k.factor = .5; k.iterations = 16; k.vertex_group = "trunk"; s = o.modifiers.new("s", "SUBSURF"); s.render_levels = 2; s.levels = 0; return o


def bone_mat():
    m, nt, p = newmat("bone"); N, L, n, mm = nodes(nt); ob = n("ShaderNodeTexCoord").outputs["Object"]; z = n("ShaderNodeTexNoise", Vector=ob, Scale=45.0, Detail=8.0, Roughness=.65).outputs[0]
    L.new(n("ShaderNodeMix", {"data_type": "RGBA"}, _0=z, _6=(.42, .50, .58, 1), _7=(.88, .92, .95, 1)).outputs[2], p.inputs["Base Color"]); p.inputs["Roughness"].default_value = .42; p.inputs["Subsurface Weight"].default_value = .3; p.inputs["Subsurface Scale"].default_value = .01
    f = mm("POWER", n("ShaderNodeLayerWeight", Blend=.35).outputs["Facing"], 2.0); p.inputs["Emission Color"].default_value = (.35, .72, 1, 1); L.new(mm("MULTIPLY", f, .5), p.inputs["Emission Strength"])
    L.new(n("ShaderNodeBump", Strength=.5, Distance=.002, Height=z).outputs[0], p.inputs["Normal"]); mx = n("ShaderNodeMixShader", _0=mm("ADD", .17, mm("MULTIPLY", f, .80), clamp=True)); L.new(n("ShaderNodeBsdfTransparent").outputs[0], mx.inputs[1]); L.new(p.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N["Material Output"].inputs["Surface"]); return m


def lung_in(p, s):
    """True if a point is safely inside lung s (+1 = the figure's left)."""
    x, y, z = p[0] * s, p[1], p[2]; u = min(1, max(0, (z - 1.19) / .285)); w = .061 * math.sqrt(max(0, 1 - (max(0, u - .10) / .93) ** 2.6)); d = .088 * math.sqrt(max(0, 1 - (max(0, u - .10) / .95) ** 2.3))
    if w < .006 or z < 1.222: return False
    if s > 0 and (x - .012) ** 2 + (y + .085) ** 2 + ((z - 1.262) * .78) ** 2 < .058 ** 2: return False
    return ((x - .070 + .026 * u ** 1.6) / (w - .007)) ** 2 + ((y + .030 - .036 * u) / (d - .008)) ** 2 < 1


def lungs(mat):
    Z_ = np.load(lib.A("suit069", "lungs.npz")); obs = []
    for s in (1, -1):
        v, f = Z_[f"v{s}"], Z_[f"f{s}"]; c = Vector((s * .062, -.012, 1.325)); me = bpy.data.meshes.new("lung"); me.from_pydata((v - np.array(c)).tolist(), [], f.tolist()); me.shade_smooth(); me.materials.append(mat)
        if sum(me.polygons[i].normal.dot(me.polygons[i].center) for i in range(0, len(me.polygons), 50)) < 0: me.flip_normals()
        o = bpy.data.objects.new(f"lung{s}", me); bpy.context.scene.collection.objects.link(o); o.location = c; m = o.modifiers.new("sm", "SMOOTH"); m.factor = .5; m.iterations = 4; obs.append(o)
    return obs


def lung_mat():
    """Wet pink sponge with alveoli; 'strain' stretches the glow, 'rip' opens bright cracks where air tears out."""
    m, nt, p = newmat("lung"); N, L, n, mm = nodes(nt); ob = n("ShaderNodeTexCoord").outputs["Object"]; st = val(nt, "strain", 0.0); rip = val(nt, "rip", 0.0)
    v = n("ShaderNodeTexVoronoi", Vector=ob, Scale=170.0).outputs["Distance"]; big = n("ShaderNodeTexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=ob, Scale=52.0).outputs[0]; nz = n("ShaderNodeTexNoise", Vector=ob, Scale=20.0, Detail=6.0).outputs[0]
    c = n("ShaderNodeMix", {"data_type": "RGBA"}, _0=nz, _6=(.50, .10, .12, 1), _7=(.86, .40, .38, 1)).outputs[2]; c = n("ShaderNodeMix", {"data_type": "RGBA"}, _0=mm("SUBTRACT", 1.0, mm("MULTIPLY", big, 18.0, clamp=True)), _6=c, _7=(.36, .05, .07, 1)).outputs[2]
    L.new(n("ShaderNodeMix", {"data_type": "RGBA"}, _0=mm("MULTIPLY", st, .30), _6=c, _7=(.96, .72, .68, 1)).outputs[2], p.inputs["Base Color"])
    p.inputs["Subsurface Weight"].default_value = .6; p.inputs["Subsurface Radius"].default_value = (1, .3, .2); p.inputs["Subsurface Scale"].default_value = .012; p.inputs["Roughness"].default_value = .3; p.inputs["Coat Weight"].default_value = 1; p.inputs["Coat Roughness"].default_value = .07
    L.new(n("ShaderNodeBump", Strength=.55, Distance=.0018, Height=mm("SUBTRACT", mm("MULTIPLY", big, 1.5), mm("MULTIPLY", v, .6))).outputs[0], p.inputs["Normal"])
    wp = vm(nt, "ADD", ob, vm(nt, "SCALE", n("ShaderNodeTexNoise", Vector=ob, Scale=26.0, Detail=5.0).outputs[1], scale=.035)); cr = n("ShaderNodeTexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=wp, Scale=15.0).outputs[0]
    zone = n("ShaderNodeMapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=n("ShaderNodeTexNoise", Vector=ob, Scale=9.0, Detail=2.0).outputs[0], _1=mm("SUBTRACT", .74, mm("MULTIPLY", rip, .36)), _2=mm("SUBTRACT", .80, mm("MULTIPLY", rip, .34))).outputs[0]
    core = mm("MULTIPLY", zone, mm("LESS_THAN", cr, mm("MULTIPLY", rip, .0125))); lip = mm("MULTIPLY", zone, mm("LESS_THAN", cr, mm("MULTIPLY", rip, .021)))      # a dark wound with a raw red lip, not lightning
    bc = p.inputs["Base Color"].links[0].from_socket; bc = n("ShaderNodeMix", {"data_type": "RGBA"}, _0=lip, _6=bc, _7=(.55, .015, .012, 1)).outputs[2]; L.new(n("ShaderNodeMix", {"data_type": "RGBA"}, _0=core, _6=bc, _7=(.035, .0, .002, 1)).outputs[2], p.inputs["Base Color"])
    L.new(n("ShaderNodeMix", {"data_type": "RGBA"}, _0=lip, _6=(.55, .85, 1, 1), _7=(1.0, .06, .03, 1)).outputs[2], p.inputs["Emission Color"]); L.new(mm("ADD", mm("MULTIPLY", mm("SUBTRACT", lip, core), 1.6), mm("MULTIPLY", mm("MULTIPLY", n("ShaderNodeLayerWeight", Blend=.4).outputs["Facing"], st), .35)), p.inputs["Emission Strength"]); return m


def airway(mat, seed=3):
    """Windpipe and bronchi: a branching tree that stops at the lungs' surface."""
    r = random.Random(seed); cu = bpy.data.curves.new("airway", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = 1.0; cu.bevel_resolution = 4; cu.use_fill_caps = True; cnt = 0
    def seg(p, d, rad, ln, depth, s):
        nonlocal cnt; cnt += 1; pts = [p]; q = p.copy(); dd = d.copy()
        for i in range(4): dd = (dd + Vector([r.uniform(-.14, .14) for _ in range(3)])).normalized(); q = q + dd * ln / 4; pts.append(q.copy())
        sp = cu.splines.new("NURBS"); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 3
        for i, (a, b) in enumerate(zip(sp.points, pts)): a.co = (*b, 1); a.radius = rad * (1 - .22 * i / 4)
        if depth <= 0 or rad < .0005: return
        ax = dd.orthogonal().normalized(); ax.rotate(Matrix.Rotation(r.uniform(0, 6.28), 3, dd))
        for k in (1, -1):
            e = dd.copy(); e.rotate(Matrix.Rotation(k * r.uniform(.45, .85), 3, ax)); e = (e + Vector((s * .10, .02, -.18))).normalized(); L_ = ln * r.uniform(.70, .90); t = q + e * L_
            if s and depth < 8 and not lung_in(t, s): L_ *= .5; t = q + e * L_
            if s and depth < 8 and not lung_in(t, s): continue
            seg(q, e, rad * r.uniform(.66, .78), L_, depth - 1, s)
    seg(Vector((0, -.030, 1.52)), Vector((0, .10, -1)), .0085, .150, 0, 0)
    for s in (1, -1): seg(Vector((0, -.014, 1.372)), Vector((s * .80, .06, -.60)), .0064, .052, 9, s)
    o = bpy.data.objects.new("airway", cu); bpy.context.scene.collection.objects.link(o); cu.materials.append(mat); return o


def vapour(body_, a, b, n=1500, seed=4):
    """Water turning to vapour under the skin: tiny bubbles that swell in place."""
    rg = np.random.default_rng(seed); me = body_.data; V_ = np.array([body_.matrix_world @ v.co for v in me.vertices]); N_ = np.array([(body_.matrix_world.to_3x3() @ v.normal).normalized() for v in me.vertices]); ok = np.nonzero((V_[:, 2] > .85) & (V_[:, 2] < 1.47) & (np.abs(V_[:, 0]) < .45))[0]
    i = rg.choice(ok, n); P = V_[i] - N_[i] * rg.uniform(.008, .034, (n, 1)); R_ = rg.uniform(.0016, .0062, n) * (.6 + rg.random(n)); g = ghost("vap", (.70, .92, 1.0), 1.5, 1.5, .03)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=1, location=(0, 0, 900)); f = bpy.context.object; bpy.ops.object.shade_smooth(); f.data.materials.append(g)
    for k in range(n):
        o = bpy.data.objects.new("v", f.data); bpy.context.scene.collection.objects.link(o); o.location = P[k]; t = a + (b - a) * rg.uniform(0, .75)
        for fr, s_ in ((t, 0.0), (t + 9, .8), (b + 6, 1.0)): o.scale = (R_[k] * s_,) * 3; o.keyframe_insert("scale", frame=fr)
        for fr, d in ((a, 0.0), (b, .030)): o.location = P[k] + N_[i[k]] * d; o.keyframe_insert("location", frame=fr)
