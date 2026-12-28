"""Two small sets for reel 028: a hotel rooftop laid out for a watch party (no people), and a burglar alarm bell."""
import math, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.dirname(HERE))
import bpy, bmesh
from mathutils import Vector
import lib, env
from env import nodes, val, key, newmat, box


def lathe(name, prof, mat, seg=64, loc=(0, 0, 0)):
    V, F = [], []
    for r, z in prof:
        for k in range(seg): a = 2 * math.pi * k / seg; V.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(len(prof) - 1):
        for k in range(seg): F.append((i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k))
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(32)); me.materials.append(mat)   # sharp corners: smoothed ones turn glass black
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.location = loc; return o


def tube(name, pts, r, mat):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 5; cu.resolution_u = 12
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts) - 1)
    for b, p in zip(sp.bezier_points, pts): b.co = p; b.handle_left_type = b.handle_right_type = "AUTO"
    cu.materials.append(mat); o = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(o); return o


def rooftop(sc):
    """Cocktails, a transistor radio and string lights on a parapet table, looking out to sea. World = env.sky()."""
    w = env.sky(sc); con = env.concrete("parapet", (0.50, 0.46, 0.40), 1e6); Z = 22.0
    env.ocean()[0].location.z = -1.15; env.headland()
    box("deck", (-5, -4, Z - 0.2), (5, 3.2, Z), env.concrete("deck", (0.30, 0.27, 0.24), 1.2), 0.0)
    box("parapet", (-5, 3.0, Z), (5, 3.3, Z + 0.42), con, 0.03)
    wood = newmat("teak"); N, L, n, m = nodes(wood[1]); c = n("ShaderNodeTexCoord").outputs["Object"]
    g = n("ShaderNodeTexNoise", Vector=n("ShaderNodeMapping", Vector=c, Scale=(1.5, 26, 26)).outputs[0], Scale=2.0, Detail=8.0).outputs[0]
    L.new(n("ShaderNodeMix", {"data_type": "RGBA"}, _0=g, _6=(0.09, 0.035, 0.012, 1), _7=(0.36, 0.17, 0.07, 1)).outputs[2], wood[2].inputs["Base Color"]); wood[2].inputs["Roughness"].default_value = 0.35; wood[2].inputs["Coat Weight"].default_value = 0.5
    top = Z + 0.74
    for i in range(6): box("slat", (-0.62, 0.30 + i * 0.125, top - 0.03), (0.62, 0.415 + i * 0.125, top), wood[0], 0.006)
    for x in (-0.5, 0.5):
        for y in (0.36, 0.96): box("leg", (x - 0.025, y - 0.025, Z), (x + 0.025, y + 0.025, top - 0.03), wood[0], 0.004)
    glass, _, p = newmat("glass"); p.inputs["Transmission Weight"].default_value = 1.0; p.inputs["Roughness"].default_value = 0.0; p.inputs["IOR"].default_value = 1.47; p.inputs["Base Color"].default_value = (0.97, 0.99, 0.98, 1)
    def drink(x, y, col, h=0.15, r=0.037):
        lathe("tumbler", [(0, 0.0), (r * 0.86, 0.0), (r * 0.9, 0.006), (r, h), (r - 0.0015, h + 0.001), (r - 0.003, h), (r * 0.9 - 0.004, 0.016), (0, 0.014)], glass, 64, (x, y, top))
        li, _, q = newmat("drink"); q.inputs["Base Color"].default_value = (*col, 1); q.inputs["Transmission Weight"].default_value = 0.92; q.inputs["Roughness"].default_value = 0.0; q.inputs["IOR"].default_value = 1.34; q.inputs["Transmission Weight"].default_value = 0.55; q.inputs["Emission Color"].default_value = (*col, 1); q.inputs["Emission Strength"].default_value = 0.22   # stands in for the lights scattering in the juice
        lathe("liquid", [(0, 0.0145), (r * 0.9 - 0.0045, 0.0165), (r * 0.965 - 0.0035, h * 0.72), (0, h * 0.72)], li, 64, (x, y, top))
        rr = random.Random(int(x * 100))
        for k in range(3):
            o = box("ice", (-0.013,) * 3, (0.013,) * 3, glass, 0.003); o.location = (x + rr.uniform(-0.012, 0.012), y + rr.uniform(-0.012, 0.012), top + h * (0.52 + 0.09 * k)); o.rotation_euler = [rr.uniform(0, 3) for _ in range(3)]
        tube("straw", [(x - 0.01, y, top + 0.02), (x + 0.012, y + 0.004, top + h), (x + 0.03, y + 0.01, top + h + 0.055)], 0.0028, lib.principled("straw", (0.85, 0.12, 0.10, 1), 0.4))
    drink(-0.03, 0.42, (1.0, 0.45, 0.08)); drink(0.13, 0.56, (0.95, 0.12, 0.14)); drink(0.24, 0.80, (1.0, 0.68, 0.18))
    # transistor radio: the countdown went out on short wave
    body = lib.principled("radio", (0.03, 0.17, 0.17, 1), 0.28); body.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = 0.6
    chrome = lib.principled("chrome", (0.8, 0.8, 0.8, 1), 0.12, 1.0); cream = lib.principled("cream", (0.75, 0.68, 0.52, 1), 0.4)
    R = bpy.data.objects.new("radio", None); sc.collection.objects.link(R); parts = [box("rb", (-0.10, -0.028, 0), (0.10, 0.028, 0.125), body, 0.010), box("rg", (-0.09, -0.031, 0.012), (0.022, -0.026, 0.113), chrome, 0.003), box("rd", (0.033, -0.031, 0.070), (0.092, -0.026, 0.113), cream, 0.002)]
    for i in range(14):
        for j in range(12): bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.0026, depth=0.002, location=(-0.085 + i * 0.0078, -0.0312, 0.018 + j * 0.0081), rotation=(math.pi / 2, 0, 0)); q = bpy.context.object; q.data.materials.append(lib.principled("hole", (0.005, 0.005, 0.005, 1), 0.8) if not bpy.data.materials.get("hole") else bpy.data.materials["hole"]); parts.append(q)
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.021, depth=0.014, location=(0.062, -0.034, 0.038), rotation=(math.pi / 2, 0, 0)); bpy.context.object.data.materials.append(chrome); parts.append(bpy.context.object)
    parts.append(tube("aerial", [(0.085, 0.01, 0.12), (0.13, 0.03, 0.30), (0.18, 0.05, 0.50)], 0.0018, lib.principled("aerial", (0.80, 0.79, 0.76, 1), 0.55, 0.35)))   # satin, not mirror: chrome vanished against the dark sky
    for q in parts: q.parent = R
    R.location = (-0.17, 0.74, top); R.rotation_euler = (0, 0, 0.42)
    # string lights sag between poles
    wire = lib.principled("wire", (0.01, 0.01, 0.01, 1), 0.6); hues = [(1.0, 0.55, 0.2), (1.0, 0.18, 0.10), (0.25, 0.9, 0.35), (1.0, 0.75, 0.25), (0.25, 0.5, 1.0)]; ms = []
    for h in hues:
        m_, nt, p = newmat("fairy"); N, L, n, m = nodes(nt); L.new(m("MULTIPLY", val(nt, "on", 1.0), 14.0), p.inputs["Emission Strength"]); p.inputs["Emission Color"].default_value = (*h, 1); p.inputs["Base Color"].default_value = (*h, 1); ms.append(m_)
    for (a, b, sag) in (((-1.5, 2.6, Z + 1.95), (1.6, 2.6, Z + 1.85), 0.26), ((-1.5, 2.6, Z + 1.95), (1.2, 1.0, Z + 1.75), 0.20)):
        a, b = Vector(a), Vector(b); P = [a.lerp(b, t / 8) - Vector((0, 0, sag * 4 * (t / 8) * (1 - t / 8))) for t in range(9)]; tube("wire", P, 0.005, wire)
        for k in range(17):
            t = (k + 0.5) / 17; q = a.lerp(b, t) - Vector((0, 0, sag * 4 * t * (1 - t) + 0.05)); lathe("fbulb", [(0, 0.03), (0.012, 0.028), (0.014, 0.012), (0.026, -0.012), (0.027, -0.026), (0.016, -0.045), (0, -0.05)], ms[k % 5], 20, q)
    for x in (-1.5, 1.6): bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.03, depth=2.0, location=(x, 2.6, Z + 1.0)); bpy.context.object.data.materials.append(wood[0])
    l = lib.area_light("fairy_fill", (0.2, 0.0, Z + 2.5), (0, 0, 0), 2.6, 60, (1.0, 0.62, 0.34)); l.visible_glossy = False
    # a warm strip behind the table so the drinks glow from within (hidden from the camera, seen through the glass)
    k = lib.area_light("window_back", (0.1, 2.3, top + 0.12), (0, 0, 0), 2.6, 34, (1.0, 0.66, 0.36), size_y=0.5); lib.look_at(k, (0.0, 0.6, top + 0.08)); k.visible_transmission = True
    return w, ms, top


def alarm(sc):
    """A 1960s burglar alarm gong on a painted brick wall; the hammer hits the shell. Returns (hammer, gong, lamp)."""
    w = bpy.data.worlds.new("w"); sc.world = w; w.node_tree.nodes["Background"].inputs[0].default_value = (0.004, 0.008, 0.02, 1)
    wall, nt, p = newmat("brick"); N, L, n, m = nodes(nt); c = n("ShaderNodeTexCoord").outputs["Object"]; q = n("ShaderNodeSeparateXYZ", _0=c); uv = n("ShaderNodeCombineXYZ", _0=q.outputs[0], _1=q.outputs[2]).outputs[0]
    nz = n("ShaderNodeTexNoise", Vector=c, Scale=16.0, Detail=9.0, Roughness=0.65).outputs[0]
    b = n("ShaderNodeTexBrick", Vector=uv, Color1=(0.30, 0.25, 0.20, 1), Color2=(0.22, 0.17, 0.135, 1), Mortar=(0.10, 0.095, 0.085, 1), Scale=1.0); b.inputs["Mortar Size"].default_value = 0.006; b.inputs["Mortar Smooth"].default_value = 0.4; b.inputs["Brick Width"].default_value = 0.215; b.inputs["Row Height"].default_value = 0.075
    L.new(n("ShaderNodeMix", {"data_type": "RGBA", "blend_type": "MULTIPLY"}, _0=0.75, _6=b.outputs[0], _7=n("ShaderNodeCombineColor", _0=nz, _1=nz, _2=nz).outputs[0]).outputs[2], p.inputs["Base Color"]); p.inputs["Roughness"].default_value = 0.72
    L.new(n("ShaderNodeBump", Strength=1.0, Distance=0.012, Height=m("ADD", m("MULTIPLY", m("SUBTRACT", 1.0, b.outputs[1]), 1.0), m("MULTIPLY", nz, 0.35))).outputs[0], p.inputs["Normal"])
    lib.plane("wall", 6, 6, (0, 0, 0), (math.pi / 2, 0, 0), wall)
    red, nt, p = newmat("gong"); N, L, n, m = nodes(nt); c = n("ShaderNodeTexCoord").outputs["Object"]; wr = n("ShaderNodeTexNoise", Vector=c, Scale=18.0, Detail=10.0, Roughness=0.7).outputs[0]; chip = n("ShaderNodeMapRange", Value=wr, _1=0.60, _2=0.63).outputs[0]
    L.new(n("ShaderNodeMix", {"data_type": "RGBA"}, _0=chip, _6=(0.42, 0.012, 0.010, 1), _7=(0.30, 0.27, 0.24, 1)).outputs[2], p.inputs["Base Color"]); L.new(chip, p.inputs["Metallic"]); L.new(m("ADD", 0.16, m("MULTIPLY", wr, 0.30)), p.inputs["Roughness"]); p.inputs["Coat Weight"].default_value = 0.5
    L.new(n("ShaderNodeBump", Strength=0.3, Distance=0.002, Height=m("SUBTRACT", 1.0, chip)).outputs[0], p.inputs["Normal"])
    steel = lib.principled("steel", (0.55, 0.55, 0.54, 1), 0.28, 1.0); grey = lib.principled("grey", (0.10, 0.11, 0.115, 1), 0.45, 0.4)
    g = lathe("gong", [(0, 0.075), (0.02, 0.075), (0.06, 0.071), (0.10, 0.056), (0.126, 0.030), (0.134, 0.004), (0.137, 0.0), (0.132, -0.002), (0.122, 0.028), (0.0, 0.066)], red, 128); g.rotation_euler = (math.pi / 2, 0, 0); g.location = (0, -0.055, 0)
    s = lathe("nut", [(0, 0.022), (0.010, 0.021), (0.014, 0.014), (0.014, 0), (0.024, 0), (0.024, -0.003)], steel, 6); s.rotation_euler = (math.pi / 2, 0, 0); s.location = (0, -0.131, 0)
    box("base", (-0.075, -0.05, -0.25), (0.075, 0.0, 0.05), grey, 0.012)
    tube("conduit", [(0, -0.025, -0.24), (0, -0.025, -0.7), (0, -0.025, -1.6)], 0.013, grey)
    hm = bpy.data.objects.new("hammer", None); sc.collection.objects.link(hm); hm.location = (0.045, -0.052, -0.215)
    a = tube("harm", [(0, 0, 0), (0.015, -0.008, 0.035), (0.028, -0.010, 0.062)], 0.004, steel); a.parent = hm
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.014, location=(0.028, -0.010, 0.066)); bpy.context.object.data.materials.append(steel); bpy.ops.object.shade_smooth(); bpy.context.object.parent = hm
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.013, depth=0.022, location=(0.045, -0.055, -0.215), rotation=(math.pi / 2, 0, 0)); bpy.context.object.data.materials.append(steel); bpy.ops.object.shade_auto_smooth()   # the hammer's pivot
    k = lib.area_light("key", (-0.9, -1.1, 0.9), (0, 0, 0), 0.35, 26, (0.66, 0.80, 1.0)); lib.look_at(k, (0, 0, 0)); k.visible_glossy = True
    r = lib.area_light("red", (0.75, -0.55, -0.35), (0, 0, 0), 0.25, 5, (1.0, 0.10, 0.05)); lib.look_at(r, (0, -0.05, 0)); r.visible_glossy = True
    return hm, g, r


def lake(sc):
    """New Zealand's South Island: a still lake under snowy mountains, no people, no lights (the red sky was measured near Christchurch)."""
    w = env.sky(sc); g, F = env.grid, env.fbm; import numpy as np
    wm, nt, p = newmat("lake"); N, L, n, m = nodes(nt); p.inputs["Base Color"].default_value = (0.004, 0.008, 0.012, 1); p.inputs["Roughness"].default_value = 0.035; p.inputs["IOR"].default_value = 1.33
    c = n("ShaderNodeMapping", Vector=n("ShaderNodeTexCoord").outputs["Object"], Scale=(1.0, 0.45, 1.0)).outputs[0]
    L.new(n("ShaderNodeBump", Strength=0.10, Distance=0.05, Height=n("ShaderNodeTexNoise", {"noise_dimensions": "4D"}, Vector=c, W=val(nt, "t", 0.0), Scale=1.1, Detail=5.0).outputs[0]).outputs[0], p.inputs["Normal"])
    env.key(wm, "t", [(0, 0.0), (1800, 14.0)]); env.linear(wm.node_tree); lib.plane("lake", 6000, 6000, (0, 2900, 0), (0, 0, 0), wm)
    mt, nt, p = newmat("alps"); N, L, n, m = nodes(nt); geo = n("ShaderNodeNewGeometry"); z = n("ShaderNodeSeparateXYZ", _0=geo.outputs["Position"]).outputs[2]; nz = n("ShaderNodeSeparateXYZ", _0=geo.outputs["Normal"]).outputs[2]
    rough = n("ShaderNodeTexNoise", Vector=geo.outputs["Position"], Scale=0.03, Detail=10.0, Roughness=0.65).outputs[0]
    snow = m("MULTIPLY", n("ShaderNodeMapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=m("ADD", z, m("MULTIPLY", m("SUBTRACT", rough, 0.5), 120.0)), _1=40.0, _2=120.0).outputs[0], n("ShaderNodeMapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=m("ADD", nz, m("MULTIPLY", m("SUBTRACT", rough, 0.5), 0.5)), _1=0.38, _2=0.60).outputs[0])
    L.new(n("ShaderNodeMix", {"data_type": "RGBA"}, _0=snow, _6=(0.035, 0.034, 0.036, 1), _7=(0.82, 0.84, 0.88, 1)).outputs[2], p.inputs["Base Color"]); p.inputs["Roughness"].default_value = 0.85
    L.new(n("ShaderNodeBump", Strength=0.7, Distance=5.0, Height=rough).outputs[0], p.inputs["Normal"])
    def ridged(X, Y, s, seed): return sum((1 - np.abs(np.clip(F(X, Y, s * 2 ** k, seed + k, 2), -1, 1))) ** 2 * 0.38 ** k for k in range(5)) / 1.6
    def alps(X, Y): e = np.clip((Y - 950) / 420, 0, 1); return ridged(X, Y, 0.0040, 23) ** 1.5 * 430 * e * (0.62 + 0.38 * np.clip(np.abs(X + 60) / 520, 0, 1)) - 14
    g("alps", -1500, 1500, 950, 2100, 620, 300, alps, mt)
    hl = lib.principled("hills", (0.012, 0.014, 0.012, 1), 0.95)
    g("hill_l", -760, -60, 420, 800, 240, 100, lambda X, Y: (46 * np.exp(-((X + 520) / 210) ** 2) * (1 + 0.22 * F(X, Y, 0.02, 5, 5))) * np.exp(-((Y - 620) / 110) ** 2) - 5, hl)
    g("hill_r", 60, 800, 520, 900, 240, 100, lambda X, Y: (38 * np.exp(-((X - 560) / 230) ** 2) * (1 + 0.22 * F(X, Y, 0.02, 9, 5))) * np.exp(-((Y - 700) / 110) ** 2) - 5, hl)
    import random; r = random.Random(28); protos = []            # Poly Haven boulders (CC0) along the near shore
    for nm in ("boulder_01", "namaqualand_boulder_02", "namaqualand_boulder_05", "rock_09"):
        import glob; fs = glob.glob(os.path.join(lib.A("models", nm), "**", "*.gl*f"), recursive=True) + glob.glob(os.path.join(lib.A("models", nm), "**", "*.glb"), recursive=True)
        if not fs: continue
        bpy.ops.object.select_all(action="DESELECT"); bpy.ops.import_scene.gltf(filepath=fs[0]); ms = [o for o in bpy.context.selected_objects if o.type == "MESH"]; o = max(ms, key=lambda q: len(q.data.vertices)); me = o.data
        for x in list(bpy.context.selected_objects): x.hide_render = True
        cs = [Vector(v) for v in o.bound_box]; lo, hi = (Vector([f_(c[k] for c in cs) for k in range(3)]) for f_ in (min, max)); protos.append((me, (lo + hi) / 2, max((hi - lo).x, (hi - lo).y), o.rotation_euler.copy()))
    for i in range(46):
        me, mid, size, rot = r.choice(protos); y = 0.9 + 10 * r.random() ** 1.5; x = r.choice((-1, 1)) * (0.62 + 0.17 * y + abs(r.gauss(0, 1.0))); s_ = r.uniform(0.25, 0.95) * (0.7 + 0.06 * y)
        o = bpy.data.objects.new("stone", me); sc.collection.objects.link(o); k = s_ / size; o.scale = (k, k, k * 0.8); o.rotation_euler = (0, 0, r.random() * 6.3); o.location = (x, y, 0.02 * s_)
    bpy.data.objects["burst_sun"].hide_render = True              # its glint in the lake read as a second fireball
    mo = lib.sun("moon", Vector((-0.75, -0.55, 0.42)).to_track_quat("Z", "Y").to_euler(), 1.25, (0.92, 0.58, 0.68), 0.5); mo.visible_glossy = False   # moonlight and red skyglow on the snow
    return w
