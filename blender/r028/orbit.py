"""Orbital set for reel 028. 1 unit = 637.1 km (Earth radius 10). Origin = Earth's centre; the burst is on +Z."""
import math, random, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.dirname(HERE))
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix
import lib, env
from env import nodes, val, key, newmat
R = 10.0; ALT = 400 / 637.1; BURST = Vector((0, 0, R + ALT))
LAT, LON = 16.73, -169.53                                  # Johnston Atoll sits under the burst


def _emis(name, col, strength=1.0, valname="glow", start=0.0):
    m_ = bpy.data.materials.new(name); nt = m_.node_tree; nt.nodes.clear(); N, L, n, m = nodes(nt)
    e = n("ShaderNodeEmission", Color=(*col, 1), Strength=m("MULTIPLY", val(nt, valname, start), strength))
    return m_, nt, N, L, n, m, e


def earth(sun_dir=(-0.9, 0.35, -0.42), sun=2.2, stars=0.5):
    sc = bpy.context.scene
    lib.world_stars(sc, lib.A("planets", "8k_stars_milky_way.jpg"), strength=stars, rot_z=0.7)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=256, ring_count=128, radius=R); e = bpy.context.object; e.name = "earth"; bpy.ops.object.shade_smooth()
    # turn the globe so Johnston Atoll is at +Z with north towards +Y
    la, lo = math.radians(LAT), math.radians(LON)
    up = Vector((math.cos(la) * math.cos(lo), math.cos(la) * math.sin(lo), math.sin(la)))
    no = Vector((-math.sin(la) * math.cos(lo), -math.sin(la) * math.sin(lo), math.cos(la))); ea = no.cross(up)
    e.rotation_euler = Matrix((ea, no, up)).to_euler()
    m_, nt, p = newmat("earth"); N, L, n, m = nodes(nt)
    tc = n("ShaderNodeTexCoord"); t = n("ShaderNodeTexImage", _0=tc.outputs["UV"]); t.image = bpy.data.images.load(lib.A("planets", "8k_earth_daymap.jpg"))
    s = n("ShaderNodeSeparateColor", _0=t.outputs[0]); sea = n("ShaderNodeMapRange", Value=m("SUBTRACT", s.outputs[2], s.outputs[0]), _1=0.02, _2=0.10).outputs[0]
    o3 = tc.outputs["Object"]
    w = n("ShaderNodeTexNoise", Vector=o3, Scale=0.35, Detail=4.0)
    c = n("ShaderNodeTexNoise", Vector=n("ShaderNodeVectorMath", {"operation": "ADD"}, _0=o3, _1=w.outputs[1]).outputs[0], Scale=0.75, Detail=14.0, Roughness=0.64).outputs[0]
    cl = n("ShaderNodeMapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=c, _1=0.50, _2=0.70).outputs[0]
    L.new(n("ShaderNodeMix", {"data_type": "RGBA"}, _0=cl, _6=t.outputs[0], _7=(0.75, 0.78, 0.82, 1)).outputs[2], p.inputs["Base Color"])
    L.new(m("ADD", 0.28, m("MULTIPLY", m("MAXIMUM", cl, m("SUBTRACT", 1.0, sea)), 0.6)), p.inputs["Roughness"])
    L.new(n("ShaderNodeBump", Strength=0.6, Distance=0.05, Height=cl).outputs[0], p.inputs["Normal"])
    e.data.materials.append(m_)
    # atmosphere: a thin shell that only shows at the limb
    bpy.ops.mesh.primitive_uv_sphere_add(segments=256, ring_count=128, radius=R * 1.014); a = bpy.context.object; a.name = "air"; bpy.ops.object.shade_smooth()
    m2 = bpy.data.materials.new("air"); nt = m2.node_tree; nt.nodes.clear(); N, L, n, m = nodes(nt)
    f = n("ShaderNodeLayerWeight", Blend=0.5).outputs["Facing"]; g = n("ShaderNodeNewGeometry")
    lit = n("ShaderNodeVectorMath", {"operation": "DOT_PRODUCT"}, _0=g.outputs["Normal"], _1=tuple(Vector(sun_dir).normalized())).outputs["Value"]
    k = m("MULTIPLY", m("POWER", f, 7.0), m("SUBTRACT", 1.0, m("POWER", f, 60.0)))
    st = m("MULTIPLY", k, m("ADD", val(nt, "airglow", 0.10), m("MULTIPLY", m("MAXIMUM", m("ADD", lit, 0.15), 0.0), 2.4)))
    mx = n("ShaderNodeAddShader"); L.new(n("ShaderNodeEmission", Color=(0.22, 0.52, 1.0, 1), Strength=st).outputs[0], mx.inputs[0]); L.new(n("ShaderNodeBsdfTransparent").outputs[0], mx.inputs[1])
    L.new(mx.outputs[0], n("ShaderNodeOutputMaterial").inputs[0]); a.data.materials.append(m2); a.visible_shadow = False; a.visible_diffuse = False
    sn = lib.sun("sun", Vector(sun_dir).to_track_quat("Z", "Y").to_euler(), sun, (1.0, 0.95, 0.88), 0.5)
    return e, sn


def burst(loc=BURST):
    """Nested glow: white core, green ball, and a magenta-red outer shell (Kwajalein's account). Radii keyed by scale."""
    out = {}
    for nm, col, st, pw in (("core", (1.0, 0.97, 0.9), 60.0, 1.6), ("green", (0.12, 1.0, 0.38), 2.2, 2.4), ("red", (1.0, 0.07, 0.20), 1.3, 3.2)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=1.0, location=loc); o = bpy.context.object; o.name = nm; bpy.ops.object.shade_smooth()
        m_, nt, N, L, n, m, e = _emis("b_" + nm, col)
        f = n("ShaderNodeLayerWeight", Blend=0.5).outputs["Facing"]
        nz = n("ShaderNodeTexNoise", {"noise_dimensions": "4D"}, Vector=n("ShaderNodeTexCoord").outputs["Object"], W=val(nt, "W", 0.0), Scale=2.2, Detail=6.0, Roughness=0.6).outputs[0]
        # core is bright in the middle; the shells are bright near the rim and torn up by noise
        prof = m("POWER", m("SUBTRACT", 1.0, f), 2.0) if nm == "core" else m("MULTIPLY", m("MULTIPLY", m("POWER", f, pw), m("SUBTRACT", 1.0, m("POWER", f, 14.0))), m("POWER", m("MULTIPLY", nz, 1.9), 3.0))
        g = nt.nodes["glow"].outputs[0]
        if nm != "core":                                      # melt away above the air: a sphere cut by the ground looks like glass
            h = m("SUBTRACT", n("ShaderNodeVectorMath", {"operation": "LENGTH"}, _0=n("ShaderNodeNewGeometry").outputs["Position"]).outputs["Value"], R)
            prof = m("MULTIPLY", prof, n("ShaderNodeMapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=h, _1=0.10, _2=0.62).outputs[0])
        L.new(m("MULTIPLY", m("MULTIPLY", g, st), prof), e.inputs["Strength"])
        ad = n("ShaderNodeAddShader"); L.new(e.outputs[0], ad.inputs[0]); L.new(n("ShaderNodeBsdfTransparent").outputs[0], ad.inputs[1])
        L.new(ad.outputs[0], n("ShaderNodeOutputMaterial").inputs[0]); o.data.materials.append(m_); o.visible_shadow = False; o.visible_diffuse = False; o.visible_glossy = False   # its mirror image in the sea read as a second bomb
        out[nm] = (o, m_)
    l = bpy.data.lights.new("burst_pt", "POINT"); l.energy = 0; l.shadow_soft_size = 0.05; l.color = (0.92, 0.96, 1.0)
    lo = bpy.data.objects.new("burst_pt", l); bpy.context.scene.collection.objects.link(lo); lo.location = loc; lo.visible_glossy = False; out["light"] = l
    return out


def field_arc(Lsh, lon, n=60):
    """Dipole field line r = L cos^2(lat), clipped at the surface; magnetic axis = the scene's +Y (north)."""
    lam = math.acos(math.sqrt(min(1, 1.004 * R / (Lsh * R)))); P = []
    for t in np.linspace(-lam, lam, n):
        r = Lsh * R * math.cos(t) ** 2; e_ = Vector((math.sin(lon), 0, math.cos(lon)))
        P.append(e_ * r * math.cos(t) + Vector((0, 1, 0)) * r * math.sin(t))
    return P


def field_lines(nl=900, seed=3, spread=0.13, Ls=(1.063, 1.16)):
    """Glowing debris streaming along the magnetic field from the burst to both ends (the aurora seen from space)."""
    r = random.Random(seed); cu = bpy.data.curves.new("field", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = 0.0022; cu.bevel_resolution = 1; cu.use_fill_caps = False
    for _ in range(nl):
        P = field_arc(r.uniform(*Ls), r.gauss(0, spread)); sp = cu.splines.new("POLY"); sp.points.add(len(P) - 1); w = r.uniform(0.3, 1.5)
        for q, p in zip(sp.points, P): q.co = (*p, 1); q.radius = w
    m_, nt, N, L, n, m, e = _emis("field", (1, 1, 1))
    y = m("ABSOLUTE", n("ShaderNodeSeparateXYZ", _0=n("ShaderNodeNewGeometry").outputs["Position"]).outputs[1])
    ramp = n("ShaderNodeValToRGB", Fac=m("DIVIDE", y, 4.2)); c = ramp.color_ramp; c.elements[0].color = (0.75, 0.9, 1.0, 1); c.elements[1].color = (1.0, 0.05, 0.12, 1); k = c.elements.new(0.45); k.color = (0.15, 1.0, 0.45, 1)
    L.new(ramp.outputs[0], e.inputs["Color"])
    head = val(nt, "head", 0.0)                               # how far along the lines the debris has run
    L.new(m("MULTIPLY", m("MULTIPLY", nt.nodes["glow"].outputs[0], 0.55), m("SUBTRACT", 1.0, m("SMOOTH_MAX", 0.0, m("MINIMUM", 1.0, m("MULTIPLY", m("SUBTRACT", y, head), 3.0)), 0.05))), e.inputs["Strength"])
    ad = n("ShaderNodeAddShader"); L.new(e.outputs[0], ad.inputs[0]); L.new(n("ShaderNodeBsdfTransparent").outputs[0], ad.inputs[1]); L.new(ad.outputs[0], n("ShaderNodeOutputMaterial").inputs[0])
    o = bpy.data.objects.new("field", cu); bpy.context.scene.collection.objects.link(o); cu.materials.append(m_); o.visible_shadow = False; o.visible_diffuse = False
    return o, m_


def belt():
    """Artificial radiation belt: one emissive volume shaped by the dipole L-shell, axis +Y, spreading round in longitude."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=R * 2.0); o = bpy.context.object; o.name = "belt"; o.scale = (1, 0.62, 1)
    m_ = bpy.data.materials.new("belt"); nt = m_.node_tree; nt.nodes.clear(); N, L, n, m = nodes(nt)
    s = n("ShaderNodeSeparateXYZ", _0=n("ShaderNodeNewGeometry").outputs["Position"]); x, y, z = s.outputs
    r2 = m("ADD", m("ADD", m("MULTIPLY", x, x), m("MULTIPLY", y, y)), m("MULTIPLY", z, z)); r = m("SQRT", r2)
    cos2 = m("DIVIDE", m("ADD", m("MULTIPLY", x, x), m("MULTIPLY", z, z)), r2)
    Ls = m("DIVIDE", m("DIVIDE", r, R), m("MAXIMUM", cos2, 0.02))
    prof = m("EXPONENT", m("MULTIPLY", m("POWER", m("DIVIDE", m("SUBTRACT", Ls, 1.42), 0.20), 2.0), -1.0))
    lon = m("ABSOLUTE", m("ARCTAN2", x, z)); vis = n("ShaderNodeMapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=m("SUBTRACT", val(nt, "spread", 3.6), lon), _1=0.0, _2=0.5).outputs[0]
    hr = m("SQRT", m("ADD", m("MULTIPLY", x, x), m("MULTIPLY", z, z)))      # sine and cosine of longitude, not the angle: the angle left a seam where it wraps
    nz = n("ShaderNodeTexNoise", {"noise_dimensions": "4D"}, Vector=n("ShaderNodeCombineXYZ", _0=m("MULTIPLY", Ls, 11.0), _1=m("MULTIPLY", m("DIVIDE", x, hr), 1.2), _2=m("MULTIPLY", m("DIVIDE", z, hr), 1.2)).outputs[0], W=val(nt, "W", 0.0), Scale=1.8, Detail=5.0).outputs[0]
    d = m("MULTIPLY", m("MULTIPLY", prof, vis), m("MULTIPLY", m("POWER", m("MULTIPLY", nz, 1.75), 7.0), m("GREATER_THAN", r, R * 1.015)))
    ramp = n("ShaderNodeValToRGB", Fac=m("MULTIPLY", m("SUBTRACT", Ls, 1.1), 1.5)); c = ramp.color_ramp; c.elements[0].color = (1.0, 0.32, 0.05, 1); c.elements[1].color = (0.45, 0.05, 0.9, 1); k = c.elements.new(0.5); k.color = (1.0, 0.07, 0.22, 1)
    em = n("ShaderNodeEmission", Color=ramp.outputs[0], Strength=m("MULTIPLY", d, m("MULTIPLY", val(nt, "glow", 0.0), 0.075)))
    L.new(em.outputs[0], n("ShaderNodeOutputMaterial").inputs["Volume"]); o.data.materials.append(m_); o.visible_shadow = False; o.visible_diffuse = False
    return o, m_


def studio(at, scale, key=(-0.6, -0.7, 0.5), k=1.0, rim=(0.8, 0.5, 0.25)):
    """Sunlit key, cool rim and blue earthshine for a close-up object (the scene sun is behind the Earth). Energy scales with size^2."""
    at = Vector(at); e = 260.0 * scale * scale * k
    near = bpy.data.collections.new("near")                 # light only the close-up object: these lamps showed up mirrored in the sea
    for x in list(bpy.context.scene.objects):
        if x.type == "MESH" and x.name not in ("earth", "air"): near.objects.link(x)
    for nm, d, en, c, sz in (("key", key, 1.0, (1.0, 0.94, 0.86), 0.8), ("rim", rim, 0.9, (0.62, 0.78, 1.0), 1.2), ("shine", (0.1, -0.2, -1.0), 0.35, (0.25, 0.5, 1.0), 4.0)):
        o = lib.area_light(nm, at + Vector(d).normalized() * 4 * scale, (0, 0, 0), sz * scale, e * en, c); lib.look_at(o, at); o.visible_glossy = True; o.light_linking.receiver_collection = near


def warhead(size=1.0):
    """A plain blunt re-entry cone (generic, no markings or internals)."""
    prof = [(0.0, 1.0), (0.0157, 0.9992), (0.0312, 0.9967), (0.0464, 0.9927), (0.061, 0.987), (0.075, 0.9799), (0.0882, 0.9714), (0.1004, 0.9615), (0.1115, 0.9504), (0.1214, 0.9382), (0.1299, 0.925), (0.137, 0.911), (0.1427, 0.8964), (0.1467, 0.8812)] + [(0.52, -0.35), (0.555, -0.44), (0.585, -0.50), (0.60, -0.55), (0.592, -0.60), (0.565, -0.63), (0.52, -0.64), (0.0, -0.64)]; V, F, S = [], [], 256
    for r, z in prof:
        for k in range(S): a = 2 * math.pi * k / S; V.append((r * math.cos(a) * size, r * math.sin(a) * size, z * size))
    for i in range(len(prof) - 1):
        for k in range(S): F.append((i * S + k, i * S + (k + 1) % S, (i + 1) * S + (k + 1) % S, (i + 1) * S + k))
    m_, nt, p = newmat("cone"); N, L, n, m = nodes(nt); c = n("ShaderNodeTexCoord").outputs["Object"]
    g = n("ShaderNodeTexNoise", Vector=n("ShaderNodeMapping", Vector=c, Scale=(6 / size, 6 / size, 0.8 / size)).outputs[0], Scale=2.0, Detail=8.0).outputs[0]
    zc = n("ShaderNodeSeparateXYZ", _0=c).outputs[2]; seam = m("LESS_THAN", m("ABSOLUTE", m("SUBTRACT", m("FRACT", m("DIVIDE", zc, 0.42 * size)), 0.5)), 0.012)
    L.new(n("ShaderNodeMix", {"data_type": "RGBA"}, _0=m("MAXIMUM", seam, m("MULTIPLY", g, 0.8)), _6=(0.55, 0.54, 0.50, 1), _7=(0.12, 0.115, 0.11, 1)).outputs[2], p.inputs["Base Color"])
    p.inputs["Metallic"].default_value = 0.35; L.new(m("ADD", 0.28, m("MULTIPLY", g, 0.35)), p.inputs["Roughness"]); L.new(n("ShaderNodeBump", Strength=0.4, Distance=0.01 * size, Height=m("SUBTRACT", g, seam)).outputs[0], p.inputs["Normal"])
    me = bpy.data.meshes.new("cone"); me.from_pydata(V, [], F); me.shade_smooth(); me.materials.append(m_)
    o = bpy.data.objects.new("cone", me); bpy.context.scene.collection.objects.link(o); return o


def telstar(size=1.0):
    """1960s faceted sphere satellite: solar cells on 60-odd facets, a double equatorial antenna belt, helical antenna on top."""
    root = bpy.data.objects.new("telstar", None); col = bpy.context.scene.collection; col.objects.link(root)
    white = lib.principled("t_white", (0.78, 0.77, 0.73, 1), 0.38); gold = lib.principled("t_gold", (0.95, 0.62, 0.25, 1), 0.25, 1.0); dark = lib.principled("t_dark", (0.01, 0.01, 0.012, 1), 0.3)
    cell, nt, p = newmat("t_cell"); N, L, n, m = nodes(nt); uv = n("ShaderNodeSeparateXYZ", _0=n("ShaderNodeTexCoord").outputs["UV"])
    fx, fy = (m("ABSOLUTE", m("SUBTRACT", m("FRACT", m("MULTIPLY", uv.outputs[i], k)), 0.5)) for i, k in ((0, 5.0), (1, 9.0)))
    gap = m("GREATER_THAN", m("MAXIMUM", fx, fy), 0.455); rn = n("ShaderNodeTexWhiteNoise", _0=n("ShaderNodeCombineXYZ", _0=m("FLOOR", m("MULTIPLY", uv.outputs[0], 5.0)), _1=m("FLOOR", m("MULTIPLY", uv.outputs[1], 9.0)), _2=n("ShaderNodeObjectInfo").outputs["Random"]).outputs[0]).outputs[0]
    burn = m("LESS_THAN", rn, val(nt, "dead", 0.0))           # cells that radiation has browned
    blue = n("ShaderNodeMix", {"data_type": "RGBA"}, _0=rn, _6=(0.012, 0.030, 0.13, 1), _7=(0.03, 0.075, 0.26, 1)).outputs[2]
    brown = n("ShaderNodeMix", {"data_type": "RGBA"}, _0=burn, _6=blue, _7=(0.045, 0.022, 0.010, 1)).outputs[2]
    L.new(n("ShaderNodeMix", {"data_type": "RGBA"}, _0=gap, _6=brown, _7=(0.55, 0.54, 0.50, 1)).outputs[2], p.inputs["Base Color"])
    L.new(m("ADD", 0.12, m("MULTIPLY", burn, 0.45)), p.inputs["Roughness"]); p.inputs["Coat Weight"].default_value = 0.7; p.inputs["Coat Roughness"].default_value = 0.04
    def add(me, mat, loc=(0, 0, 0), smooth=False):
        me.materials.append(mat); [setattr(q, "use_smooth", smooth) for q in me.polygons]; o = bpy.data.objects.new(me.name, me); col.objects.link(o); o.parent = root; o.location = loc; return o
    rows = [(-72, 5), (-48, 9), (-25, 12), (25, 12), (48, 9), (72, 5)]
    for la, nf in rows:
        for k in range(nf):
            a = 2 * math.pi * (k + (0.5 if abs(la) == 48 else 0)) / nf; l = math.radians(la); nrm = Vector((math.cos(l) * math.cos(a), math.cos(l) * math.sin(a), math.sin(l)))
            hw = math.cos(l) * math.tan(math.pi / nf) * size * 0.97; hh = 0.196 * size; east = Vector((-math.sin(a), math.cos(a), 0)); north = nrm.cross(east)
            tw, bw = (0.72, 1.0) if la > 0 else (1.0, 0.72); c = nrm * size * 0.985
            for gr, mt, off in ((1.06, white, 0.0), (0.90, cell, 0.006)):
                V = [c + nrm * off * size + east * sx * hw * w * gr + north * sy * hh * gr for sx, sy, w in ((-1, -1, bw), (1, -1, bw), (1, 1, tw), (-1, 1, tw))]
                me = bpy.data.meshes.new("facet"); nx, ny = (10, 18) if mt is cell else (1, 1)     # finely divided: a lone tapered quad bends the grid along its diagonal
                me.from_pydata([tuple((V[0] * (1 - i / nx) + V[1] * (i / nx)) * (1 - j / ny) + (V[3] * (1 - i / nx) + V[2] * (i / nx)) * (j / ny)) for j in range(ny + 1) for i in range(nx + 1)], [], [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]); u = me.uv_layers.new()
                for lp in me.loops: j, i = divmod(lp.vertex_index, nx + 1); u.data[lp.index].uv = (i / nx, j / ny)
                o = add(me, mt)
                if mt is white: s = o.modifiers.new("s", "SOLIDIFY"); s.thickness = 0.03 * size; s.offset = -1; b = o.modifiers.new("b", "BEVEL"); b.width = 0.006 * size; b.segments = 2
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=0.968 * size); b = bpy.context.object; b.data.materials.append(white); b.parent = root; bpy.ops.object.shade_smooth()
    for z, h, nb in ((0.065, 0.05, 48), (-0.06, 0.035, 72)):  # the two rings of antenna ports
        bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=0.985 * size, depth=(h * 2 + 0.03) * size, location=(0, 0, z * size)); c = bpy.context.object; c.data.materials.append(white); c.parent = root
        for k in range(nb):
            a = 2 * math.pi * k / nb; bpy.ops.mesh.primitive_cube_add(size=1, location=(math.cos(a) * size * 0.985, math.sin(a) * size * 0.985, z * size), rotation=(0, 0, a)); q = bpy.context.object
            q.scale = (0.02 * size, 2 * math.pi / nb * 0.62 * size, h * 1.5 * size); q.data.materials.append(gold if nb == 48 else dark); q.parent = root
    cu = bpy.data.curves.new("helix", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = 0.008 * size; sp = cu.splines.new("POLY"); K = 160; sp.points.add(K)
    for i in range(K + 1): t = i / K; sp.points[i].co = (0.06 * size * math.cos(t * 38), 0.06 * size * math.sin(t * 38), size * (0.98 + 0.42 * t), 1)
    cu.materials.append(gold); h = bpy.data.objects.new("helix", cu); col.objects.link(h); h.parent = root
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.022 * size, depth=0.5 * size, location=(0, 0, 1.2 * size)); c = bpy.context.object; c.data.materials.append(white); c.parent = root
    return root, cell


def swarm(count=16183, seed=2, size=0.028, visible=1.0):
    """Every active satellite in low orbit today, one mote each, circling on realistic inclinations (geometry nodes, Scene Time)."""
    r = np.random.default_rng(seed); incs = r.choice(np.radians([53, 53, 43, 70, 97.6, 97.6, 87.4]), count) + r.normal(0, 0.008, count)
    raan, ph = r.uniform(0, 2 * np.pi, (2, count)); alt = R * (1 + r.choice([340, 480, 550, 550, 570, 800, 1200], count) / 6371.0 + r.normal(0, 0.002, count))
    me = bpy.data.meshes.new("swarm"); me.from_pydata([(0, 0, 0)] * count, [], [])
    # orbit plane basis with the pole on +Y
    u = np.stack([np.cos(raan), np.zeros(count), np.sin(raan)], 1); w = np.stack([-np.sin(raan) * np.cos(incs), np.sin(incs), np.cos(raan) * np.cos(incs)], 1)
    for nm, a in (("u", u * alt[:, None]), ("w", w * alt[:, None])): at = me.attributes.new(nm, "FLOAT_VECTOR", "POINT"); at.data.foreach_set("vector", a.astype("f").ravel())
    at = me.attributes.new("ph", "FLOAT", "POINT"); at.data.foreach_set("value", ph.astype("f")); o = bpy.data.objects.new("swarm", me); bpy.context.scene.collection.objects.link(o)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=size, location=(0, 0, -500)); pr = bpy.context.object; m_, nt, N, L, n, m, e = _emis("mote", (0.75, 0.88, 1.0), 5.0, start=visible)
    L.new(e.outputs[0], n("ShaderNodeOutputMaterial").inputs[0]); pr.data.materials.append(m_)
    g = bpy.data.node_groups.new("swarm", "GeometryNodeTree"); g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N, L, n, m = nodes(g); gi, go = N.new("NodeGroupInput"), N.new("NodeGroupOutput")
    def attr(nm, ty): x = N.new("GeometryNodeInputNamedAttribute"); x.data_type = ty; x.inputs[0].default_value = nm; return x.outputs[0]
    th = m("ADD", attr("ph", "FLOAT"), m("MULTIPLY", n("GeometryNodeInputSceneTime").outputs[0], 0.10))
    def sc_(v, s): q = N.new("ShaderNodeVectorMath"); q.operation = "SCALE"; L.new(v, q.inputs[0]); L.new(s, q.inputs["Scale"]); return q.outputs[0]
    pos = n("ShaderNodeVectorMath", {"operation": "ADD"}, _0=sc_(attr("u", "FLOAT_VECTOR"), m("COSINE", th)), _1=sc_(attr("w", "FLOAT_VECTOR"), m("SINE", th))).outputs[0]
    sp = N.new("GeometryNodeSetPosition"); L.new(gi.outputs[0], sp.inputs["Geometry"]); L.new(pos, sp.inputs["Position"])
    io = N.new("GeometryNodeInstanceOnPoints"); L.new(sp.outputs[0], io.inputs["Points"]); oi = N.new("GeometryNodeObjectInfo"); oi.inputs["Object"].default_value = pr; L.new(oi.outputs["Geometry"], io.inputs["Instance"]); L.new(io.outputs[0], go.inputs[0])
    md = o.modifiers.new("swarm", "NODES"); md.node_group = g
    return o, m_
