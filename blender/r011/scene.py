"""011 "Don't drop Saturn in your bath": scene builders (Blender 5.3, Cycles).

Physical choices, so the pictures tell the truth:
- Saturn's mean density is 0.687 of water's, so a floating Saturn has 68.7% of its volume under water.
  For a sphere that puts the centre 0.255 R below the waterline (cap above = 0.745 R).
- Saturn is flattened (polar radius 0.902 of equatorial) and tilted 26.7 deg; ring radii from
  the D ring (1.11 R) to the F ring (2.33 R), so in the bath part of the ring pokes out of the water.
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import lib
from lib import A

SUBMERGED_CENTRE = -0.255   # centre below waterline, in equatorial radii
TILT = math.radians(26.7)
RING_IN, RING_OUT = 1.11, 2.33


# ---------------------------------------------------------------- Saturn
def saturn(radius=1.0, loc=(0, 0, 0), name="saturn", ring_alpha=1.3, spin_deg=0.0):
    rig = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(rig)
    rig.location = loc
    rig.rotation_euler = (0, TILT, math.radians(-25))
    # planet
    bpy.ops.mesh.primitive_uv_sphere_add(segments=192, ring_count=96, radius=radius)
    p = bpy.context.object
    p.name = name + "_body"
    bpy.ops.object.shade_smooth()
    p.scale = (1, 1, 0.902)
    p.rotation_euler = (0, 0, math.radians(spin_deg))
    p.parent = rig
    m = bpy.data.materials.new("saturn_body")
    nt = m.node_tree
    pr = nt.nodes.get("Principled BSDF")
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(A("planets", "8k_saturn.jpg"))
    t.interpolation = "Cubic"
    # gentle contrast lift: the raw map is washed out next to Cassini colour images
    hsv = nt.nodes.new("ShaderNodeHueSaturation")
    hsv.inputs["Saturation"].default_value = 1.08
    hsv.inputs["Value"].default_value = 0.92
    bc = nt.nodes.new("ShaderNodeBrightContrast")
    bc.inputs["Contrast"].default_value = 0.32
    nt.links.new(t.outputs["Color"], hsv.inputs["Color"])
    nt.links.new(hsv.outputs["Color"], bc.inputs["Color"])
    nt.links.new(bc.outputs["Color"], pr.inputs["Base Color"])
    pr.inputs["Roughness"].default_value = 0.85
    # thin hazy limb: sheen-like rim from the upper atmosphere
    pr.inputs["Sheen Weight"].default_value = 0.6
    pr.inputs["Sheen Tint"].default_value = (1.0, 0.93, 0.82, 1)
    pr.inputs["Sheen Roughness"].default_value = 0.35
    p.data.materials.append(m)
    # rings: annulus, colour + alpha read from the radial strip
    bm = bmesh.new()
    seg = 512
    inner, outer = [], []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        inner.append(bm.verts.new((RING_IN * radius * math.cos(a), RING_IN * radius * math.sin(a), 0)))
        outer.append(bm.verts.new((RING_OUT * radius * math.cos(a), RING_OUT * radius * math.sin(a), 0)))
    for i in range(seg):
        j = (i + 1) % seg
        bm.faces.new((inner[i], outer[i], outer[j], inner[j]))
    r = lib.obj_from_bm(name + "_rings", bm, smooth=False)
    r.parent = rig
    rm = bpy.data.materials.new("saturn_rings")
    nt = rm.node_tree
    out = nt.nodes.get("Material Output")
    pr = nt.nodes.get("Principled BSDF")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeVectorMath")
    sep.operation = "LENGTH"
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = RING_IN * radius
    mr.inputs["From Max"].default_value = RING_OUT * radius
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    comb.inputs["Y"].default_value = 0.5
    nt.links.new(sep.outputs["Value"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], comb.inputs["X"])
    it = nt.nodes.new("ShaderNodeTexImage")
    it.image = bpy.data.images.load(A("planets", "8k_saturn_ring_alpha.png"))
    it.extension = "EXTEND"
    nt.links.new(comb.outputs["Vector"], it.inputs["Vector"])
    lum = nt.nodes.new("ShaderNodeRGBToBW")
    nt.links.new(it.outputs["Color"], lum.inputs["Color"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")  # strip luminance -> sunlit ring colour (Cassini-like creams)
    cr = ramp.color_ramp
    cr.elements[0].position, cr.elements[0].color = 0.12, (0.42, 0.36, 0.3, 1)
    cr.elements[1].position, cr.elements[1].color = 0.55, (0.98, 0.9, 0.76, 1)
    nt.links.new(lum.outputs["Val"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], pr.inputs["Base Color"])
    pr.inputs["Roughness"].default_value = 0.9
    am = nt.nodes.new("ShaderNodeMath")
    am.operation = "MULTIPLY"
    am.inputs[1].default_value = ring_alpha
    am.use_clamp = True
    nt.links.new(it.outputs["Alpha"], am.inputs[0])
    nt.links.new(am.outputs["Value"], pr.inputs["Alpha"])
    r.data.materials.append(rm)
    return rig


def orient_for_view(rig, cam_loc, lat_deg=18.0, sun_dir=None):
    """Spin the tilted rig about the vertical so the camera sees the rings opened by lat_deg
    (the sub-observer latitude; real Saturn ranges 0-27 deg). With sun_dir (direction the light travels),
    pick the solution where the sun lights the same face of the rings that the camera sees."""
    from mathutils import Euler
    target = (Vector(cam_loc) - rig.location).normalized()
    cands = []
    for i in range(1440):
        z = math.radians(i * 0.25)
        n = Euler((0, TILT, z), "XYZ").to_matrix() @ Vector((0, 0, 1))
        err = abs(math.degrees(math.asin(max(-1, min(1, n.dot(target))))) - lat_deg)
        lit = -n.dot(Vector(sun_dir).normalized()) if sun_dir else 0.0
        cands.append((err, -lit, z))
    good = [c for c in cands if c[0] < 0.6] or sorted(cands)[:1]
    z = sorted(good, key=lambda c: c[1])[0][2]
    rig["yaw"] = z
    rig.rotation_euler = (0, TILT, z)
    return z


def wet(rig, coat=0.14):
    """A thin film of bath water on Saturn: clear coat that catches the window."""
    body = [c for c in rig.children if c.name.endswith("_body")][0]
    pr = body.data.materials[0].node_tree.nodes.get("Principled BSDF")
    pr.inputs["Coat Weight"].default_value = coat
    pr.inputs["Coat Roughness"].default_value = 0.22
    pr.inputs["Coat IOR"].default_value = 1.33


def float_pose(rig, radius, water_z, f, phase=0.0):
    """Bobbing pose for a Saturn floating at 68.7% submersion."""
    t = f / lib.FPS
    z = water_z + radius * (SUBMERGED_CENTRE + 0.035 * math.sin(2.1 * t + phase) + 0.012 * math.sin(5.3 * t))
    rig.location.z = z
    yaw = rig.get('yaw', math.radians(-25))
    rig.rotation_euler = (0.03 * math.sin(1.7 * t + phase), TILT + 0.02 * math.sin(1.3 * t), yaw + 0.04 * t)


# ---------------------------------------------------------------- bathroom
TUB_A, TUB_B, TUB_N = 0.86, 0.40, 2.7      # half length, half width, superellipse exponent
TUB_H, TUB_WALL, WATER_Z = 0.62, 0.045, 0.50


def _superellipse(a, b, n, k):
    pts = []
    for i in range(k):
        th = 2 * math.pi * i / k
        c, s = math.cos(th), math.sin(th)
        pts.append((a * math.copysign(abs(c) ** (2 / n), c), b * math.copysign(abs(s) ** (2 / n), s)))
    return pts


def _flare(z):  # tub walls lean out towards the rim
    return 0.88 + 0.12 * (z / TUB_H) ** 0.8


def tub(mat):
    k = 160
    bm = bmesh.new()
    rings = []
    # outer wall from the foot to the rim, inner wall from the rim down to the inner floor
    prof = [(0.04, 1.0, 0.92), (0.07, 1.0, 0.97), (0.12, 1.0, 1.0)] + [(z, 1.0, 1.0) for z in (0.25, 0.4, 0.52, TUB_H - 0.02)]
    for z, _, foot in prof:
        s = _flare(z) * foot
        rings.append([bm.verts.new((x * s, y * s, z)) for x, y in _superellipse(TUB_A, TUB_B, TUB_N, k)])
    rim = []
    for dz, inset in ((0.0, 0.0), (0.012, 0.012), (0.0, TUB_WALL)):
        s = _flare(TUB_H)
        a, b = TUB_A * s - inset, TUB_B * s - inset
        rim.append([bm.verts.new((x, y, TUB_H + dz)) for x, y in _superellipse(a, b, TUB_N, k)])
    rings += rim
    for z in (TUB_H - 0.03, 0.45, 0.25, 0.14, 0.11):
        s = _flare(z)
        a, b = TUB_A * s - TUB_WALL, TUB_B * s - TUB_WALL
        if z < 0.2:  # rounded inner floor
            a, b = a * (0.7 + 1.5 * (z - 0.11)), b * (0.7 + 1.5 * (z - 0.11))
        rings.append([bm.verts.new((x, y, z)) for x, y in _superellipse(a, b, TUB_N, k)])
    for r0, r1 in zip(rings, rings[1:]):
        for i in range(k):
            j = (i + 1) % k
            bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = lib.obj_from_bm("tub", bm, mat)
    sub = ob.modifiers.new("smooth", "SUBSURF")
    sub.levels = sub.render_levels = 2
    return ob


def _inner_ab(z):
    """Half-length/width of the tub's inner surface at height z (same profile as tub())."""
    s = _flare(z)
    a, b = TUB_A * s - TUB_WALL, TUB_B * s - TUB_WALL
    if z < 0.2:
        f = 0.7 + 1.5 * (z - 0.11)
        if z >= 0.14:  # tub() rings are at 0.25 and 0.14: interpolate between them linearly
            s25 = _flare(0.25); a25, b25 = TUB_A * s25 - TUB_WALL, TUB_B * s25 - TUB_WALL
            s14 = _flare(0.14); a14, b14 = (TUB_A * s14 - TUB_WALL) * 0.745, (TUB_B * s14 - TUB_WALL) * 0.745
            t = (z - 0.14) / 0.11
            return a14 + (a25 - a14) * t, b14 + (b25 - b14) * t
        a, b = a * f, b * f
    return a, b


def water_body(mat, z=WATER_Z, ripple=True):
    """Water volume that follows the tub's inner surface, so no part of it pokes through the
    rounded floor (seen from above in the S09 crane, the old cone leaked)."""
    k = 160
    bm = bmesh.new()
    s = _flare(z)
    a, b = TUB_A * s - TUB_WALL + 0.004, TUB_B * s - TUB_WALL + 0.004  # top tucked just into the wall
    rings = [[bm.verts.new((x, y, z)) for x, y in _superellipse(a, b, TUB_N, k)]]
    for zz in (0.45, 0.35, 0.25, 0.2, 0.16, 0.14, 0.125, 0.115):
        ia, ib = _inner_ab(zz)
        ia, ib = ia - 0.004, ib - 0.004
        rings.append([bm.verts.new((x, y, zz)) for x, y in _superellipse(ia, ib, TUB_N, k)])
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    for r0, r1 in zip(rings, rings[1:]):
        for i in range(k):
            j = (i + 1) % k
            bm.faces.new((r0[j], r0[i], r1[i], r1[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = lib.obj_from_bm("water", bm, mat, smooth=False)
    return ob


def water_material(ripple_center=(0, 0), start_frame=1, strength=1.0):
    """Clear bath water: refraction, light teal absorption, ripples rings from where Saturn landed
    (bump only, driven by the frame number), plus a fine idle wobble."""
    m = bpy.data.materials.new("water")
    nt = m.node_tree
    pr = nt.nodes.get("Principled BSDF")
    out = nt.nodes.get("Material Output")
    pr.inputs["Base Color"].default_value = (1, 1, 1, 1)
    pr.inputs["Transmission Weight"].default_value = 1.0
    pr.inputs["Roughness"].default_value = 0.01
    pr.inputs["IOR"].default_value = 1.333
    vol = nt.nodes.new("ShaderNodeVolumeAbsorption")
    vol.inputs["Color"].default_value = (0.62, 0.88, 0.84, 1)
    vol.inputs["Density"].default_value = 1.7
    nt.links.new(vol.outputs["Volume"], out.inputs["Volume"])
    # time from the frame number (simple-expression driver, no Python needed at render)
    tval = nt.nodes.new("ShaderNodeValue")
    tval.label = "time"
    dr = tval.outputs[0].driver_add("default_value").driver
    dr.type = "SCRIPTED"
    dr.expression = f"max(0, (frame - {start_frame}) / {lib.FPS})"
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sub = nt.nodes.new("ShaderNodeVectorMath")
    sub.operation = "SUBTRACT"
    sub.inputs[1].default_value = (ripple_center[0], ripple_center[1], WATER_Z)
    nt.links.new(tc.outputs["Object"], sub.inputs[0])
    ln = nt.nodes.new("ShaderNodeVectorMath")
    ln.operation = "LENGTH"
    nt.links.new(sub.outputs["Vector"], ln.inputs[0])

    def math(op, a, b=None):
        n = nt.nodes.new("ShaderNodeMath")
        n.operation = op
        for idx, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[idx].default_value = v
            else:
                nt.links.new(v, n.inputs[idx])
        return n.outputs[0]

    r = ln.outputs["Value"]
    t = tval.outputs[0]
    # rings travel outward at ~0.35 m/s, wavelength ~4 cm, fading with distance and time
    phase = math("SUBTRACT", math("MULTIPLY", r, 150.0), math("MULTIPLY", t, 52.0))
    wave = math("SINE", phase)
    env = math("MULTIPLY", math("EXPONENT", math("MULTIPLY", r, -4.0)), math("EXPONENT", math("MULTIPLY", t, -0.45)))
    front = math("GREATER_THAN", math("MULTIPLY", t, 0.35), r)  # nothing ahead of the first ring
    rip = math("MULTIPLY", math("MULTIPLY", wave, env), front)  # ring waves
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 60.0
    noise.inputs["Detail"].default_value = 2.0
    noise.noise_dimensions = "4D"
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(math("MULTIPLY", t, 0.25), noise.inputs["W"])
    idle = math("MULTIPLY", noise.outputs["Fac"], 0.04)
    h = math("ADD", math("MULTIPLY", rip, strength), idle)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.22
    bump.inputs["Distance"].default_value = 0.002
    nt.links.new(h, bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], pr.inputs["Normal"])
    return m


def brass():
    return lib.principled("brass", (0.95, 0.72, 0.42, 1), rough=0.22, metal=1.0)


def ceramic():
    m = lib.principled("ceramic", (0.93, 0.92, 0.9, 1), rough=0.12)
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Coat Weight"].default_value = 0.8
    p.inputs["Coat Roughness"].default_value = 0.03
    p.inputs["Subsurface Weight"].default_value = 0.05
    p.inputs["Subsurface Radius"].default_value = (0.02, 0.02, 0.02)
    return m


def tap(mat):
    """Floor-standing brass bath filler at the head of the tub."""
    cu = bpy.data.curves.new("tap", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 0.016
    cu.bevel_resolution = 6
    sp = cu.splines.new("BEZIER")
    pts = [(-TUB_A - 0.14, 0, 0.0), (-TUB_A - 0.14, 0, 0.88), (-TUB_A - 0.02, 0, 1.0), (-TUB_A + 0.12, 0, 0.84)]
    sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    ob = bpy.data.objects.new("tap", cu)
    bpy.context.scene.collection.objects.link(ob)
    cu.materials.append(mat)
    for z, rr, hh in ((0.0, 0.05, 0.02), (0.72, 0.026, 0.06)):
        bpy.ops.mesh.primitive_cylinder_add(radius=rr, depth=hh, location=(-TUB_A - 0.14, 0, z + hh / 2), vertices=48)
        c = bpy.context.object
        bpy.ops.object.shade_smooth()
        c.data.materials.append(mat)
    return ob


def duck(loc, rot_z=0.0, scale=1.0):
    bpy.ops.import_scene.gltf(filepath=A("models", "rubber_duck_toy", "rubber_duck_toy.gltf"))
    objs = bpy.context.selected_objects
    root = bpy.data.objects.new("duck", None)
    bpy.context.scene.collection.objects.link(root)
    for o in objs:
        if o.parent is None:
            o.parent = root
    root.location, root.rotation_euler, root.scale = loc, (0, 0, rot_z), (scale,) * 3
    return root


def _dir_rot(d):
    return Vector(d).normalized().to_track_quat("-Z", "Y").to_euler()


WIN_Y0, WIN_Y1, WIN_Z0, WIN_Z1, WALL_X = -0.75, 0.55, 0.85, 2.55, -1.7


def bathroom(sc, preview=False, haze=True):
    """Golden-hour bathroom: travertine walls, herringbone oak, low sun through a tall window on the left."""
    lib.world_hdri(sc, A("hdri", "modern_bathroom.hdr"), strength=0.12, rot_z=math.radians(70))
    trav = lib.pbr("green_tile", "rounded_square_tiled_wall", scale=1.0, bump=0.8, rough_mul=0.35, tint=(0.32, 0.62, 0.5, 1), coat=0.7)
    floor_m = lib.pbr("oak", "herringbone_parquet", scale=1.0, bump=0.5, rough_mul=0.85, coat=0.3, tint=(0.55, 0.45, 0.38, 1))
    lib.plane("floor", 8, 8, (0, 0, 0), mat=floor_m, uv_size=1.6)
    lib.plane("back_wall", 8, 4, (0, 1.05, 2), (math.radians(90), 0, 0), mat=trav, uv_size=1.2)
    rot = (math.radians(90), 0, math.radians(90))
    # left wall in four panels around the window opening
    lib.plane("lw_front", 4.0, 4, (WALL_X, WIN_Y0 - 2.0, 2), rot, mat=trav, uv_size=1.2)
    lib.plane("lw_back", 1.0, 4, (WALL_X, WIN_Y1 + 0.5, 2), rot, mat=trav, uv_size=1.2)
    lib.plane("lw_low", WIN_Y1 - WIN_Y0, WIN_Z0, (WALL_X, (WIN_Y0 + WIN_Y1) / 2, WIN_Z0 / 2), rot, mat=trav, uv_size=1.2)
    lib.plane("lw_high", WIN_Y1 - WIN_Y0, 4 - WIN_Z1, (WALL_X, (WIN_Y0 + WIN_Y1) / 2, (4 + WIN_Z1) / 2), rot, mat=trav, uv_size=1.2)
    # thin black-steel window frame with glazing bars
    steel = lib.principled("steel", (0.03, 0.03, 0.03, 1), rough=0.35, metal=1.0)
    for y in (WIN_Y0, (WIN_Y0 + WIN_Y1) / 2, WIN_Y1):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(WALL_X, y, (WIN_Z0 + WIN_Z1) / 2))
        o = bpy.context.object; o.scale = (0.06, 0.025, WIN_Z1 - WIN_Z0); o.data.materials.append(steel)
    for z in (WIN_Z0, (WIN_Z0 + WIN_Z1) / 2, WIN_Z1):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(WALL_X, (WIN_Y0 + WIN_Y1) / 2, z))
        o = bpy.context.object; o.scale = (0.06, WIN_Y1 - WIN_Y0, 0.025); o.data.materials.append(steel)
    # bright warm sky beyond the window (out of focus in every shot)
    sky = bpy.data.materials.new("sky")
    em = sky.node_tree.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*lib.kelvin(4300), 1)
    em.inputs["Strength"].default_value = 3.2
    sky.node_tree.links.new(em.outputs["Emission"], sky.node_tree.nodes["Material Output"].inputs["Surface"])
    skyp = lib.plane("sky", 6, 6, (WALL_X - 2.5, 0, 2), rot, mat=sky)
    skyp.visible_shadow = False  # glowing backdrop only: it must not block the sun
    # low sun streaming in from the left, down onto the tub and the back wall
    lib.sun("sun", _dir_rot((0.8, 0.3, -0.42)), 5.5, lib.kelvin(3200), angle_deg=0.8)
    lib.area_light("window_fill", (WALL_X + 0.05, (WIN_Y0 + WIN_Y1) / 2, (WIN_Z0 + WIN_Z1) / 2), (0, math.radians(-90), 0),
                   1.3, 70, lib.kelvin(5600), size_y=1.7)
    lib.area_light("bounce", (1.8, -2.4, 1.6), (math.radians(70), 0, math.radians(35)), 2.5, 25, lib.kelvin(4200))
    if haze:  # faint room haze so the sunbeam shows
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -0.6, 1.6))
        hz = bpy.context.object; hz.name = "haze"; hz.scale = (3.3, 3.3, 3.2)
        hm = bpy.data.materials.new("haze")
        nt = hm.node_tree; nt.nodes.remove(nt.nodes["Principled BSDF"])
        v = nt.nodes.new("ShaderNodeVolumePrincipled")
        v.inputs["Density"].default_value = 0.008
        v.inputs["Anisotropy"].default_value = 0.55
        nt.links.new(v.outputs["Volume"], nt.nodes["Material Output"].inputs["Volume"])
        hz.data.materials.append(hm)
    tub(ceramic())
    tap(brass())
    w = water_body(water_material(), WATER_Z)
    return w


# ---------------------------------------------------------------- space
EARTH_R = 6371.0 / 60268.0   # Earth radius in Saturn equatorial radii (0.106)


def earth(radius, loc, name="earth"):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=radius, location=loc)
    e = bpy.context.object
    e.name = name
    bpy.ops.object.shade_smooth()
    m = bpy.data.materials.new("earth")
    nt = m.node_tree
    pr = nt.nodes.get("Principled BSDF")
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(A("planets", "8k_earth_daymap.jpg"))
    nt.links.new(t.outputs["Color"], pr.inputs["Base Color"])
    pr.inputs["Roughness"].default_value = 0.6
    pr.inputs["Specular IOR Level"].default_value = 0.4
    pr.inputs["Sheen Weight"].default_value = 1.0     # thin blue limb haze
    pr.inputs["Sheen Tint"].default_value = (0.35, 0.6, 1.0, 1)
    pr.inputs["Sheen Roughness"].default_value = 0.3
    e.data.materials.append(m)
    e.rotation_euler = (math.radians(23.4), 0, math.radians(200))
    return e


def space(sc, sun_dir=(1.0, 0.35, -0.12), sun_power=4.2, stars=0.05):
    lib.world_stars(sc, A("planets", "8k_stars_milky_way.jpg"), strength=stars, rot_z=math.radians(40))
    sn = lib.sun("sun", _dir_rot(sun_dir), sun_power, lib.kelvin(5800), angle_deg=0.06)
    sn.visible_camera = False
    return sn


def ghost(rig, alpha=0.07, rim=3.2):
    """See-through Saturn: faint banded shell with a warm glowing rim."""
    body = [c for c in rig.children if c.name.endswith("_body")][0]
    m = body.data.materials[0]
    nt = m.node_tree
    pr = nt.nodes.get("Principled BSDF")
    pr.inputs["Alpha"].default_value = alpha
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.25
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; mul.inputs[1].default_value = rim
    nt.links.new(lw.outputs["Facing"], mul.inputs[0])
    pr.inputs["Emission Color"].default_value = (1.0, 0.82, 0.55, 1)
    nt.links.new(mul.outputs["Value"], pr.inputs["Emission Strength"])
    return body


def earth_packing(R=1.0, flat=0.902, count=763):
    """FCC lattice points inside Saturn's (flattened) shell; the Earth radius is tuned so exactly
    `count` fit. Returns (earth_radius, points sorted bottom to top)."""
    import itertools
    lo, hi, best = 0.02, 0.2, []
    for _ in range(40):
        r = (lo + hi) / 2
        d = 2 * r
        pts = []
        n = int(1.2 * R / d) + 2
        for i, j, k in itertools.product(range(-n, n + 1), repeat=3):
            for ox, oy, oz in ((0, 0, 0), (0.5, 0.5, 0), (0.5, 0, 0.5), (0, 0.5, 0.5)):
                x, y, z = (i + ox) * d * 1.414, (j + oy) * d * 1.414, (k + oz) * d * 1.414
                a, c = R - r * 1.02, R * flat - r * 1.02
                if (x * x + y * y) / (a * a) + z * z / (c * c) <= 1:
                    pts.append((x, y, z))
        if len(pts) >= count: lo, best = r, pts
        else: hi = r
    r, pts = lo, best
    pts.sort(key=lambda p: (p[2], p[0], p[1]))
    return r, pts[:count]


def fill_earths(rig, f0, f1, count=763, R=1.0):
    """Earths drop into the shell bottom-first between frames f0 and f1 (linked duplicates, keyed scale)."""
    r, pts = earth_packing(R, 0.902, count)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1.0)
    proto = bpy.context.object
    bpy.ops.object.shade_smooth()
    em = earth(1.0, (0, 0, 0), "earth_tmp").data.materials[0]
    bpy.data.objects.remove(bpy.data.objects["earth_tmp"])
    proto.data.materials.append(em)
    proto.hide_render = True
    body = [c for c in rig.children if c.name.endswith("_body")][0]
    objs = []
    n = len(pts)
    bpy.context.view_layer.update()
    pts = sorted(pts, key=lambda p: (rig.matrix_world @ Vector(p)).z)  # pile up under "gravity"
    for i, p in enumerate(pts):
        o = bpy.data.objects.new(f"e{i:03d}", proto.data)
        bpy.context.scene.collection.objects.link(o)
        o.parent = body
        o.matrix_parent_inverse = body.matrix_world.inverted()  # placed in Saturn's frame, flattened shell
        fi = f0 + (f1 - f0) * (i / max(1, n - 1)) ** 0.8
        rr = random.Random(i)
        o.rotation_euler = (rr.uniform(0, 6.283), rr.uniform(0, 6.283), rr.uniform(0, 6.283))
        world = rig.matrix_world @ Vector((p[0], p[1], p[2]))
        for frame, s, dz in ((fi - 1, 0.0, 0.25 * R), (fi + 3, r * 1.08, -0.01 * R), (fi + 6, r, 0.0)):
            o.location = world + Vector((0, 0, dz))
            o.scale = (s, s, s)
            o.keyframe_insert("location", frame=int(round(frame)))
            o.keyframe_insert("scale", frame=int(round(frame)))
        objs.append(o)
    return r, objs


def water_planet(radius, loc, name="water_planet"):
    """A self-gravitating ball of water: deep blue ocean all the way down, sun glint, ripples of waves,
    and a faint vapour haze at the limb."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=192, ring_count=96, radius=radius, location=loc)
    w = bpy.context.object
    w.name = name
    bpy.ops.object.shade_smooth()
    m = bpy.data.materials.new("ocean")
    nt = m.node_tree
    pr = nt.nodes.get("Principled BSDF")
    pr.inputs["Base Color"].default_value = (0.002, 0.02, 0.07, 1)
    pr.inputs["Roughness"].default_value = 0.22
    pr.inputs["Specular IOR Level"].default_value = 0.7
    pr.inputs["IOR"].default_value = 1.333
    pr.inputs["Coat Weight"].default_value = 0.0
    pr.inputs["Sheen Weight"].default_value = 0.8
    pr.inputs["Sheen Tint"].default_value = (0.55, 0.75, 1.0, 1)
    pr.inputs["Sheen Roughness"].default_value = 0.25
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 9.0
    nz.inputs["Detail"].default_value = 12.0
    nz.inputs["Roughness"].default_value = 0.62
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.35
    nt.links.new(nz.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], pr.inputs["Normal"])
    nt.links.new(bp.outputs["Normal"], pr.inputs["Coat Normal"])
    w.data.materials.append(m)
    # thin vapour envelope: scattering shell gives the blue glowing limb real ocean worlds have
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=radius * 1.035, location=loc)
    at = bpy.context.object; at.name = name + "_air"; bpy.ops.object.shade_smooth()
    am = bpy.data.materials.new("vapour")
    ant = am.node_tree; ant.nodes.remove(ant.nodes["Principled BSDF"])
    vs = ant.nodes.new("ShaderNodeVolumeScatter")
    vs.inputs["Color"].default_value = (0.45, 0.7, 1.0, 1)
    vs.inputs["Density"].default_value = 1.4 / radius
    vs.inputs["Anisotropy"].default_value = 0.3
    ant.links.new(vs.outputs["Volume"], ant.nodes["Material Output"].inputs["Volume"])
    at.data.materials.append(am)
    pr.inputs["Sheen Weight"].default_value = 0.0
    # wisps of water-vapour cloud
    bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=radius * 1.008, location=loc)
    cl = bpy.context.object; cl.name = name + "_clouds"; bpy.ops.object.shade_smooth()
    cm = bpy.data.materials.new("clouds")
    cn = cm.node_tree; cp = cn.nodes.get("Principled BSDF")
    cp.inputs["Base Color"].default_value = (0.95, 0.96, 1.0, 1); cp.inputs["Roughness"].default_value = 0.9
    ctc = cn.nodes.new("ShaderNodeTexCoord"); cnz = cn.nodes.new("ShaderNodeTexNoise")
    cnz.inputs["Scale"].default_value = 3.2; cnz.inputs["Detail"].default_value = 12; cnz.inputs["Roughness"].default_value = 0.6
    cn.links.new(ctc.outputs["Object"], cnz.inputs["Vector"])
    cr = cn.nodes.new("ShaderNodeMapRange"); cr.inputs["From Min"].default_value = 0.56; cr.inputs["From Max"].default_value = 0.72
    cn.links.new(cnz.outputs["Fac"], cr.inputs["Value"]); cn.links.new(cr.outputs["Result"], cp.inputs["Alpha"])
    cl.data.materials.append(cm)
    return w


def cosmic_tub(scale, loc=(0, 0, 0)):
    """The same bathtub, scaled up so Saturn floats in it, hanging in space."""
    t = tub(ceramic())
    wtr = water_body(water_material(strength=0.4), WATER_Z)
    root = bpy.data.objects.new("cosmic_tub", None)
    bpy.context.scene.collection.objects.link(root)
    for o in list(bpy.context.scene.objects):
        if o.name.startswith(("tub", "water", "tap", "Cylinder")) and o.parent is None and o is not root:
            o.parent = root
    root.scale = (scale,) * 3
    root.location = loc
    return root, wtr


# ---------------------------------------------------------------- balance (studio)
def studio(sc):
    lib.world_hdri(sc, A("hdri", "en_suite.hdr"), strength=0.04)
    # dark seamless backdrop
    bd = lib.principled("backdrop", (0.012, 0.016, 0.024, 1), rough=0.7)
    stone = lib.pbr("table_stone", "marble_01", scale=0.6, bump=0.25, rough_mul=0.25, tint=(0.05, 0.048, 0.046, 1), coat=0.9)
    lib.plane("table", 6, 6, (0, 0.6, 0), mat=stone, uv_size=2.0)
    bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 8, 6), rotation=(math.radians(90), 0, 0))
    bpy.context.object.data.materials.append(bd)
    lib.area_light("key", (-1.2, -1.6, 2.6), _dir_rot((0.4, 0.55, -0.75)), 1.0, 420, lib.kelvin(4400), shape="DISK")
    lib.area_light("rim", (2.2, 2.4, 2.2), _dir_rot((-0.6, -0.6, -0.5)), 1.0, 500, lib.kelvin(6500), shape="DISK")
    lib.area_light("fill", (2.5, -3.0, 1.2), _dir_rot((-0.6, 0.7, -0.1)), 3.0, 40, lib.kelvin(5000))


def balance(tilt_deg=0.0, arm=0.34, height=0.9):
    """A brass beam balance. Returns (beam pivot empty, left pan empty, right pan empty).
    Negative tilt lowers the LEFT pan."""
    br = brass()
    dark = lib.principled("walnut", (0.025, 0.012, 0.006, 1), rough=0.3)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.2, depth=0.05, location=(0, 0, 0.025), vertices=96)
    b0 = bpy.context.object; b0.data.materials.append(dark); bpy.ops.object.shade_smooth()
    bv = b0.modifiers.new("bev", "BEVEL"); bv.width = 0.012; bv.segments = 4
    bpy.ops.mesh.primitive_torus_add(major_radius=0.2, minor_radius=0.007, location=(0, 0, 0.05))
    bpy.context.object.data.materials.append(br); bpy.ops.object.shade_smooth()
    bpy.ops.mesh.primitive_cylinder_add(radius=0.05, depth=0.03, location=(0, 0, 0.065), vertices=64)
    bpy.context.object.data.materials.append(br); bpy.ops.object.shade_smooth()
    bpy.ops.mesh.primitive_cylinder_add(radius=0.022, depth=height, location=(0, 0, height / 2), vertices=48)
    bpy.context.object.data.materials.append(br); bpy.ops.object.shade_smooth()
    piv = bpy.data.objects.new("beam_pivot", None); bpy.context.scene.collection.objects.link(piv)
    piv.location = (0, 0, height)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.012, depth=2 * arm, location=(0, 0, height), rotation=(0, math.radians(90), 0), vertices=32)
    beam = bpy.context.object; beam.data.materials.append(br); bpy.ops.object.shade_smooth()
    beam.parent = piv; beam.matrix_parent_inverse = piv.matrix_world.inverted()
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.035, location=(0, 0, height))
    bpy.context.object.data.materials.append(br); bpy.ops.object.shade_smooth()
    pans = []
    for side in (-1, 1):
        hook = bpy.data.objects.new(f"hook{side}", None); bpy.context.scene.collection.objects.link(hook)
        hook.parent = piv; hook.location = (side * arm, 0, 0)
        pan = bpy.data.objects.new(f"pan{side}", None); bpy.context.scene.collection.objects.link(pan)
        pan.location = (side * arm, 0, height - 0.55)
        bpy.ops.mesh.primitive_cylinder_add(radius=0.15, depth=0.012, location=(0, 0, 0), vertices=96)
        dish = bpy.context.object; dish.data.materials.append(br); bpy.ops.object.shade_smooth()
        dish.parent = pan
        for k in range(3):  # three suspension rods
            a = 2 * math.pi * k / 3 + 0.5
            x0, y0 = 0.145 * math.cos(a), 0.145 * math.sin(a)
            v = Vector((-x0, -y0, 0.55)); L = v.length
            bpy.ops.mesh.primitive_cylinder_add(radius=0.003, depth=L, location=(x0 + v.x / 2, y0 + v.y / 2, v.z / 2), vertices=12)
            rod = bpy.context.object; rod.data.materials.append(br)
            rod.rotation_euler = v.to_track_quat("Z", "Y").to_euler(); rod.parent = pan
        pans.append((hook, pan))
    set_balance(piv, pans, tilt_deg)
    return piv, pans


def set_balance(piv, pans, tilt_deg, frame=None):
    piv.rotation_euler = (0, math.radians(tilt_deg), 0)
    bpy.context.view_layer.update()
    for hook, pan in pans:
        pan.location = hook.matrix_world.translation - Vector((0, 0, 0.55))
        if frame is not None:
            pan.keyframe_insert("location", frame=frame)
    if frame is not None:
        piv.keyframe_insert("rotation_euler", frame=frame)


def cube_of(kind, size=0.13):
    """'water': a glass cube full of water. 'saturn': a cube carved from Saturn's average stuff."""
    bpy.ops.mesh.primitive_cube_add(size=size)
    c = bpy.context.object
    bev = c.modifiers.new("bev", "BEVEL"); bev.width = size * 0.06; bev.segments = 5
    if kind == "water":
        m = lib.principled("glass_water", (1, 1, 1, 1), rough=0.0, **{"Transmission Weight": 1.0, "IOR": 1.333})
        nt = m.node_tree
        va = nt.nodes.new("ShaderNodeVolumeAbsorption")
        va.inputs["Color"].default_value = (0.35, 0.68, 0.95, 1); va.inputs["Density"].default_value = 11
        nt.links.new(va.outputs["Volume"], nt.nodes["Material Output"].inputs["Volume"])
    else:
        m = bpy.data.materials.new("saturn_stuff")
        nt = m.node_tree
        pr = nt.nodes.get("Principled BSDF")
        tc = nt.nodes.new("ShaderNodeTexCoord")
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(A("planets", "8k_saturn.jpg"))
        sx = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(tc.outputs["Object"], sx.inputs["Vector"])
        mz = nt.nodes.new("ShaderNodeMath"); mz.operation = "MULTIPLY_ADD"
        mz.inputs[1].default_value = 2.2 / size; mz.inputs[2].default_value = 0.5   # bands run across the cube
        nt.links.new(sx.outputs["Z"], mz.inputs[0])
        cb = nt.nodes.new("ShaderNodeCombineXYZ"); cb.inputs["X"].default_value = 0.3
        nt.links.new(mz.outputs["Value"], cb.inputs["Y"])
        nt.links.new(cb.outputs["Vector"], t.inputs["Vector"])
        dk = nt.nodes.new("ShaderNodeMix"); dk.data_type = "RGBA"; dk.blend_type = "MULTIPLY"
        dk.inputs["Factor"].default_value = 1.0; dk.inputs["B"].default_value = (0.62, 0.58, 0.52, 1)
        nt.links.new(t.outputs["Color"], dk.inputs["A"])
        nt.links.new(dk.outputs["Result"], pr.inputs["Base Color"])
        pr.inputs["Roughness"].default_value = 0.55
        pr.inputs["Subsurface Weight"].default_value = 0.04
        pr.inputs["Subsurface Radius"].default_value = (0.02, 0.016, 0.012)
    c.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    return c
