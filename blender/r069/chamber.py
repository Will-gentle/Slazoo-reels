"""Houston, 1966: a steel vacuum chamber, its door, lamps, gauges and a lunch. Metres. The chamber is a drum along Y, floor at z 0."""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix
import space
from space import lib, nodes, val, key, newmat, vm, ramp, linear, tube, ring, metal
RAD, CZ = 1.55, 1.18                                                     # drum radius and axis height


def paint(name, col, wear=.35, rough=.42, scale=3.0):
    """Sixties enamel on steel: brushy gloss, chips, grime in the corners."""
    mt, nt, p = newmat(name); N, L, n, m = nodes(nt); ob = n("ShaderNodeTexCoord").outputs["Object"]
    a = n("ShaderNodeTexNoise", Vector=ob, Scale=scale, Detail=8.0, Roughness=.62).outputs[0]; f = n("ShaderNodeTexNoise", Vector=ob, Scale=42.0, Detail=9.0, Roughness=.70).outputs[0]; pt = n("ShaderNodeNewGeometry").outputs["Pointiness"]
    ed = m("MULTIPLY", m("SUBTRACT", pt, .512), 16.0, clamp=True); chip = m("GREATER_THAN", m("ADD", m("MULTIPLY", ed, .32), m("MULTIPLY", f, 1.0)), 1.0 - wear * .82); mix = lambda q, x, y: n("ShaderNodeMix", {"data_type": "RGBA"}, _0=q, _6=x, _7=y).outputs[2]
    c = mix(m("MULTIPLY", a, 1.0), (*[v * .62 for v in col], 1), (*[min(1, v * 1.15) for v in col], 1)); run = n("ShaderNodeTexNoise", Vector=n("ShaderNodeMapping", Vector=ob, Scale=(9, 9, .7)).outputs[0], Scale=2.0, Detail=5.0).outputs[0]
    c = mix(m("MULTIPLY", m("MAXIMUM", m("SUBTRACT", run, .55), 0.0), 2.2, clamp=True), c, (.075, .055, .035, 1)); L.new(mix(chip, c, (.20, .185, .17, 1)), p.inputs["Base Color"]); L.new(m("MULTIPLY", chip, .85), p.inputs["Metallic"])
    L.new(m("ADD", rough * .55, m("MULTIPLY", f, rough * .8)), p.inputs["Roughness"]); p.inputs["Coat Weight"].default_value = .25; p.inputs["Coat Roughness"].default_value = .2
    L.new(n("ShaderNodeBump", Strength=.35, Distance=.0015, Height=m("SUBTRACT", m("ADD", m("MULTIPLY", f, .5), a), m("MULTIPLY", chip, .5))).outputs[0], p.inputs["Normal"]); return mt


def lathe(name, prof, mat, seg=96, axis="Y", at=(0, 0, 0), smooth=True):
    V, F = [], []
    for r, y in prof:
        for k in range(seg): a = 2 * math.pi * k / seg; V.append((r * math.cos(a), y, r * math.sin(a)))
    for i in range(len(prof) - 1):
        for k in range(seg): F.append((i * seg + k, (i + 1) * seg + k, (i + 1) * seg + (k + 1) % seg, i * seg + (k + 1) % seg))
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); me.materials.append(mat); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.location = at
    if smooth: me.shade_smooth(); b = o.modifiers.new("b", "BEVEL"); b.width = .004; b.segments = 2; b.limit_method = "ANGLE"
    return o


def bolts(name, pts, nrm, r, mat):
    bm = bmesh.new()
    for p, d in zip(pts, nrm):
        M = Matrix.Translation(p) @ Vector(d).to_track_quat("Z", "Y").to_matrix().to_4x4(); bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=r, radius2=r * .94, depth=r * 1.2, matrix=M); bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=r * 1.5, radius2=r * 1.45, depth=r * .35, matrix=M @ Matrix.Translation((0, 0, -r * .55)))
    return lib.obj_from_bm(name, bm, mat, smooth=False)


def box(name, c, s, mat, bev=.006, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=s, verts=bm.verts); o = lib.obj_from_bm(name, bm, mat, smooth=False); o.location = c; o.rotation_euler = rot
    if bev: b = o.modifiers.new("b", "BEVEL"); b.width = bev; b.segments = 3; o.data.shade_smooth(); b.limit_method = "ANGLE"
    return o


def lamp(p, d, e=60, col=(1, .74, .46), cage=None, r=.055, on=None):
    """Bulkhead lamp: prismatic glass, wire cage, warm bulb. on: [(frame, 0..1)]"""
    d = Vector(d).normalized(); q = d.to_track_quat("Z", "Y").to_matrix().to_4x4(); M = Matrix.Translation(p) @ q
    g, nt, b = newmat("lampglass"); N, L, n, m = nodes(nt); k = val(nt, "on", 1.0); b.inputs["Base Color"].default_value = (.9, .9, .85, 1); b.inputs["Roughness"].default_value = .25; b.inputs["Emission Color"].default_value = (*col, 1); L.new(m("MULTIPLY", k, 9.0), b.inputs["Emission Strength"])
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=r); o = lib.obj_from_bm("bulb", bm, g); o.matrix_world = M @ Matrix.Diagonal((1, 1, 1.15, 1)); o.visible_shadow = False
    if cage:
        ring("lampbase", p, d, r * 1.55, .045, cage)
        for a in range(4):
            u = a * math.pi / 4; tube("wire", [M @ Vector((math.cos(u) * r * 1.35 * math.cos(t), math.sin(u) * r * 1.35 * math.cos(t), max(0, math.sin(t)) * r * 1.55)) for t in [i * math.pi / 8 for i in range(9)]], .0028, cage, seg=8)
    l = bpy.data.lights.new("lamp", "POINT"); l.energy = e; l.color = col; l.shadow_soft_size = r; lo = bpy.data.objects.new("lamp", l); bpy.context.scene.collection.objects.link(lo); lo.location = Vector(p) + d * r * 1.3
    if on:
        key(g, "on", on)
        for f, v in on: l.energy = e * v; l.keyframe_insert("energy", frame=f)
    return lo


def inside(on=None, e=1.0):
    """The drum from inside: ribbed steel wall, grating walkway, pipes, portholes, the far door."""
    wall = paint("wall", (.22, .30, .26), .34, .38); trim = paint("trim", (.42, .38, .28), .42, .38); st = metal("steel", (.55, .54, .52), .32); dk = lib.principled("rubber", (.018, .018, .018, 1), .6); red = paint("redp", (.36, .030, .02), .35, .35)
    lathe("drum", [(RAD, -3.4), (RAD, 3.2)], wall, 160, at=(0, 0, CZ))
    for i in range(9): y = -3.0 + i * .75; lathe("rib", [(RAD, y - .05), (RAD - .075, y - .05), (RAD - .075, y - .036), (RAD - .02, y - .030), (RAD - .02, y + .030), (RAD - .075, y + .036), (RAD - .075, y + .05), (RAD, y + .05)], trim, 160, at=(0, 0, CZ))
    pts, nr = [], []
    for i in range(8):
        for k in range(44): a = 2 * math.pi * k / 44; d = Vector((-math.cos(a), 0, -math.sin(a))); pts.append(Vector((math.cos(a) * (RAD - .004), -2.62 + i * .75, CZ + math.sin(a) * (RAD - .004)))); nr.append(d)
    bolts("rivets", pts, nr, .011, trim)
    lathe("end", [(RAD, 3.0), (1.18, 3.0), (1.18, 2.93), (1.06, 2.93), (1.06, 3.02), (.95, 3.10), (.5, 3.22), (.24, 3.25), (.24, 3.16), (.17, 3.16), (.17, 3.30)], wall, 160, at=(0, 0, CZ)); bolts("endb", [Vector((math.cos(a) * 1.12, 2.92, CZ + math.sin(a) * 1.12)) for a in [2 * math.pi * k / 24 for k in range(24)]], [(0, -1, 0)] * 24, .024, st)
    port((0, 3.18, CZ), (0, -1, 0), .17, st, (.75, .88, 1.0), 2.6)
    # walkway: bar grating
    bm = bmesh.new()
    for i in range(41): x = -.80 + i * .04; bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((x, 0, -.018)) @ Matrix.Diagonal((.0055, 6.2, .036, 1)))
    for i in range(62): y = -3.05 + i * .1; bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((0, y, -.008)) @ Matrix.Diagonal((1.62, .007, .012, 1)))
    lib.obj_from_bm("grating", bm, st, smooth=False)
    for x in (-.83, .83): box("angle", (x, 0, -.02), (.05, 6.2, .06), trim, .004)
    under = lib.principled("under", (.02, .02, .018, 1), .55); box("bilge", (0, 0, -.33), (1.3, 6.2, .01), under, 0)
    for x, z, r, mt in ((-1.36, 1.72, .034, red), (-1.42, 1.60, .022, st), (-1.45, 1.50, .022, st), (1.40, 1.66, .040, trim), (1.45, 1.54, .018, st)):
        tube("pipe", [(x, -3.2, z), (x, -1, z), (x, 1, z), (x, 3.0, z)], r, mt); [ring("clamp", (x, y, z), (0, 1, 0), r * 1.35, .035, st) for y in (-2.25, -.75, .75, 2.25)]
    for s in (1, -1):
        for y in (-1.9, 0.38, 1.9): a = math.radians(52); lamp(Vector((s * math.cos(a) * (RAD - .06), y, CZ + math.sin(a) * (RAD - .06))), (-s * math.cos(a), 0, -math.sin(a)), 26 * e, cage=st, on=on)
    return dict(wall=wall, trim=trim, st=st, dk=dk, red=red)


def port(p, d, r, st, glow=(.8, .9, 1), e=2.0, seg=16):
    """Thick porthole: flange, bolts, rubber, glass; something bright on the other side if e > 0."""
    d = Vector(d).normalized(); p = Vector(p); ring("flange", p, d, r * 1.55, .07, st, lip=.36); q = d.to_track_quat("Z", "Y").to_matrix()
    bolts("portb", [p + d * .042 + q @ Vector((math.cos(a) * r * 1.29, math.sin(a) * r * 1.29, 0)) for a in [2 * math.pi * k / seg for k in range(seg)]], [d] * seg, r * .075, st); ring("gasket", p + d * .02, d, r * 1.05, .03, lib.principled("gasket", (.012, .012, .012, 1), .6), lip=.08)
    g = bpy.data.materials.new("portglass"); nt = g.node_tree; nt.nodes.clear(); N, L, n, mm = nodes(nt); sm = n("ShaderNodeTexNoise", Vector=n("ShaderNodeTexCoord").outputs["Object"], Scale=9.0, Detail=6.0).outputs[0]; mx = n("ShaderNodeMixShader", _0=mm("ADD", .05, mm("MULTIPLY", n("ShaderNodeFresnel", IOR=1.5).outputs[0], .8))); L.new(n("ShaderNodeBsdfTransparent", Color=(.90, .95, .93, 1)).outputs[0], mx.inputs[1]); L.new(n("ShaderNodeBsdfGlossy", Roughness=mm("MULTIPLY", sm, .06)).outputs[0], mx.inputs[2]); L.new(mx.outputs[0], n("ShaderNodeOutputMaterial").inputs["Surface"])
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=64, radius1=r, radius2=r, depth=.03); o = lib.obj_from_bm("glass", bm, g); o.location = p; o.rotation_euler = d.to_track_quat("Z", "Y").to_euler(); o.visible_shadow = False
    if e:
        m = bpy.data.materials.new("beyondport"); nt = m.node_tree; nt.nodes.clear(); N, L, n, mm = nodes(nt); z = n("ShaderNodeSeparateXYZ", _0=n("ShaderNodeTexCoord").outputs["Object"]).outputs; nz = n("ShaderNodeTexNoise", Vector=n("ShaderNodeTexCoord").outputs["Object"], Scale=9.0, Detail=2.0).outputs[0]
        L.new(n("ShaderNodeEmission", Color=(*glow, 1), Strength=mm("MULTIPLY", mm("ADD", .35, nz), e)).outputs[0], n("ShaderNodeOutputMaterial").inputs["Surface"]); bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, segments=48, radius=r * 1.3); b_ = lib.obj_from_bm("bp", bm, m); b_.location = p - d * .10; b_.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    return o


def door():
    """The outside of the chamber: a dished steel door with a ring of clamps, a hand wheel and one round window."""
    wall = paint("wall", (.33, .42, .37), .34, .38); trim = paint("trim", (.62, .57, .43), .42, .36); st = metal("steel", (.58, .57, .55), .30); red = paint("redp", (.52, .05, .03), .35, .32); dk = lib.principled("rubber", (.018, .018, .018, 1), .6)
    lathe("shell", [(1.62, .60), (1.62, -.02), (1.86, -.02), (1.86, -.13), (1.44, -.13), (1.44, -.05)], wall, 200, at=(0, 0, CZ)); lathe("dish", [(1.52, -.10), (1.52, -.23), (1.36, -.23), (1.33, -.20), (1.10, -.36), (.80, -.47), (.50, -.525), (.335, -.535), (.335, -.40)], wall, 200, at=(0, 0, CZ)); lathe("band", [(1.525, -.12), (1.545, -.12), (1.545, -.21), (1.525, -.21)], trim, 200, at=(0, 0, CZ))
    n_ = 20; A = [2 * math.pi * (k + .5) / n_ for k in range(n_)]
    for a in A:                                                              # swing clamps
        c = Vector((math.cos(a), 0, math.sin(a))); o = box("clamp", Vector((0, -.23, CZ)) + c * 1.62, (.36, .10, .13), trim, .015); o.rotation_euler = (0, -a, 0); s = box("claw", Vector((0, -.27, CZ)) + c * 1.47, (.10, .07, .09), st, .012); s.rotation_euler = (0, -a, 0); t = tube("stud", [Vector((0, -.10, CZ)) + c * 1.66, Vector((0, -.42, CZ)) + c * 1.66], .022, st)
    bolts("cn", [Vector((math.cos(a) * 1.66, -.31, CZ + math.sin(a) * 1.66)) for a in A], [(0, -1, 0)] * n_, .042, st)
    port((0, -.555, CZ), (0, -1, 0), .30, st, e=0, seg=20)
    hx, hz = .0, CZ - .78; ring("hub", (hx, -.60, hz), (0, 1, 0), .055, .16, st); [tube("spoke", [(hx, -.66, hz), (hx + math.cos(a) * .11, -.67, hz + math.sin(a) * .11), (hx + math.cos(a) * .215, -.665, hz + math.sin(a) * .215)], .013, st) for a in [2 * math.pi * k / 5 + .3 for k in range(5)]]
    bpy.ops.mesh.primitive_torus_add(major_radius=.22, minor_radius=.019, major_segments=96, minor_segments=24, location=(hx, -.665, hz), rotation=(math.radians(90), 0, 0)); w = bpy.context.object; bpy.ops.object.shade_smooth(); w.data.materials.append(red)
    return dict(wall=wall, trim=trim, st=st, dk=dk, red=red)


def stencil(txt, size, loc, col=(.80, .78, .68), rot=(math.radians(90), 0, 0), align="CENTER", wear=.16):
    m = paint("sten", col, wear, .5, 8.0); o = space.text_tag(txt, size, m, .0008); o.location = loc; o.rotation_euler = rot; o.data.align_x = align; return o


DISH = [(.335, -.535), (.50, -.525), (.80, -.47), (1.10, -.36)]
def painted(txt, size, z, col, wear=.05):
    """Letters painted on the dished door: every corner sits on the steel."""
    o = stencil(txt, size, (0, 0, 0), col, wear=wear); o.data.extrude = 0; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > size * .12], cuts=3, use_grid_fill=True)
    for v in bm.verts:
        x, h = v.co.x, z - CZ + v.co.y; r = math.hypot(x, h); y = float(np.interp(r, [q[0] for q in DISH], [q[1] for q in DISH])); v.co = (x, y - .0022, CZ + h)
    bm.to_mesh(me); bm.free(); n = bpy.data.objects.new("painted", me); bpy.context.scene.collection.objects.link(n); me.materials.clear(); me.materials.append(o.data.materials[0]); bpy.data.objects.remove(o); n.visible_shadow = False; return n


def gauge(at=(0, 0, 0), r=.115, keys=None):
    """A brass-rimmed altitude gauge, thousands of feet. keys: [(frame, value 0..150)]"""
    st = metal("brass", (.72, .50, .22), .22); face = lib.principled("face", (.80, .76, .63, 1), .55); ink = lib.principled("ink", (.02, .018, .016, 1), .5); redk = lib.principled("redink", (.55, .03, .02, 1), .5); at = Vector(at)
    lathe("bezel", [(r * 1.0, .0), (r * 1.22, .0), (r * 1.26, -.012), (r * 1.22, -.030), (r * 1.10, -.040), (r * 1.02, -.034), (r * 1.0, -.012)], st, 128, at=at); bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, segments=96, radius=r * 1.02); f = lib.obj_from_bm("face", bm, face); f.rotation_euler = (math.radians(90), 0, 0); f.location = at + Vector((0, -.004, 0))
    ang = lambda v: math.radians(225 - 270 * v / 150)
    for i in range(76):
        v = i * 2; a = ang(v); big = v % 10 == 0; L_ = .16 if v % 30 == 0 else .11 if big else .06; o = box("tick", at + Vector((math.cos(a) * r * (.93 - L_ / 2), -.0052, math.sin(a) * r * (.93 - L_ / 2))), (r * L_, .0008, r * (.018 if big else .008)), redk if v >= 100 else ink, 0); o.rotation_euler = (0, -a, 0)
    for v in range(0, 151, 30): a = ang(v); t = space.text_tag(str(v), r * .17, ink, .0003); t.location = at + Vector((math.cos(a) * r * .62, -.0056, math.sin(a) * r * .62)); t.rotation_euler = (math.radians(90), 0, 0)
    for tx, z, s in (("ALTITUDE", .24, .115), ("THOUSANDS OF FEET", -.30, .075)): t = space.text_tag(tx, r * s, ink, .0003); t.location = at + Vector((0, -.0056, r * z)); t.rotation_euler = (math.radians(90), 0, 0)
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in ((-r * .22, 0, r * .022), (-r * .22, 0, -r * .022), (r * .30, 0, -r * .016), (r * .80, 0, 0), (r * .30, 0, r * .016))]; bm.faces.new(vs); nd = lib.obj_from_bm("needle", bm, redk, smooth=False); s = nd.modifiers.new("s", "SOLIDIFY"); s.thickness = .0016; nd.location = at + Vector((0, -.012, 0)); ring("cap", at + Vector((0, -.013, 0)), (0, 1, 0), r * .07, .008, st, lip=.95)
    for f_, v in keys or [(0, 0)]: nd.rotation_euler = (0, -ang(v), 0); nd.keyframe_insert("rotation_euler", frame=f_)
    g, nt, b = newmat("gglass"); b.inputs["Transmission Weight"].default_value = 1; b.inputs["Roughness"].default_value = .01; b.inputs["IOR"].default_value = 1.08; b.inputs["Coat Weight"].default_value = .6; bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=96, radius1=r, radius2=r, depth=.003); gl = lib.obj_from_bm("gglass", bm, g); gl.rotation_euler = (math.radians(90), 0, 0); gl.location = at + Vector((0, -.026, 0)); gl.visible_shadow = False; return nd


def coupling(mats, at=(0, 0, 0), pop=None, fps=30):
    """The oxygen hose fitting. Half stays on the suit, half flies off at frame `pop`. Axis is -Y (towards the lens)."""
    at = Vector(at); alu = metal("cualu", (.78, .79, .80), .22); redm = metal("cured", (.62, .035, .03), .28); blk = lib.principled("oring", (.012, .012, .012, 1), .45); hose = lib.principled("hoser", (.42, .025, .018, 1), .42)
    base = [lathe("cbase", [(.052, .012), (.052, -.006), (.046, -.009), (.046, -.012), (.034, -.012), (.034, -.034), (.0315, -.036), (.0315, -.040), (.034, -.042), (.034, -.052), (.026, -.054), (.026, .01)], alu, 128, at=at), lathe("corr", [(.0315, -.036), (.0338, -.037), (.0338, -.039), (.0315, -.040)], blk, 96, at=at)]; bolts("cb", [at + Vector((math.cos(a) * .0405, -.012, math.sin(a) * .0405)) for a in [2 * math.pi * k / 8 for k in range(8)]], [(0, -1, 0)] * 8, .0036, alu)
    e = bpy.data.objects.new("plug", None); bpy.context.scene.collection.objects.link(e); e.location = at
    P = [lathe("ccollar", [(.0345, -.030), (.043, -.030), (.045, -.033), (.045, -.036)] + [(.045 + (.0014 if i % 2 else 0), -.038 - i * .0022) for i in range(13)] + [(.045, -.070), (.041, -.073), (.030, -.074), (.030, -.110), (.027, -.112), (.027, -.045), (.0345, -.045)], redm, 128)]
    for k in range(3): a = 2 * math.pi * k / 3 + .5; b = box("lug", (math.cos(a) * .046, -.050, math.sin(a) * .046), (.012, .022, .010), alu, .002); b.rotation_euler = (0, -a, 0); P.append(b)
    P.append(tube("chose", [(0, -.075, 0), (0, -.16, -.004), (.015, -.27, -.05), (.05, -.38, -.16), (.09, -.46, -.34)], .0265, hose, ribs=120, rib=.10, seg=48)); P.append(ring("jub", (0, -.094, 0), (0, 1, 0), .0315, .012, alu))
    for o in P: o.parent = e
    if pop is not None:
        for f, p, r in ((pop - 40, (0, 0, 0), (0, 0, 0)), (pop - 1, (0, -.0008, 0), (0, .02, 0)), (pop, (0, -.004, .0005), (.03, .10, .01)), (pop + 2, (.004, -.030, .004), (.10, .30, .06)), (pop + 5, (.014, -.070, .014), (.26, .60, .18)), (pop + 10, (.032, -.110, .020), (.48, .85, .36)), (pop + 24, (.060, -.150, -.004), (.66, 1.1, .55)), (pop + 60, (.10, -.19, -.05), (.8, 1.3, .8))):
            e.location = at + Vector(p); e.rotation_euler = r; e.keyframe_insert("location", frame=f); e.keyframe_insert("rotation_euler", frame=f)
    return e, base


def lunch(at=(0, 0, 0)):
    """What he did next: a steel lunchbox, a flask, a sandwich with one bite gone."""
    at = Vector(at); tin = paint("tin", (.10, .22, .40), .30, .30, 6.0); st = metal("tins", (.75, .74, .72), .25); obs = []
    box("lb", at + Vector((-.17, .10, .062)), (.24, .125, .124), tin, .010); bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=.0625, depth=.24, location=at + Vector((-.17, .10, .124)), rotation=(0, math.radians(90), 0)); c = bpy.context.object; bpy.ops.object.shade_smooth_by_angle(); c.data.materials.append(tin); b = c.modifiers.new("b", "BEVEL"); b.width = .005; b.segments = 3
    for x in (-.24, -.10): box("latch", at + Vector((x, .035, .118)), (.022, .006, .034), st, .002)
    tube("handle", [at + Vector(p) for p in ((-.215, .10, .186), (-.212, .10, .212), (-.17, .10, .220), (-.128, .10, .212), (-.125, .10, .186))], .0065, lib.principled("bak", (.03, .015, .01, 1), .35))
    fl = lathe("flask", [(0, .0), (.041, .0), (.043, .004), (.043, .185), (.038, .200), (.033, .206)], paint("fl", (.45, .07, .05), .32, .25), 96); fl.rotation_euler = (math.radians(-90), 0, 0); fl.rotation_euler.x = math.radians(90); fl.scale = (1, -1, 1); fl.location = at + Vector((.255, .20, 0)); cp = lathe("cup", [(.034, .200), (.036, .204), (.034, .262), (.030, .268), (0, .268)], st, 96); cp.rotation_euler = fl.rotation_euler; cp.scale = fl.scale; cp.location = fl.location
    rg = np.random.default_rng(11); base = at + Vector((.082, -.035, 0)); turn = math.radians(-160)              # half a sandwich, cut face to the lens
    A, C, T_ = Vector((-.066, -.066)), Vector((.066, -.066)), Vector((-.066, .066)); cen = (A + C + T_) / 3                # A is the crusty corner; C to T_ is the knife cut
    br, nt, p = newmat("bread"); N, L, n, m = nodes(nt); ob = n("ShaderNodeTexCoord").outputs["Object"]; q = n("ShaderNodeSeparateXYZ", _0=ob); wob = m("MULTIPLY", m("SUBTRACT", n("ShaderNodeTexNoise", Vector=ob, Scale=55.0, Detail=4.0).outputs[0], .5), .0035)
    edge = m("ADD", m("MINIMUM", m("ADD", q.outputs[0], .066), m("ADD", q.outputs[1], .066)), wob); cr = m("SUBTRACT", 1.0, m("MULTIPLY", m("SUBTRACT", edge, .0016), 420.0, clamp=True)); tan = m("SUBTRACT", 1.0, m("MULTIPLY", m("SUBTRACT", edge, .003), 160.0, clamp=True))
    mix = lambda f, a_, b_: n("ShaderNodeMix", {"data_type": "RGBA"}, _0=f, _6=a_, _7=b_).outputs[2]; v1 = n("ShaderNodeTexVoronoi", {"feature": "SMOOTH_F1"}, Vector=ob, Scale=310.0, Smoothness=.35).outputs[0]; v2 = n("ShaderNodeTexVoronoi", {"feature": "SMOOTH_F1"}, Vector=ob, Scale=640.0, Smoothness=.3).outputs[0]
    pore = m("MULTIPLY", m("SUBTRACT", .42, v1), 3.0, clamp=True); crumb = mix(m("MULTIPLY", pore, .55), (.82, .70, .50, 1), (.55, .38, .20, 1)); L.new(mix(cr, mix(m("MULTIPLY", tan, .5), crumb, (.62, .38, .16, 1)), mix(n("ShaderNodeTexNoise", Vector=ob, Scale=38.0, Detail=5.0).outputs[0], (.16, .055, .016, 1), (.42, .19, .06, 1))), p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = .82; p.inputs["Subsurface Weight"].default_value = .45; p.inputs["Subsurface Radius"].default_value = (1, .6, .35); p.inputs["Subsurface Scale"].default_value = .004; L.new(n("ShaderNodeBump", Strength=.9, Distance=.0011, Height=m("MULTIPLY", m("SUBTRACT", 1.0, cr), m("ADD", v1, m("MULTIPLY", v2, .5)))).outputs[0], p.inputs["Normal"])
    def rim(k):                                                                                        # outline of the triangle with soft crust corners
        P_ = []; R_ = .010
        for i, (u, v, w_) in enumerate(((T_, A, C), (A, C, T_), (C, T_, A))):
            r_ = R_ if i == 0 else .0035; d1, d2 = (u - v).normalized(), (w_ - v).normalized(); s0, s1 = v + d1 * r_, v + d2 * r_
            P_ += [s0 * (1 - t) ** 2 + v * 2 * t * (1 - t) + s1 * t * t for t in np.linspace(0, 1, 10)]; e1 = w_ - d2 * (R_ if i == 2 else .0035); P_ += [s1.lerp(e1, t) for t in np.linspace(0, 1, k)[1:-1]]
        return P_
    def place(o, z, tilt=(0, 0)): o.location = base + Vector((0, 0, z)); o.rotation_euler = (math.radians(tilt[0]), math.radians(tilt[1]), turn); return o
    def bread(z, h, sag, seed, tilt=(0, 0)):
        bm = bmesh.new(); f = bm.faces.new([bm.verts.new((q_.x, q_.y, 0)) for q_ in rim(24)]); e = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, verts=[g for g in e["geom"] if isinstance(g, bmesh.types.BMVert)], vec=(0, 0, h)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        o = lib.obj_from_bm("bread", bm, br, smooth=True); r_ = o.modifiers.new("r", "REMESH"); r_.mode = "VOXEL"; r_.voxel_size = .00085; r_.use_smooth_shade = True; sm = o.modifiers.new("s", "SMOOTH"); sm.factor = .5; sm.iterations = 7
        for nm, sc_, st_ in (("big", .035, .0030), ("mid", .009, .0013), ("fine", .0024, .0008)):
            tx = bpy.data.textures.new(nm + str(seed), "CLOUDS"); tx.noise_scale = sc_; d = o.modifiers.new(nm, "DISPLACE"); d.texture = tx; d.strength = st_; d.texture_coords = "LOCAL"
        return place(o, z, tilt)
    def leaf(z, grow, amp, freq, th, mat, seed, droop=0.0, pull=1.0):                                    # a thin filling: flat inside, free to ripple where it leaves the bread
        O_ = [q_ for q_ in rim(110)]; n_ = len(O_); V_, F2 = [], []; ph = rg.uniform(0, 6.28, 8); nv = 26
        for j in range(nv):
            v = (j / (nv - 1)) ** .7
            for i, q_ in enumerate(O_):
                u = 2 * math.pi * i / n_; w_ = sum(math.sin(u * freq * k_ + ph[k_]) / k_ ** .8 for k_ in (1, 2, 3)); out = (q_ - cen).normalized(); far = max(0.0, (v - .70) / .30)
                c_ = cen + (q_ - cen) * v * pull + out * (grow + .35 * grow * math.sin(u * 5 + ph[4])) * far; V_.append((c_.x, c_.y, amp * w_ * far ** 1.4 - droop * far ** 2 + .0004 * math.sin(c_.x * 210 + ph[5]) * math.sin(c_.y * 180 + ph[6])))
        for j in range(nv - 1):
            for i in range(n_): F2.append((j * n_ + i, j * n_ + (i + 1) % n_, (j + 1) * n_ + (i + 1) % n_, (j + 1) * n_ + i))
        me = bpy.data.meshes.new("leaf"); me.from_pydata(V_, [], F2); me.shade_smooth(); me.materials.append(mat); o = bpy.data.objects.new("leaf", me); bpy.context.scene.collection.objects.link(o); so = o.modifiers.new("so", "SOLIDIFY"); so.thickness = th; so.offset = 0; o.modifiers.new("ss", "SUBSURF").render_levels = 1; return place(o, z)
    def food(nm, c1, c2, sc_, rough, sss, bump, trans=0.0):
        mt, nt_, p_ = newmat(nm); N_, L_, n2, m2 = nodes(nt_); ob_ = n2("ShaderNodeTexCoord").outputs["Object"]; f_ = n2("ShaderNodeTexNoise", Vector=ob_, Scale=sc_, Detail=6.0, Roughness=.6).outputs[0]
        L_.new(n2("ShaderNodeMix", {"data_type": "RGBA"}, _0=m2("MULTIPLY", m2("SUBTRACT", f_, .3), 2.4, clamp=True), _6=c1, _7=c2).outputs[2], p_.inputs["Base Color"]); p_.inputs["Roughness"].default_value = rough; p_.inputs["Subsurface Weight"].default_value = sss; p_.inputs["Subsurface Scale"].default_value = .004; p_.inputs["Transmission Weight"].default_value = trans; L_.new(n2("ShaderNodeBump", Strength=.5, Distance=bump, Height=f_).outputs[0], p_.inputs["Normal"]); return mt
    ham = food("ham", (.62, .20, .17, 1), (.86, .46, .40, 1), 60.0, .26, .5, .0006); che = food("cheese", (.86, .50, .09, 1), (.90, .60, .16, 1), 20.0, .34, .5, .0002); tom = food("tomato", (.52, .03, .015, 1), (.74, .12, .05, 1), 75.0, .12, .5, .0006); let = food("lettuce", (.10, .25, .03, 1), (.42, .58, .16, 1), 48.0, .34, .35, .0009, .12)
    bread(.0010, .0135, 0, 1); leaf(.0158, .0030, .0011, 4, .0016, ham, 2); leaf(.0178, .0022, .0010, 5, .0016, ham, 3); leaf(.0196, .0040, .0003, 2, .0020, che, 4, droop=.0030); leaf(.0225, -.0005, .0002, 3, .0040, tom, 5); leaf(.0262, .0068, .0032, 9, .0006, let, 6); leaf(.0274, .0050, .0026, 11, .0006, let, 7); bread(.0288, .0135, 0, 2, (1.5, -1.0))
    for k in range(26):                                                                                # crumbs on the paper
        x_, y_ = rg.normal(0, .045, 2); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=float(rg.uniform(.0005, .0017)), location=base + Vector((x_ * 1.2 + .01, y_ - .075, .0022))); c = bpy.context.object; c.scale = rg.uniform(.6, 1.3, 3); c.data.materials.append(br)
    wx = lib.principled("wax", (.84, .82, .74, 1), .35, **{"Transmission Weight": .25}); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=60, y_segments=60, size=.12); r = np.random.default_rng(3)
    for v in bm.verts: x, y = v.co.x, v.co.y; v.co.z = .0015 + .010 * max(0, max(abs(x), abs(y)) / .12 - .72) * 3.2 * (1 + math.sin(31 * x + 17 * y)) * .5 + .0012 * math.sin(90 * x + 40 * y) * math.sin(55 * y - 20 * x)
    w = lib.obj_from_bm("paper", bm, wx); w.location = at + Vector((.078, -.02, .0005)); w.rotation_euler = (0, 0, .22)


def panel(mat):
    """A patch of the suit's chest behind the fitting: quilted cloth with pulled stitches."""
    n = 620; h = .90; X, Y = np.meshgrid(np.linspace(-h, h, n), np.linspace(-h, h, n)); r = np.hypot(X, Y); th = np.arctan2(Y, X); Z = .010 + .13 * r * r - .010 * np.exp(-((r - .085) / .010) ** 2) + .0035 * np.sin(th * 9 + 2.0 * np.sin(th * 3)) * np.exp(-((r - .09) / .045) ** 2) + .004 * np.sin(X * 31 + 2.5 * np.sin(Y * 17)) * np.clip((r - .10) / .1, 0, 1)
    i = np.arange(n * n).reshape(n, n); f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); me = bpy.data.meshes.new("panel"); me.from_pydata(np.stack([X, Z, Y], -1).reshape(-1, 3).tolist(), [], f.tolist()); me.shade_smooth(); ul = me.uv_layers.new(name="UVMap"); li = np.empty(len(me.loops), int); me.loops.foreach_get("vertex_index", li)
    uv = np.stack([.14 + X * .16, .16 + Y * .10], -1).reshape(-1, 2)[li]; ul.data.foreach_set("uv", uv.astype(np.float32).ravel()); me.materials.append(mat); o = bpy.data.objects.new("panel", me); bpy.context.scene.collection.objects.link(o)
    th_ = lib.principled("thread", (.55, .08, .05, 1), .7)
    for k in range(64):
        a = 2 * math.pi * k / 64; c = Vector((math.cos(a), 0, math.sin(a))); t = Vector((-math.sin(a), 0, math.cos(a))); y = .010 + .13 * .085 ** 2 - .0105; tube("st", [c * .085 - t * .0028 + Vector((0, y, 0)), c * .085 + Vector((0, y - .0016, 0)), c * .085 + t * .0028 + Vector((0, y, 0))], .0006, th_, seg=6)
    return o
