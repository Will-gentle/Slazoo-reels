"""Underwater world + materials + compositor for reel 064 (the Method 3 production toolkit).

- sand: true displacement (subdivided grid + material displacement): ripple marks, grain, Poly Haven sand maps
- water: a bounded volume (absorption + forward scattering) -> depth fog and god rays
- caustics: a sun-like spot light whose emission is an animated caustic web (voronoi), so the pattern
  dances on the sand and cuts shafts through the volume
- water surface overhead (refractive, animated waves), bright above
- rocks (Poly Haven where fetched, else displaced procedural rocks), scallop shells
- seagrass + kelp: geometry-nodes scatter, swaying with Scene Time
- marine snow: geometry-nodes instanced motes drifting, catching the light (DOF bokeh)
- compositor: bloom glare, colour balance grade, lens distortion with dispersion
"""
import math, os, random
import bpy
import numpy as np
import lib

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(os.path.dirname(HERE), "assets")
WATER_TOP = 7.0


# ------------------------------------------------------------------------------------ helpers
def node(nt, kind, **inputs):
    n = nt.nodes.new(kind)
    for k, v in inputs.items():
        if k in n.inputs:
            n.inputs[k].default_value = v
        else:
            setattr(n, k, v)
    return n


def link(nt, a, b):
    nt.links.new(a, b)


def value(nt, name, v):
    n = nt.nodes.new("ShaderNodeValue"); n.name = n.label = name; n.outputs[0].default_value = v
    return n


def mat(name):
    m = bpy.data.materials.new(name)
    try: m.use_nodes = True
    except Exception: pass
    return m, m.node_tree


def tex_path(name):
    for ext in ("jpg", "png"):
        p = os.path.join(ASSETS, "tex", f"{name}.{ext}")
        if os.path.exists(p): return p
    return None


def img(nt, path, non_color=False):
    n = nt.nodes.new("ShaderNodeTexImage"); n.image = bpy.data.images.load(path, check_existing=True)
    if non_color: n.image.colorspace_settings.name = "Non-Color"
    return n


# ---------------------------------------------------------------------------------- materials
def skin_material():
    """Octopus skin: SSS, mottled reds/oranges, chromatophore dots, papillae bump, wet coat.
    Animated values: 'flush' (chromatophores expand), 'xray' (fades to glass so the nerves show)."""
    m, nt = mat("octo_skin")
    pr = nt.nodes["Principled BSDF"]; out = nt.nodes["Material Output"]
    tc = node(nt, "ShaderNodeTexCoord")
    mp = node(nt, "ShaderNodeMapping"); link(nt, tc.outputs["Object"], mp.inputs["Vector"]); mp.inputs["Scale"].default_value = (1, 1, 1)
    n1 = node(nt, "ShaderNodeTexNoise", Scale=9.0, Detail=8.0, Roughness=0.62); link(nt, mp.outputs[0], n1.inputs["Vector"])
    cr = node(nt, "ShaderNodeValToRGB"); link(nt, n1.outputs["Fac"], cr.inputs["Fac"])
    e = cr.color_ramp.elements
    e[0].position, e[0].color = 0.35, (0.16, 0.03, 0.018, 1)
    e[1].position, e[1].color = 0.7, (0.55, 0.2, 0.09, 1)
    mid = e.new(0.52); mid.color = (0.34, 0.075, 0.035, 1)
    # chromatophores: small dark dots that grow with 'flush'
    vo = node(nt, "ShaderNodeTexVoronoi", Scale=210.0); link(nt, mp.outputs[0], vo.inputs["Vector"])
    fl = value(nt, "flush", 0.0)
    th = node(nt, "ShaderNodeMath", operation="MULTIPLY_ADD"); th.inputs[1].default_value = 0.32; th.inputs[2].default_value = 0.12
    link(nt, fl.outputs[0], th.inputs[0])
    dots = node(nt, "ShaderNodeMath", operation="LESS_THAN"); link(nt, vo.outputs["Distance"], dots.inputs[0]); link(nt, th.outputs[0], dots.inputs[1])
    dk = node(nt, "ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
    link(nt, dots.outputs[0], dk.inputs["Factor"]); link(nt, cr.outputs["Color"], dk.inputs[6]); dk.inputs[7].default_value = (0.28, 0.06, 0.05, 1)
    # flush also deepens the overall colour toward brick red
    fr = node(nt, "ShaderNodeMix", data_type="RGBA", blend_type="MIX")
    f2 = node(nt, "ShaderNodeMath", operation="MULTIPLY"); f2.inputs[1].default_value = 0.55; link(nt, fl.outputs[0], f2.inputs[0])
    link(nt, f2.outputs[0], fr.inputs["Factor"]); link(nt, dk.outputs[2], fr.inputs[6]); fr.inputs[7].default_value = (0.36, 0.035, 0.02, 1)
    # paler oral side (attribute from the arm mesh)
    at = node(nt, "ShaderNodeAttribute"); at.attribute_name = "oral"
    pale = node(nt, "ShaderNodeMix", data_type="RGBA", blend_type="MIX")
    link(nt, at.outputs["Fac"], pale.inputs["Factor"]); link(nt, fr.outputs[2], pale.inputs[6]); pale.inputs[7].default_value = (0.86, 0.6, 0.5, 1)
    link(nt, pale.outputs[2], pr.inputs["Base Color"])
    pr.inputs["Subsurface Weight"].default_value = 0.35
    pr.inputs["Subsurface Radius"].default_value = (1.0, 0.32, 0.18)
    pr.inputs["Subsurface Scale"].default_value = 0.012
    pr.inputs["Roughness"].default_value = 0.42
    pr.inputs["Coat Weight"].default_value = 0.35
    pr.inputs["Coat Roughness"].default_value = 0.12
    pr.inputs["Sheen Weight"].default_value = 0.15
    # papillae + fine grain bump
    vo2 = node(nt, "ShaderNodeTexVoronoi", Scale=70.0, feature="SMOOTH_F1"); link(nt, mp.outputs[0], vo2.inputs["Vector"])
    n2 = node(nt, "ShaderNodeTexNoise", Scale=260.0, Detail=4.0); link(nt, mp.outputs[0], n2.inputs["Vector"])
    hb = node(nt, "ShaderNodeMath", operation="MULTIPLY_ADD"); hb.inputs[1].default_value = -1.0; hb.inputs[2].default_value = 1.0
    link(nt, vo2.outputs["Distance"], hb.inputs[0])
    hs = node(nt, "ShaderNodeMath", operation="ADD"); link(nt, hb.outputs[0], hs.inputs[0]); link(nt, n2.outputs["Fac"], hs.inputs[1])
    bp = node(nt, "ShaderNodeBump", Strength=0.32, Distance=0.004); link(nt, hs.outputs[0], bp.inputs["Height"])
    link(nt, bp.outputs["Normal"], pr.inputs["Normal"]); link(nt, bp.outputs["Normal"], pr.inputs["Coat Normal"])
    # X-ray: a dark ghost of the skin: mostly see-through, with a cyan fresnel rim and faint glass highlights
    tr = node(nt, "ShaderNodeBsdfTransparent"); tr.inputs["Color"].default_value = (0.96, 0.74, 0.7, 1)
    # The rim uses the same fresnel on both sides of the skin. On a back face Blender inverts the IOR, which gives total
    # internal reflection: beyond ~55 degrees the far wall jumped to a full-strength flat pink patch with a hard edge.
    geo = node(nt, "ShaderNodeNewGeometry")
    ior = node(nt, "ShaderNodeMapRange"); ior.inputs["To Min"].default_value = 1.22; ior.inputs["To Max"].default_value = 1 / 1.22
    link(nt, geo.outputs["Backfacing"], ior.inputs["Value"])
    fz = node(nt, "ShaderNodeFresnel"); link(nt, ior.outputs[0], fz.inputs["IOR"])
    pw = node(nt, "ShaderNodeMath", operation="POWER"); pw.inputs[1].default_value = 1.3; link(nt, fz.outputs[0], pw.inputs[0])
    rim = node(nt, "ShaderNodeEmission", Strength=0.28); rim.inputs["Color"].default_value = (1.0, 0.7, 0.65, 1)
    gls = node(nt, "ShaderNodeBsdfGlossy"); gls.inputs["Roughness"].default_value = 0.12
    gm = node(nt, "ShaderNodeMixShader"); gm.inputs[0].default_value = 0.12; link(nt, tr.outputs[0], gm.inputs[1]); link(nt, gls.outputs[0], gm.inputs[2])
    rmix = node(nt, "ShaderNodeMixShader"); link(nt, pw.outputs[0], rmix.inputs[0]); link(nt, gm.outputs[0], rmix.inputs[1]); link(nt, rim.outputs[0], rmix.inputs[2])
    xr = value(nt, "xray", 0.0)
    mx = node(nt, "ShaderNodeMixShader"); link(nt, xr.outputs[0], mx.inputs[0]); link(nt, pr.outputs[0], mx.inputs[1]); link(nt, rmix.outputs[0], mx.inputs[2])
    link(nt, mx.outputs[0], out.inputs["Surface"])
    return m


def sucker_material():
    m, nt = mat("octo_sucker")
    pr = nt.nodes["Principled BSDF"]
    pr.inputs["Base Color"].default_value = (0.95, 0.8, 0.72, 1)
    pr.inputs["Subsurface Weight"].default_value = 0.5
    pr.inputs["Subsurface Radius"].default_value = (1.0, 0.4, 0.3)
    pr.inputs["Subsurface Scale"].default_value = 0.006
    pr.inputs["Roughness"].default_value = 0.35
    pr.inputs["Coat Weight"].default_value = 0.4
    ge = node(nt, "ShaderNodeNewGeometry")
    pos = node(nt, "ShaderNodeTexCoord")
    sep = node(nt, "ShaderNodeSeparateXYZ"); link(nt, pos.outputs["Object"], sep.inputs[0])
    # 'taste' glow: emission on the cup when 'taste' > 0
    tv = value(nt, "taste", 0.0)
    near = node(nt, "ShaderNodeAttribute"); near.attribute_name = "near"; near.attribute_type = "INSTANCER"
    em0 = node(nt, "ShaderNodeMath", operation="MULTIPLY"); link(nt, tv.outputs[0], em0.inputs[0]); link(nt, near.outputs["Fac"], em0.inputs[1])
    em = node(nt, "ShaderNodeMath", operation="MULTIPLY"); em.inputs[1].default_value = 3.0; link(nt, em0.outputs[0], em.inputs[0])
    pr.inputs["Emission Color"].default_value = (1.0, 0.75, 0.35, 1)
    link(nt, em.outputs[0], pr.inputs["Emission Strength"])
    xr = value(nt, "xray", 0.0)
    tr = node(nt, "ShaderNodeBsdfTransparent")
    mx = node(nt, "ShaderNodeMixShader"); f = node(nt, "ShaderNodeMath", operation="MULTIPLY"); f.inputs[1].default_value = 0.85
    link(nt, xr.outputs[0], f.inputs[0]); link(nt, f.outputs[0], mx.inputs[0]); link(nt, pr.outputs[0], mx.inputs[1]); link(nt, tr.outputs[0], mx.inputs[2])
    link(nt, mx.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    return m


def neural_material(name="octo_nerve", color=(0.08, 0.95, 1.0)):
    """Emissive nerve tissue. 'glow' = overall (0 hidden .. 1), 'phase' moves pulses along UV u."""
    m, nt = mat(name)
    out = nt.nodes["Material Output"]
    tc = node(nt, "ShaderNodeTexCoord")
    sep = node(nt, "ShaderNodeSeparateXYZ"); link(nt, tc.outputs["UV"], sep.inputs[0])
    ph = value(nt, "phase", 0.0)
    a = node(nt, "ShaderNodeMath", operation="MULTIPLY"); a.inputs[1].default_value = 3.0; link(nt, sep.outputs["X"], a.inputs[0])
    b = node(nt, "ShaderNodeMath", operation="SUBTRACT"); link(nt, a.outputs[0], b.inputs[0]); link(nt, ph.outputs[0], b.inputs[1])
    fr = node(nt, "ShaderNodeMath", operation="FRACT"); link(nt, b.outputs[0], fr.inputs[0])
    pw = node(nt, "ShaderNodeMath", operation="POWER"); pw.inputs[1].default_value = 10.0; link(nt, fr.outputs[0], pw.inputs[0])
    # a bundle of fibres, not a flat neon strip: long thin streaks along the nerve, a bright core and darker edges,
    # and a resting level low enough to keep its colour, so the travelling pulses are what goes bright
    base = node(nt, "ShaderNodeMath", operation="MULTIPLY_ADD"); base.inputs[1].default_value = 16.0; base.inputs[2].default_value = 1.5
    link(nt, pw.outputs[0], base.inputs[0])
    lw = node(nt, "ShaderNodeLayerWeight", Blend=0.5)
    core = node(nt, "ShaderNodeMapRange"); core.inputs["To Min"].default_value = 1.25; core.inputs["To Max"].default_value = 0.12
    link(nt, lw.outputs["Facing"], core.inputs["Value"])
    at = node(nt, "ShaderNodeAttribute"); at.attribute_name = "fibre"
    sp = node(nt, "ShaderNodeSeparateXYZ"); link(nt, at.outputs["Vector"], sp.inputs[0])
    cb = node(nt, "ShaderNodeCombineXYZ"); link(nt, sp.outputs["X"], cb.inputs["X"]); link(nt, sp.outputs["Y"], cb.inputs["Y"])
    al = node(nt, "ShaderNodeMath", operation="MULTIPLY"); al.inputs[1].default_value = 3.0; link(nt, sep.outputs["X"], al.inputs[0]); link(nt, al.outputs[0], cb.inputs["Z"])
    fb = node(nt, "ShaderNodeTexNoise", Scale=5.0, Detail=3.0, Roughness=0.6); link(nt, cb.outputs[0], fb.inputs["Vector"])
    fm = node(nt, "ShaderNodeMapRange"); fm.inputs["From Min"].default_value = 0.38; fm.inputs["From Max"].default_value = 0.62
    fm.inputs["To Min"].default_value = 0.35; fm.inputs["To Max"].default_value = 1.5; link(nt, fb.outputs["Fac"], fm.inputs["Value"])
    shp = node(nt, "ShaderNodeMath", operation="MULTIPLY"); link(nt, core.outputs[0], shp.inputs[0]); link(nt, fm.outputs[0], shp.inputs[1])
    bs = node(nt, "ShaderNodeMath", operation="MULTIPLY"); link(nt, base.outputs[0], bs.inputs[0]); link(nt, shp.outputs[0], bs.inputs[1])
    gv = value(nt, "glow", 0.0)
    s = node(nt, "ShaderNodeMath", operation="MULTIPLY"); link(nt, bs.outputs[0], s.inputs[0]); link(nt, gv.outputs[0], s.inputs[1])
    em = node(nt, "ShaderNodeEmission"); em.inputs["Color"].default_value = (*color, 1); link(nt, s.outputs[0], em.inputs["Strength"])
    tr = node(nt, "ShaderNodeBsdfTransparent")
    vis = node(nt, "ShaderNodeMath", operation="MINIMUM"); vis.inputs[1].default_value = 1.0
    g2 = node(nt, "ShaderNodeMath", operation="MULTIPLY"); g2.inputs[1].default_value = 8.0; link(nt, gv.outputs[0], g2.inputs[0]); link(nt, g2.outputs[0], vis.inputs[0])
    mx = node(nt, "ShaderNodeMixShader"); link(nt, vis.outputs[0], mx.inputs[0]); link(nt, tr.outputs[0], mx.inputs[1]); link(nt, em.outputs[0], mx.inputs[2])
    link(nt, mx.outputs[0], out.inputs["Surface"])
    return m


def eye_material():
    """Octopus eye (object space: +X looks out). Rounded horizontal slit pupil, radial amber iris fibres,
    darker limbal ring, silvery-gold flecks, wet clear cornea (coat)."""
    m, nt = mat("octo_eye")
    pr = nt.nodes["Principled BSDF"]
    tc = node(nt, "ShaderNodeTexCoord")
    sep = node(nt, "ShaderNodeSeparateXYZ"); link(nt, tc.outputs["Object"], sep.inputs[0])
    R = 0.022
    def m_(op, a, b=None, vb=None):
        n = node(nt, "ShaderNodeMath", operation=op); link(nt, a, n.inputs[0])
        if b is not None: link(nt, b, n.inputs[1])
        elif vb is not None: n.inputs[1].default_value = vb
        return n.outputs[0]
    # pupil: ellipse in (y, z) on the front (x > 0)
    yy = m_("DIVIDE", sep.outputs["Y"], vb=0.0165); zz = m_("DIVIDE", sep.outputs["Z"], vb=0.0052)
    e = m_("ADD", m_("MULTIPLY", yy, yy), m_("MULTIPLY", zz, zz))
    pup = node(nt, "ShaderNodeMapRange"); pup.inputs["From Min"].default_value = 0.85; pup.inputs["From Max"].default_value = 1.15
    pup.inputs["To Min"].default_value = 1.0; pup.inputs["To Max"].default_value = 0.0; link(nt, e, pup.inputs["Value"])
    front = node(nt, "ShaderNodeMapRange"); front.inputs["From Min"].default_value = 0.4 * R; front.inputs["From Max"].default_value = 0.7 * R
    link(nt, sep.outputs["X"], front.inputs["Value"])
    pupil = m_("MULTIPLY", pup.outputs[0], front.outputs[0])
    # radial fibres: noise on the polar angle around the view axis
    ang = m_("ARCTAN2", sep.outputs["Z"], sep.outputs["Y"])
    rad = m_("SQRT", m_("ADD", m_("MULTIPLY", sep.outputs["Y"], sep.outputs["Y"]), m_("MULTIPLY", sep.outputs["Z"], sep.outputs["Z"])))
    cv = node(nt, "ShaderNodeCombineXYZ"); link(nt, m_("MULTIPLY", ang, vb=9.0), cv.inputs["X"]); link(nt, m_("MULTIPLY", rad, vb=160.0), cv.inputs["Y"])
    fib = node(nt, "ShaderNodeTexNoise", Scale=4.0, Detail=6.0, Roughness=0.7); link(nt, cv.outputs[0], fib.inputs["Vector"])
    ir = node(nt, "ShaderNodeValToRGB"); link(nt, fib.outputs["Fac"], ir.inputs["Fac"])
    ir.color_ramp.elements[0].position = 0.3; ir.color_ramp.elements[0].color = (0.32, 0.17, 0.03, 1)
    ir.color_ramp.elements[1].position = 0.75; ir.color_ramp.elements[1].color = (0.95, 0.7, 0.26, 1)
    fl = ir.color_ramp.elements.new(0.6); fl.color = (0.72, 0.5, 0.16, 1)
    # limbal ring: darker toward the edge of the visible disc
    lim = node(nt, "ShaderNodeMapRange"); lim.inputs["From Min"].default_value = 0.62 * R; lim.inputs["From Max"].default_value = 0.95 * R
    lim.inputs["To Min"].default_value = 0.0; lim.inputs["To Max"].default_value = 0.85; link(nt, rad, lim.inputs["Value"])
    dk = node(nt, "ShaderNodeMix", data_type="RGBA"); link(nt, lim.outputs[0], dk.inputs["Factor"]); link(nt, ir.outputs["Color"], dk.inputs[6]); dk.inputs[7].default_value = (0.08, 0.05, 0.02, 1)
    c = node(nt, "ShaderNodeMix", data_type="RGBA"); link(nt, pupil, c.inputs["Factor"]); link(nt, dk.outputs[2], c.inputs[6]); c.inputs[7].default_value = (0.004, 0.004, 0.006, 1)
    link(nt, c.outputs[2], pr.inputs["Base Color"])
    pr.inputs["Roughness"].default_value = 0.45; pr.inputs["Specular IOR Level"].default_value = 0.3
    pr.inputs["Coat Weight"].default_value = 1.0; pr.inputs["Coat Roughness"].default_value = 0.01; pr.inputs["Coat IOR"].default_value = 1.38
    return m


def brain_material():
    """Brain: pink translucent tissue (SSS) that glows from within; the glow is stronger where the surface
    faces the camera (layer weight) so the lobes read in 3D instead of a flat blob."""
    m, nt = mat("octo_brain")
    pr = nt.nodes["Principled BSDF"]
    pr.inputs["Base Color"].default_value = (0.95, 0.62, 0.7, 1)
    pr.inputs["Subsurface Weight"].default_value = 0.6; pr.inputs["Subsurface Radius"].default_value = (1.0, 0.45, 0.5)
    pr.inputs["Subsurface Scale"].default_value = 0.004; pr.inputs["Roughness"].default_value = 0.35; pr.inputs["Coat Weight"].default_value = 0.5
    gv = value(nt, "glow", 0.0)
    lw = node(nt, "ShaderNodeLayerWeight", Blend=0.4)
    fc = node(nt, "ShaderNodeMath", operation="POWER"); fc.inputs[1].default_value = 0.8; link(nt, lw.outputs["Facing"], fc.inputs[0])
    inv = node(nt, "ShaderNodeMath", operation="SUBTRACT"); inv.inputs[0].default_value = 1.0; link(nt, fc.outputs[0], inv.inputs[1])
    tcb = node(nt, "ShaderNodeTexCoord")
    vb = node(nt, "ShaderNodeTexVoronoi", Scale=700.0, feature="DISTANCE_TO_EDGE"); link(nt, tcb.outputs["Object"], vb.inputs["Vector"])
    vm = node(nt, "ShaderNodeMapRange"); vm.inputs["From Max"].default_value = 0.08; vm.inputs["To Min"].default_value = 1.8; vm.inputs["To Max"].default_value = 0.7
    link(nt, vb.outputs["Distance"], vm.inputs["Value"])
    e1 = node(nt, "ShaderNodeMath", operation="MULTIPLY"); link(nt, inv.outputs[0], e1.inputs[0]); link(nt, vm.outputs[0], e1.inputs[1])
    e2 = node(nt, "ShaderNodeMath", operation="MULTIPLY"); link(nt, e1.outputs[0], e2.inputs[0]); link(nt, gv.outputs[0], e2.inputs[1])
    e3 = node(nt, "ShaderNodeMath", operation="MULTIPLY"); e3.inputs[1].default_value = 1.15; link(nt, e2.outputs[0], e3.inputs[0])
    pr.inputs["Emission Color"].default_value = (1.0, 0.6, 0.78, 1)
    link(nt, e3.outputs[0], pr.inputs["Emission Strength"])
    tr = node(nt, "ShaderNodeBsdfTransparent")
    vis = node(nt, "ShaderNodeMath", operation="MINIMUM"); vis.inputs[1].default_value = 1.0
    g2 = node(nt, "ShaderNodeMath", operation="MULTIPLY"); g2.inputs[1].default_value = 6.0; link(nt, gv.outputs[0], g2.inputs[0]); link(nt, g2.outputs[0], vis.inputs[0])
    mx = node(nt, "ShaderNodeMixShader"); link(nt, vis.outputs[0], mx.inputs[0]); link(nt, tr.outputs[0], mx.inputs[1]); link(nt, pr.outputs[0], mx.inputs[2])
    link(nt, mx.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    return m


def keyval(m, name, frame, v):
    n = m.node_tree.nodes[name]
    n.outputs[0].default_value = v
    n.outputs[0].keyframe_insert("default_value", frame=frame)


# -------------------------------------------------------------------------------- environment
def sand(size=14.0, res=360):
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=res, y_subdivisions=res, size=size, location=(0, 0, 0))
    g = bpy.context.object; g.name = "sand"
    bpy.ops.object.shade_smooth()
    sub = g.modifiers.new("sub", "SUBSURF"); sub.subdivision_type = "SIMPLE"; sub.levels = 0; sub.render_levels = 1
    m, nt = mat("sand")
    m.displacement_method = "BOTH"
    pr = nt.nodes["Principled BSDF"]; out = nt.nodes["Material Output"]
    tc = node(nt, "ShaderNodeTexCoord")
    mp = node(nt, "ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.6, 1.6, 1.6); link(nt, tc.outputs["Object"], mp.inputs["Vector"])
    name = next((t for t in ("coast_sand_01", "aerial_beach_01", "coast_sand_02", "gravelly_sand") if tex_path(t + "_diff")), None)
    if name:
        d = img(nt, tex_path(name + "_diff")); link(nt, mp.outputs[0], d.inputs["Vector"])
        hue = node(nt, "ShaderNodeHueSaturation", Saturation=0.75, Value=0.9); link(nt, d.outputs["Color"], hue.inputs["Color"])
        link(nt, hue.outputs[0], pr.inputs["Base Color"])
        if tex_path(name + "_rough"):
            r = img(nt, tex_path(name + "_rough"), True); link(nt, mp.outputs[0], r.inputs["Vector"]); link(nt, r.outputs["Color"], pr.inputs["Roughness"])
        disp_img = tex_path(name + "_disp")
    else:
        pr.inputs["Base Color"].default_value = (0.62, 0.52, 0.38, 1); pr.inputs["Roughness"].default_value = 0.9
        disp_img = None
    # ripple marks (wave texture warped by noise) + grain + the scanned height
    wv = node(nt, "ShaderNodeTexWave", Scale=1.1, Distortion=6.0, Detail=3.0, wave_type="BANDS", bands_direction="X")
    link(nt, tc.outputs["Object"], wv.inputs["Vector"])
    gr = node(nt, "ShaderNodeTexNoise", Scale=90.0, Detail=6.0); link(nt, tc.outputs["Object"], gr.inputs["Vector"])
    big = node(nt, "ShaderNodeTexNoise", Scale=0.35, Detail=3.0); link(nt, tc.outputs["Object"], big.inputs["Vector"])
    h = node(nt, "ShaderNodeMath", operation="MULTIPLY_ADD"); h.inputs[1].default_value = 0.35; link(nt, wv.outputs["Fac"], h.inputs[0])
    link(nt, big.outputs["Fac"], h.inputs[2])
    h2 = node(nt, "ShaderNodeMath", operation="MULTIPLY_ADD"); h2.inputs[1].default_value = 0.06; link(nt, gr.outputs["Fac"], h2.inputs[0]); link(nt, h.outputs[0], h2.inputs[2])
    hsrc = h2.outputs[0]
    if disp_img:
        di = img(nt, disp_img, True); link(nt, mp.outputs[0], di.inputs["Vector"])
        h3 = node(nt, "ShaderNodeMath", operation="MULTIPLY_ADD"); h3.inputs[1].default_value = 0.4
        link(nt, di.outputs["Color"], h3.inputs[0]); link(nt, hsrc, h3.inputs[2]); hsrc = h3.outputs[0]
    dn = node(nt, "ShaderNodeDisplacement", Scale=0.045, Midlevel=0.6); link(nt, hsrc, dn.inputs["Height"])
    link(nt, dn.outputs[0], out.inputs["Displacement"])
    g.data.materials.append(m)
    return g


def water_volume(density=0.14, color=(0.16, 0.62, 0.7), absorb=(0.22, 0.62, 0.72)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, WATER_TOP / 2 - 0.5))
    v = bpy.context.object; v.name = "water_volume"; v.scale = (40, 40, WATER_TOP + 1)
    m, nt = mat("water_volume")
    nt.nodes.remove(nt.nodes["Principled BSDF"])
    pv = node(nt, "ShaderNodeVolumePrincipled")
    pv.inputs["Color"].default_value = (*color, 1); pv.inputs["Density"].default_value = density
    pv.inputs["Anisotropy"].default_value = 0.6
    pv.inputs["Absorption Color"].default_value = (*absorb, 1)
    link(nt, pv.outputs[0], nt.nodes["Material Output"].inputs["Volume"])
    v.data.materials.append(m)
    v.visible_shadow = True
    return v


def caustic_spot(target=(0, 0, 0), height=26.0, energy=2.5e4, size_deg=34, scale=88.0, speed=0.35, color=(1.0, 0.97, 0.88)):
    """Sun through the waves: a spot far above with an animated caustic web as its emission."""
    l = bpy.data.lights.new("caustic_sun", "SPOT")
    l.energy = energy; l.color = color; l.spot_size = math.radians(size_deg); l.spot_blend = 0.6
    l.shadow_soft_size = 0.0
    o = bpy.data.objects.new("caustic_sun", l); bpy.context.scene.collection.objects.link(o)
    o.location = (target[0] - 2.5, target[1] + 7.0, height)   # in front of the cameras: shafts + backlit skin
    lib.look_at(o, target)
    l.use_nodes = True
    nt = l.node_tree
    em = nt.nodes.get("Emission")
    tc = node(nt, "ShaderNodeTexCoord")
    mpn = node(nt, "ShaderNodeMapping"); mpn.inputs["Scale"].default_value = (scale, scale, scale); link(nt, tc.outputs["Normal"], mpn.inputs["Vector"])
    # warp the lattice with noise so the web is irregular and wobbly like real refracted light
    wn_ = node(nt, "ShaderNodeTexNoise", noise_dimensions="3D", Scale=0.35, Detail=2.0); link(nt, mpn.outputs[0], wn_.inputs["Vector"])
    wc = node(nt, "ShaderNodeVectorMath", operation="SUBTRACT"); link(nt, wn_.outputs["Color"], wc.inputs[0]); wc.inputs[1].default_value = (0.5, 0.5, 0.5)
    ws = node(nt, "ShaderNodeVectorMath", operation="SCALE"); link(nt, wc.outputs[0], ws.inputs[0]); ws.inputs["Scale"].default_value = 2.2
    wv = node(nt, "ShaderNodeVectorMath", operation="ADD"); link(nt, mpn.outputs[0], wv.inputs[0]); link(nt, ws.outputs[0], wv.inputs[1])
    vo = node(nt, "ShaderNodeTexVoronoi", voronoi_dimensions="4D", feature="DISTANCE_TO_EDGE"); link(nt, wv.outputs[0], vo.inputs["Vector"])
    vo2 = node(nt, "ShaderNodeTexVoronoi", voronoi_dimensions="4D", feature="DISTANCE_TO_EDGE"); vo2.inputs["Scale"].default_value = 0.62
    link(nt, wv.outputs[0], vo2.inputs["Vector"])
    w = value(nt, "W", 0.0)
    link(nt, w.outputs[0], vo.inputs["W"])
    w2 = node(nt, "ShaderNodeMath", operation="MULTIPLY_ADD"); w2.inputs[1].default_value = 1.3; w2.inputs[2].default_value = 4.0
    link(nt, w.outputs[0], w2.inputs[0]); link(nt, w2.outputs[0], vo2.inputs["W"])
    def edge(v):
        a = node(nt, "ShaderNodeMapRange"); a.inputs["From Min"].default_value = 0.0; a.inputs["From Max"].default_value = 0.075
        a.inputs["To Min"].default_value = 1.0; a.inputs["To Max"].default_value = 0.0
        link(nt, v.outputs["Distance"], a.inputs["Value"])
        p = node(nt, "ShaderNodeMath", operation="POWER"); p.inputs[1].default_value = 3.0; link(nt, a.outputs[0], p.inputs[0])
        return p
    e1, e2 = edge(vo), edge(vo2)
    sm = node(nt, "ShaderNodeMath", operation="ADD"); link(nt, e1.outputs[0], sm.inputs[0]); link(nt, e2.outputs[0], sm.inputs[1])
    k = node(nt, "ShaderNodeMath", operation="MULTIPLY_ADD"); k.inputs[1].default_value = 1.15; k.inputs[2].default_value = 0.5
    link(nt, sm.outputs[0], k.inputs[0])
    link(nt, k.outputs[0], em.inputs["Strength"])
    # animate W (seconds * speed) linearly
    sc = bpy.context.scene
    fps = sc.render.fps
    wn = nt.nodes["W"].outputs[0]
    for f in (0, 3000):
        wn.default_value = f / fps * speed; wn.keyframe_insert("default_value", frame=f)
    for fc in (nt.animation_data.action.fcurves if nt.animation_data and nt.animation_data.action and hasattr(nt.animation_data.action, "fcurves") else []):
        for kp in fc.keyframe_points: kp.interpolation = "LINEAR"
    _linear_all(nt)
    return o


def _linear_all(idblock):
    ad = getattr(idblock, "animation_data", None)
    if not ad or not ad.action: return
    act = ad.action
    curves = []
    if hasattr(act, "fcurves"):
        curves = list(act.fcurves)
    else:  # layered actions (Blender 4.4+)
        for layer in act.layers:
            for strip in layer.strips:
                for cb in strip.channelbags:
                    curves += list(cb.fcurves)
    for fc in curves:
        for kp in fc.keyframe_points: kp.interpolation = "LINEAR"


def water_surface(z=WATER_TOP, size=40):
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=200, y_subdivisions=200, size=size, location=(0, 0, z))
    s = bpy.context.object; s.name = "water_surface"
    bpy.ops.object.shade_smooth()
    m, nt = mat("water_surface")
    pr = nt.nodes["Principled BSDF"]
    pr.inputs["Base Color"].default_value = (0.8, 0.95, 1.0, 1); pr.inputs["Transmission Weight"].default_value = 1.0
    pr.inputs["Roughness"].default_value = 0.03; pr.inputs["IOR"].default_value = 1.333
    tc = node(nt, "ShaderNodeTexCoord")
    n4 = node(nt, "ShaderNodeTexNoise", noise_dimensions="4D", Scale=0.55, Detail=5.0, Roughness=0.55); link(nt, tc.outputs["Object"], n4.inputs["Vector"])
    w = value(nt, "W", 0.0); link(nt, w.outputs[0], n4.inputs["W"])
    bp = node(nt, "ShaderNodeBump", Strength=0.8, Distance=0.6); link(nt, n4.outputs["Fac"], bp.inputs["Height"]); link(nt, bp.outputs["Normal"], pr.inputs["Normal"])
    s.data.materials.append(m)
    wn = nt.nodes["W"].outputs[0]
    for f, v in ((0, 0.0), (3000, 30.0)):
        wn.default_value = v; wn.keyframe_insert("default_value", frame=f)
    _linear_all(nt)
    s.visible_shadow = False
    return s


def world(sc, deep=(0.004, 0.03, 0.04), sky=(0.55, 0.82, 0.95), sky_strength=1.5):
    w = bpy.data.worlds.new("under"); sc.world = w
    try: w.use_nodes = True
    except Exception: pass
    nt = w.node_tree
    bg = nt.nodes.get("Background")
    lp = node(nt, "ShaderNodeLightPath")
    # rays that went through the water surface see the bright sky; everything else sees deep water
    gt = node(nt, "ShaderNodeMath", operation="GREATER_THAN"); gt.inputs[1].default_value = 0.5; link(nt, lp.outputs["Transmission Depth"], gt.inputs[0])
    mx = node(nt, "ShaderNodeMix", data_type="RGBA"); link(nt, gt.outputs[0], mx.inputs["Factor"])
    mx.inputs[6].default_value = (*deep, 1); mx.inputs[7].default_value = (*[c * sky_strength for c in sky], 1)
    link(nt, mx.outputs[2], bg.inputs["Color"]); bg.inputs["Strength"].default_value = 1.0
    return w


def procedural_rock(name, loc, size, seed=0, squash=0.6):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=size, location=loc)
    r = bpy.context.object; r.name = name
    r.scale = (1.0, 0.85, squash)
    bpy.ops.object.shade_smooth()
    tx = bpy.data.textures.new(name + "_t", "VORONOI"); tx.noise_scale = 0.6 * size
    d = r.modifiers.new("d", "DISPLACE"); d.texture = tx; d.strength = 0.35 * size
    tx2 = bpy.data.textures.new(name + "_t2", "CLOUDS"); tx2.noise_scale = 0.15 * size
    d2 = r.modifiers.new("d2", "DISPLACE"); d2.texture = tx2; d2.strength = 0.08 * size
    r.rotation_euler = (0, 0, seed * 1.3)
    r.data.materials.append(rock_material())
    return r


_ROCK = None
def rock_material():
    global _ROCK
    if _ROCK: return _ROCK
    name = next((t for t in ("mossy_rock", "rock_boulder_dry", "brown_mud_rocks_01", "coast_sand_rocks_02") if tex_path(t + "_diff")), None)
    if name:
        m = lib.pbr("rock", name, scale=1.2, bump=0.8, tint=(0.55, 0.7, 0.62))
    else:
        m, nt = mat("rock")
        pr = nt.nodes["Principled BSDF"]
        ns = node(nt, "ShaderNodeTexNoise", Scale=4.0, Detail=10.0)
        cr = node(nt, "ShaderNodeValToRGB"); link(nt, ns.outputs["Fac"], cr.inputs["Fac"])
        cr.color_ramp.elements[0].color = (0.05, 0.07, 0.06, 1); cr.color_ramp.elements[1].color = (0.28, 0.3, 0.24, 1)
        link(nt, cr.outputs["Color"], pr.inputs["Base Color"]); pr.inputs["Roughness"].default_value = 0.85
        bp = node(nt, "ShaderNodeBump", Strength=0.6); link(nt, ns.outputs["Fac"], bp.inputs["Height"]); link(nt, bp.outputs["Normal"], pr.inputs["Normal"])
    _ROCK = m
    return m


def rocks(spots):
    """spots: [(x, y, size, squash)]. Uses Poly Haven rock models when fetched, else procedural."""
    out = []
    models = [m for m in ("boulder_01", "rock_moss_set_01", "rock_moss_set_02", "rock_09", "namaqualand_boulder_02", "namaqualand_boulder_05")
              if os.path.exists(os.path.join(ASSETS, "models", m, m + ".gltf"))]
    for i, (x, y, s, sq) in enumerate(spots):
        if models:
            m = models[i % len(models)]
            before = set(bpy.data.objects)
            bpy.ops.import_scene.gltf(filepath=os.path.join(ASSETS, "models", m, m + ".gltf"))
            new = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
            o = new[0]
            for extra in new[1:]: bpy.data.objects.remove(extra)
            o.name = f"rock{i}"
            dims = max(o.dimensions); k = s * 2 / max(dims, 1e-3)
            o.scale = (k, k, k * sq * 1.4); o.location = (x, y, -0.02 * s); o.rotation_euler = (0, 0, i * 1.9)
            out.append(o)
        else:
            out.append(procedural_rock(f"rock{i}", (x, y, s * sq * 0.35), s, i, sq))
    return out


def shell(loc, size=0.07, rot=0.0, name="shell"):
    """Scallop: a ribbed fan dome (parametric), slightly cupped, with ears at the hinge."""
    import bmesh
    bm = bmesh.new()
    nu, nv = 64, 24
    grid = []
    for j in range(nv + 1):
        r = j / nv
        row = []
        for i in range(nu + 1):
            a = math.radians(-58 + 116 * i / nu)
            rib = 0.035 * abs(math.sin(i / nu * math.pi * 17)) * r
            x = r * math.sin(a) * 1.0
            y = r * math.cos(a) * 0.95
            z = 0.3 * (1 - (x * x + (y - 0.5) ** 2) * 1.1) * r ** 0.6 + rib
            row.append(bm.verts.new((x * size, (y - 0.5) * size, max(z, 0) * size)))
        grid.append(row)
    for j in range(nv):
        for i in range(nu):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    sol = o.modifiers.new("t", "SOLIDIFY"); sol.thickness = 0.004
    m, nt = mat(name + "_m")
    pr = nt.nodes["Principled BSDF"]
    tc = node(nt, "ShaderNodeTexCoord")
    wv = node(nt, "ShaderNodeTexWave", Scale=3.0, wave_type="RINGS", Distortion=2.0); link(nt, tc.outputs["Object"], wv.inputs["Vector"])
    cr = node(nt, "ShaderNodeValToRGB"); link(nt, wv.outputs["Fac"], cr.inputs["Fac"])
    cr.color_ramp.elements[0].color = (0.75, 0.38, 0.22, 1); cr.color_ramp.elements[1].color = (0.96, 0.86, 0.74, 1)
    link(nt, cr.outputs["Color"], pr.inputs["Base Color"])
    pr.inputs["Roughness"].default_value = 0.4; pr.inputs["Subsurface Weight"].default_value = 0.2; pr.inputs["Coat Weight"].default_value = 0.3
    me.materials.append(m)
    o.location = loc; o.rotation_euler = (0, 0, rot)
    return o


def _blade_proto(name, h=0.45, w=0.012, segs=10, curve=0.25, mat_=None):
    import bmesh
    bm = bmesh.new()
    left, right = [], []
    for k in range(segs + 1):
        t = k / segs
        ww = w * (1 - t ** 1.5) + 0.0008
        y = curve * h * t * t
        left.append(bm.verts.new((-ww, y, h * t)))
        right.append(bm.verts.new((ww, y, h * t)))
    for k in range(segs):
        bm.faces.new((left[k], right[k], right[k + 1], left[k + 1]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    o.hide_render = True; o.hide_viewport = True
    if mat_: me.materials.append(mat_)
    return o


def plant_material(name="seagrass", c0=(0.12, 0.28, 0.06), c1=(0.38, 0.5, 0.12)):
    m, nt = mat(name)
    pr = nt.nodes["Principled BSDF"]
    tc = node(nt, "ShaderNodeTexCoord")
    sep = node(nt, "ShaderNodeSeparateXYZ"); link(nt, tc.outputs["Object"], sep.inputs[0])
    mr = node(nt, "ShaderNodeMapRange"); link(nt, sep.outputs["Z"], mr.inputs["Value"]); mr.inputs["From Max"].default_value = 0.5
    mx = node(nt, "ShaderNodeMix", data_type="RGBA"); link(nt, mr.outputs[0], mx.inputs["Factor"]); mx.inputs[6].default_value = (*c0, 1); mx.inputs[7].default_value = (*c1, 1)
    link(nt, mx.outputs[2], pr.inputs["Base Color"])
    pr.inputs["Roughness"].default_value = 0.45
    pr.inputs["Subsurface Weight"].default_value = 0.0
    pr.inputs["Transmission Weight"].default_value = 0.25
    pr.inputs["Coat Weight"].default_value = 0.2
    try: m.use_backface_culling = False
    except Exception: pass
    return m


def scatter(name, proto, area_center, area_size, count, scale=(0.6, 1.4), sway=0.18, sway_speed=0.9, seed=1, exclude=None, z=0.0):
    """Instance `proto` on random points in a rectangle (excluding circles), random yaw/scale, swaying with Scene Time."""
    rnd = random.Random(seed)
    pts = []
    while len(pts) < count:
        x = area_center[0] + (rnd.random() - 0.5) * area_size[0]
        y = area_center[1] + (rnd.random() - 0.5) * area_size[1]
        if exclude and any((x - ex) ** 2 + (y - ey) ** 2 < er * er for ex, ey, er in exclude): continue
        pts.append((x, y, z))
    me = bpy.data.meshes.new(name + "_pts"); me.from_pydata(pts, [], [])
    sc_attr = me.attributes.new("s", "FLOAT", "POINT"); sc_attr.data.foreach_set("value", [rnd.uniform(*scale) for _ in pts])
    yaw = me.attributes.new("yaw", "FLOAT", "POINT"); yaw.data.foreach_set("value", [rnd.uniform(0, 6.283) for _ in pts])
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    ng = bpy.data.node_groups.new("scatter_" + name, "GeometryNodeTree")
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N = ng.nodes; L = ng.links
    gi = N.new("NodeGroupInput"); go = N.new("NodeGroupOutput")
    oi = N.new("GeometryNodeObjectInfo"); oi.inputs["Object"].default_value = proto
    iop = N.new("GeometryNodeInstanceOnPoints")
    sa = N.new("GeometryNodeInputNamedAttribute"); sa.data_type = "FLOAT"; sa.inputs["Name"].default_value = "s"
    ya = N.new("GeometryNodeInputNamedAttribute"); ya.data_type = "FLOAT"; ya.inputs["Name"].default_value = "yaw"
    comb = N.new("ShaderNodeCombineXYZ")
    L.new(ya.outputs["Attribute"], comb.inputs["Z"])
    L.new(gi.outputs[0], iop.inputs["Points"]); L.new(oi.outputs["Geometry"], iop.inputs["Instance"])
    L.new(sa.outputs["Attribute"], iop.inputs["Scale"]); L.new(comb.outputs[0], iop.inputs["Rotation"])
    # sway: rotate each instance about its base by sin(time*speed + x*0.8 + y*0.6)
    st = N.new("GeometryNodeInputSceneTime")
    pos = N.new("GeometryNodeInputPosition")
    sep = N.new("ShaderNodeSeparateXYZ"); L.new(pos.outputs[0], sep.inputs[0])
    def mathn(op, a=None, b=None, va=None, vb=None):
        n = N.new("ShaderNodeMath"); n.operation = op
        if a is not None: L.new(a, n.inputs[0])
        elif va is not None: n.inputs[0].default_value = va
        if b is not None: L.new(b, n.inputs[1])
        elif vb is not None: n.inputs[1].default_value = vb
        return n
    t1 = mathn("MULTIPLY", st.outputs["Seconds"], vb=sway_speed)
    px = mathn("MULTIPLY", sep.outputs["X"], vb=0.8); py = mathn("MULTIPLY", sep.outputs["Y"], vb=0.6)
    a1 = mathn("ADD", t1.outputs[0], px.outputs[0]); a2 = mathn("ADD", a1.outputs[0], py.outputs[0])
    s1 = mathn("SINE", a2.outputs[0]); a3 = mathn("ADD", a2.outputs[0], vb=1.7); s2 = mathn("COSINE", a3.outputs[0])
    r1 = mathn("MULTIPLY", s1.outputs[0], vb=sway); r2 = mathn("MULTIPLY", s2.outputs[0], vb=sway * 0.6)
    comb2 = N.new("ShaderNodeCombineXYZ"); L.new(r1.outputs[0], comb2.inputs["X"]); L.new(r2.outputs[0], comb2.inputs["Y"])
    rot = N.new("GeometryNodeRotateInstances"); L.new(iop.outputs["Instances"], rot.inputs["Instances"]); L.new(comb2.outputs[0], rot.inputs["Rotation"])
    rot.inputs["Local Space"].default_value = True
    L.new(rot.outputs["Instances"], go.inputs[0])
    m = o.modifiers.new("scatter", "NODES"); m.node_group = ng
    return o


def seagrass(center=(0, 0), size=(9, 9), count=1400, exclude=None, seed=3):
    pm = plant_material()
    protos = [_blade_proto(f"blade{k}", h=0.25 + 0.12 * k, w=0.008 + 0.003 * k, curve=0.18 + 0.1 * k, mat_=pm) for k in range(3)]
    return [scatter(f"grass{k}", protos[k], center, size, count // 3, scale=(0.6, 1.5), sway=0.16, seed=seed + k, exclude=exclude) for k in range(3)]


def kelp(center=(0, 4.5), size=(14, 4), count=70, seed=11):
    km = plant_material("kelp", (0.06, 0.05, 0.012), (0.24, 0.18, 0.04))
    p = _blade_proto("kelp_proto", h=3.6, w=0.07, segs=24, curve=0.12, mat_=km)
    return scatter("kelp", p, center, size, count, scale=(0.6, 1.4), sway=0.08, sway_speed=0.5, seed=seed)


def marine_snow(center=(0, 0, 1.2), size=(6, 6, 2.6), count=5000, seed=5):
    rnd = random.Random(seed)
    pts = [(center[0] + (rnd.random() - 0.5) * size[0], center[1] + (rnd.random() - 0.5) * size[1], center[2] + (rnd.random() - 0.5) * size[2]) for _ in range(count)]
    me = bpy.data.meshes.new("snow_pts"); me.from_pydata(pts, [], [])
    o = bpy.data.objects.new("marine_snow", me); bpy.context.scene.collection.objects.link(o)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1.0)
    mote = bpy.context.object; mote.name = "mote"; mote.hide_render = True; mote.hide_viewport = True
    m, nt = mat("mote")
    pr = nt.nodes["Principled BSDF"]; pr.inputs["Base Color"].default_value = (0.85, 0.95, 0.9, 1); pr.inputs["Roughness"].default_value = 0.6
    pr.inputs["Transmission Weight"].default_value = 0.5
    pr.inputs["Emission Color"].default_value = (0.7, 0.95, 1.0, 1); pr.inputs["Emission Strength"].default_value = 0.25
    mote.data.materials.append(m)
    ng = bpy.data.node_groups.new("snow", "GeometryNodeTree")
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N = ng.nodes; L = ng.links
    gi = N.new("NodeGroupInput"); go = N.new("NodeGroupOutput")
    st = N.new("GeometryNodeInputSceneTime"); idx = N.new("GeometryNodeInputIndex")
    rv = N.new("FunctionNodeRandomValue"); rv.data_type = "FLOAT_VECTOR"; rv.inputs["Min"].default_value = (-1, -1, -1); rv.inputs["Max"].default_value = (1, 1, 1)
    L.new(idx.outputs[0], rv.inputs["ID"])
    vm = N.new("ShaderNodeVectorMath"); vm.operation = "SCALE"; L.new(rv.outputs["Value"], vm.inputs[0]); L.new(st.outputs["Seconds"], vm.inputs["Scale"])
    drift = N.new("ShaderNodeVectorMath"); drift.operation = "MULTIPLY"; drift.inputs[1].default_value = (0.02, 0.02, 0.012)
    L.new(vm.outputs[0], drift.inputs[0])
    sink = N.new("ShaderNodeVectorMath"); sink.operation = "SCALE"; sink.inputs[0].default_value = (0.004, 0.0, -0.01); L.new(st.outputs["Seconds"], sink.inputs["Scale"])
    tot = N.new("ShaderNodeVectorMath"); tot.operation = "ADD"; L.new(drift.outputs[0], tot.inputs[0]); L.new(sink.outputs[0], tot.inputs[1])
    sp = N.new("GeometryNodeSetPosition"); L.new(gi.outputs[0], sp.inputs["Geometry"]); L.new(tot.outputs[0], sp.inputs["Offset"])
    oi = N.new("GeometryNodeObjectInfo"); oi.inputs["Object"].default_value = mote
    rs = N.new("FunctionNodeRandomValue"); rs.data_type = "FLOAT"
    _set_typed(rs.inputs, "Min", "VALUE", 0.0006); _set_typed(rs.inputs, "Max", "VALUE", 0.0022)
    L.new(idx.outputs[0], rs.inputs["ID"])
    iop = N.new("GeometryNodeInstanceOnPoints"); L.new(sp.outputs[0], iop.inputs["Points"]); L.new(oi.outputs["Geometry"], iop.inputs["Instance"])
    L.new([o_ for o_ in rs.outputs if o_.type == "VALUE"][0], iop.inputs["Scale"])
    L.new(iop.outputs["Instances"], go.inputs[0])
    mod = o.modifiers.new("snow", "NODES"); mod.node_group = ng
    return o


def _set_typed(socks, name, typ, v):
    for i in socks:
        if i.name == name and i.type == typ:
            i.default_value = v; return


# ------------------------------------------------------------------------------------ post
def god_rays(n=7, seed=4, top=WATER_TOP, center=(0.3, 1.2), spread=(5.0, 4.0), tilt=(0.18, -0.32)):
    """Cheap volumetric look: soft additive light shafts (open cones) from the surface, swaying slowly.
    Emission fades along the shaft and toward its edges (layer weight), so they read as light in haze."""
    import bmesh
    rnd = random.Random(seed)
    m, nt = mat("shaft")
    nt.nodes.remove(nt.nodes["Principled BSDF"])
    N = nt.nodes; L = nt.links
    tc = N.new("ShaderNodeTexCoord"); sep = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Generated"], sep.inputs[0])
    # along-shaft fade (Generated Z: 0 bottom .. 1 top) and soft edges
    g = N.new("ShaderNodeMapRange"); g.inputs["From Min"].default_value = 0.0; g.inputs["From Max"].default_value = 0.85
    g.inputs["To Min"].default_value = 0.0; g.inputs["To Max"].default_value = 1.0; L.new(sep.outputs["Z"], g.inputs["Value"])
    lw = N.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.5
    inv = N.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1.0; L.new(lw.outputs["Facing"], inv.inputs[1])
    edge = N.new("ShaderNodeMath"); edge.operation = "POWER"; edge.inputs[1].default_value = 3.0; L.new(inv.outputs[0], edge.inputs[0])
    nz = N.new("ShaderNodeTexNoise"); nz.noise_dimensions = "4D"; nz.inputs["Scale"].default_value = 1.6; nz.inputs["Detail"].default_value = 2.0
    L.new(tc.outputs["Object"], nz.inputs["Vector"])
    w = value(nt, "W", 0.0); L.new(w.outputs[0], nz.inputs["W"])
    a1 = N.new("ShaderNodeMath"); a1.operation = "MULTIPLY"; L.new(g.outputs[0], a1.inputs[0]); L.new(edge.outputs[0], a1.inputs[1])
    a2 = N.new("ShaderNodeMath"); a2.operation = "MULTIPLY"; L.new(a1.outputs[0], a2.inputs[0]); L.new(nz.outputs["Fac"], a2.inputs[1])
    st = value(nt, "strength", 2.6)
    a3 = N.new("ShaderNodeMath"); a3.operation = "MULTIPLY"; L.new(a2.outputs[0], a3.inputs[0]); L.new(st.outputs[0], a3.inputs[1])
    em = N.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (0.75, 0.95, 1.0, 1); L.new(a3.outputs[0], em.inputs["Strength"])
    tr = N.new("ShaderNodeBsdfTransparent")
    ad = N.new("ShaderNodeAddShader"); L.new(tr.outputs[0], ad.inputs[0]); L.new(em.outputs[0], ad.inputs[1])
    L.new(ad.outputs[0], N["Material Output"].inputs["Surface"])
    try: m.blend_method = "BLEND"
    except Exception: pass
    for f, v in ((0, 0.0), (3000, 25.0)):
        nt.nodes["W"].outputs[0].default_value = v; nt.nodes["W"].outputs[0].keyframe_insert("default_value", frame=f)
    _linear_all(nt)
    out = []
    for k in range(n):
        x = center[0] + (rnd.random() - 0.5) * spread[0]; y = center[1] + (rnd.random() - 0.5) * spread[1]
        r0, r1 = rnd.uniform(0.25, 0.6), rnd.uniform(0.08, 0.22)
        bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=r0, radius2=r1, depth=top, end_fill_type="NOTHING", location=(x, y, top / 2))
        c = bpy.context.object; c.name = f"shaft{k}"
        bpy.ops.object.shade_smooth()
        c.rotation_euler = (tilt[0] + rnd.uniform(-0.05, 0.05), tilt[1] + rnd.uniform(-0.05, 0.05), 0)
        c.data.materials.append(m)
        c.visible_shadow = False; c.visible_diffuse = False; c.visible_glossy = False; c.visible_transmission = False
        out.append(c)
    return out, m


def mist(sc, start=0.6, depth=7.0):
    w = sc.world
    w.mist_settings.start = start; w.mist_settings.depth = depth; w.mist_settings.falloff = "QUADRATIC"
    sc.view_layers[0].use_pass_mist = True


def compositor(sc, bloom=0.55, threshold=0.75, dispersion=0.012, distortion=-0.012, lift=(1.0, 1.0, 1.02), gamma=(1.0, 1.0, 1.0), gain=(1.04, 1.0, 0.95), fog=None):
    ng = bpy.data.node_groups.new("post", "CompositorNodeTree")
    sc.compositing_node_group = ng
    ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    N = ng.nodes; L = ng.links
    rl = N.new("CompositorNodeRLayers")
    gl = N.new("CompositorNodeGlare")
    try:
        gl.inputs["Type"].default_value = "Bloom"
    except Exception:
        try: gl.inputs["Type"].default_value = "Fog Glow"
        except Exception: pass
    for k, v in (("Threshold", threshold), ("Strength", bloom), ("Size", 0.6), ("Quality", "High"), ("Saturation", 1.0)):
        try: gl.inputs[k].default_value = v
        except Exception: pass
    src = rl.outputs["Image"]
    if fog is not None:   # depth fog from the mist pass (fast stand-in for a scattering volume)
        mx = N.new("CompositorNodeMixRGB") if hasattr(bpy.types, "CompositorNodeMixRGB") else N.new("ShaderNodeMix")
        try:
            mx.data_type = "RGBA"
            L.new(rl.outputs["Mist"], mx.inputs["Factor"]); L.new(src, mx.inputs[6]); mx.inputs[7].default_value = (*fog, 1)
            src = mx.outputs[2]
        except Exception:
            L.new(rl.outputs["Mist"], mx.inputs[0]); L.new(src, mx.inputs[1]); mx.inputs[2].default_value = (*fog, 1)
            src = mx.outputs[0]
    L.new(src, gl.inputs["Image"])
    cb = N.new("CompositorNodeColorBalance")
    try:
        cb.inputs["Type"].default_value = "Lift/Gamma/Gain"
    except Exception: pass
    ins = [i for i in cb.inputs]
    # Lift, Gamma, Gain appear twice (float + colour); set the colour ones
    for nm, v in (("Lift", lift), ("Gamma", gamma), ("Gain", gain)):
        for i in ins:
            if i.name == nm and i.type == "RGBA":
                i.default_value = (*v, 1)
    L.new(gl.outputs["Image"], cb.inputs["Image"])
    ld = N.new("CompositorNodeLensdist")
    try:
        ld.inputs["Distortion"].default_value = distortion; ld.inputs["Dispersion"].default_value = dispersion
    except Exception: pass
    L.new(cb.outputs["Image"], ld.inputs["Image"])
    go = N.new("NodeGroupOutput"); L.new(ld.outputs["Image"], go.inputs[0])
    return ng
