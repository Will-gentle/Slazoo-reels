"""Reel 028 shots: "In 1962, you could watch a nuke in space kill 300 streetlights." (Starfish Prime)

Usage: shots.py -- <shot> <out_dir> [preview] [pct=N] [every=N] [still=FRAME] [samples=N]
T holds shot start/end seconds on the reel timeline. Set from words.json (Chatterbox Deep, 28 Dec 2026).
CUE holds the words that events land on; retime both from words.json, nothing else needs to change.
"""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE)); sys.path.insert(0, HERE)
import bpy
from mathutils import Vector
import lib, env, orbit, sets
from env import key

FPS = 30
T = {"S01": (0.0, 4.8), "S02": (4.8, 7.35), "S03": (7.35, 9.8), "S04": (9.8, 13.05), "S05": (13.05, 16.3), "S06": (16.3, 19.5), "S07": (19.5, 23.9),
     "S08": (23.9, 26.2), "S09": (26.2, 29.0), "S10": (29.0, 32.15), "S11": (32.15, 36.0), "S12": (36.0, 40.3), "S13": (40.3, 43.5), "S14": (43.5, 46.0)}
CUE = dict(nuke=1.1, kill=3.2, rooftop=11.3, lit=15.0, hit=21.5, died=25.35, rang=27.0, wrapped=33.75, damaged=36.7, today=40.5)
F = lambda s: int(round(s * FPS))
V3 = Vector


def rng(k): a, b = T[k]; return F(a), F(b) + 1


def base(sc, preview, bounces=6):
    lib.setup_render(sc, samples=64, preview=preview); cy = sc.cycles; cy.max_bounces = min(cy.max_bounces, 10); cy.use_light_tree = True; cy.volume_step_rate = 1.5 if not preview else 4.0
    env.post(sc)


def sky_keys(w, sets_):
    for k, pts in sets_.items(): key(w, k, pts)


SEA_CAM = ((-0.9, -3.2, 1.35), (-1.1, 12, 3.3))


def go_dark(L, f0, step=2.2, order=None):
    """The strings fail one after another, far end first, racing towards the lens."""
    for l in L: env.lamp_keys(l, [(0, 1.0)])
    for i, l in enumerate(sorted(L, key=order or (lambda q: -q["y"] + (1.5 if q["x"] > 0 else 0)))): env.die(l, int(f0 + i * step))


def all_off(L):
    for l in L: env.lamp_keys(l, [(0, 0.0)])


# --------------------------------------------------------------------------------------------- Hawaii
def S01(sc, a, b, pv, loop=False):
    """Hook. Night street; the burst flares over the road's end on 'nuke'; the lamps die towards us on 'kill'."""
    w, L = env.seafront(sc); n, k = F(CUE["nuke"]), F(CUE["kill"])
    sky_keys(w, dict(core=[(0, 0), (n, 0), (n + 2, 160), (n + 8, 130), (k, 46), (k + 22, 9), (b, 7)], burst_r=[(n, 0.006), (n + 3, 0.030), (n + 12, 0.042), (b, 0.055)], halo=[(0, 0), (n, 0), (n + 2, 2.4), (n + 14, 0.9), (k, 0.6), (k + 22, 0.16), (b, 0.14)],
                     flash=[(0, 0), (n, 0), (n + 2, 0.55), (n + 14, 0.08), (k + 10, 0.015), (b, 0.01)], shell=[(n + 8, 0), (n + 30, 0.7), (b, 0.9)], aurora=[(0, 0), (n + 20, 0), (b, 0.30)], aur_t=[(0, 0), (b, 1.0)]))
    env.burst_light([(0, 0), (n, 0), (n + 2, 3.2), (n + 14, 0.8), (k, 0.5), (k + 22, 0.13), (b, 0.12)])
    go_dark(L, k, 1.05)
    cam = lib.camera(sc, lens=27, fstop=8, focus=14); lib.key_cam_path(cam, a, b + 2, SEA_CAM[0], (-0.85, -2.3, 1.41), SEA_CAM[1], (-1.0, 13, 3.4), ease=lambda t: 0.35 * t + 0.65 * lib.smoother(t))


def S04(sc, a, b, pv):
    """Rooftop party: drinks and radio sharp, string lights soft; rack to the horizon."""
    w, ms, top = sets.rooftop(sc)
    cam = lib.camera(sc, lens=30, fstop=2.4, focus=1.3)
    lib.key_cam_path(cam, a, b + 2, (0.40, -0.66, top + 0.40), (0.02, -0.42, top + 0.27), (0.02, 0.9, top + 0.17), (0.0, 1.0, top + 0.20), roll0=math.radians(-2.5), roll1=math.radians(1))
    d = cam.data.dof
    for f, v in ((a, 1.18), (b - 30, 0.98), (b, 0.92)): d.focus_distance = v; d.keyframe_insert("focus_distance", frame=f)


def S05(sc, a, b, pv):
    """11 at night -> noon: the dome turns to daylight in three frames, then falls back."""
    w, L = env.seafront(sc); n = F(CUE["lit"])
    sky_keys(w, dict(core=[(a, 0), (n - 1, 0), (n + 2, 150), (b, 120)], burst_r=[(n - 1, 0.008), (n + 4, 0.036), (b, 0.044)], halo=[(a, 0), (n - 1, 0), (n + 2, 1.3), (b, 0.7)], flash=[(a, 0), (n - 1, 0), (n + 3, 1.15), (b - 10, 0.95), (b, 0.6)], stars=[(a, 0.6), (n - 1, 0.6), (n + 2, 0.0)]))
    env.burst_light([(a, 0.05), (n - 1, 0.05), (n + 3, 3.4), (b, 2.4)])     # 0.05: moonlight, so the beach isn't lost before the flash
    cam = lib.camera(sc, lens=24, fstop=8, focus=12); lib.key_cam_path(cam, a, b + 2, (-6.6, -2.6, 1.7), (-6.4, 0.6, 1.9), (-7.2, 14, 3.6), (-5.6, 16, 3.9), roll0=math.radians(2), roll1=math.radians(-1))


def S08(sc, a, b, pv):
    """Close under one lamp head: surge, stutter, dead filament. The burst's light stays on the enamel."""
    w, L = env.seafront(sc); n = F(CUE["died"])
    sky_keys(w, dict(core=[(a, 30)], burst_r=[(a, 0.055)], halo=[(a, 0.6)], flash=[(a, 0.09)], shell=[(a, 0.9)], aurora=[(a, 0.8)], aur_t=[(a, 1.2), (b, 1.7)])); env.burst_light([(a, 1.5)])
    h = [l for l in L if l["x"] < 0][1]; go_dark(L, n, 1.0, order=lambda q: (V3(q["head"]) - h["head"]).length)
    p = h["head"]; cam = lib.camera(sc, lens=62, fstop=2.8, focus=1.75); lib.key_cam_path(cam, a, b + 2, tuple(p + V3((0.75, -2.35, -0.85))), tuple(p + V3((0.55, -1.95, -0.70))), tuple(p + V3((0, 0, 0.02))), tuple(p + V3((0, 0, -0.03))), roll0=math.radians(-4), roll1=math.radians(-1))
    for f, v in ((a, 2.6), (b, 2.12)): cam.data.dof.focus_distance = v; cam.data.dof.keyframe_insert("focus_distance", frame=f)


def S09(sc, a, b, pv):
    """Alarm gong: hammer blur, the shell shivers, red light pulses."""
    hm, g, r = sets.alarm(sc); n = F(CUE["rang"]) - 6
    for f in range(a, b + 3):
        on = f >= n; hm.rotation_euler = (0, math.radians((-20, -4, -11)[(f - n) % 3] if on else -7), 0); hm.keyframe_insert("rotation_euler", frame=f)
        g.location = (0.0012 * math.sin(f * 2.4) * on, -0.055, 0.0010 * math.cos(f * 3.1) * on); g.keyframe_insert("location", frame=f)
        r.data.energy = 5 * (0.25 + (0.75 + 0.75 * math.sin((f - n) * 0.62)) * on); r.data.keyframe_insert("energy", frame=f)
    cam = lib.camera(sc, lens=48, fstop=4.0, focus=1.05); lib.key_cam_path(cam, a, b + 2, (0.42, -1.12, -0.34), (0.34, -1.06, -0.29), (0.0, -0.04, -0.075), (0.0, -0.04, -0.07), roll0=math.radians(5), roll1=math.radians(1))


def S10(sc, a, b, pv):
    """'...as far away as New Zealand': the red aurora over snowy mountains, doubled in a still lake."""
    w = sets.lake(sc)
    sky_keys(w, dict(core=[(a, 0)], burst_r=[(a, 0.006)], halo=[(a, 0)], aurora=[(a, 1.3), (b, 2.0)], aur_t=[(a, 3.0), (b, 4.6)], stars=[(a, 0.9)]))
    r = next(x for x in w.node_tree.nodes if x.type == "VALTORGB" and len(x.color_ramp.elements) == 4).color_ramp.elements   # the line says red
    for i, (p, c) in enumerate(((0.0, (0.55, 0.30, 0.22)), (0.09, (0.95, 0.22, 0.14)), (0.20, (1.0, 0.08, 0.09)), (0.85, (0.60, 0.015, 0.12)))): r[i].position = p; r[i].color = (*c, 1)
    cam = lib.camera(sc, lens=23, fstop=8, focus=12); cam.data.clip_end = 20000; lib.key_cam_path(cam, a, b + 2, (0.5, -3.4, 0.75), (0.1, 0.4, 1.05), (-0.6, 12, 2.0), (-0.3, 16, 3.6), roll0=math.radians(-2), roll1=math.radians(1))


def S14(sc, a, b, pv):
    """Loop: the same street, lamps lit, night: ends exactly on S01's first frame."""
    w, L = env.seafront(sc); e = b
    for l in L: env.lamp_keys(l, [(0, 1.0)])
    # run the sea and the palms so that frame b matches frame 0
    for o in list(bpy.data.objects) + list(bpy.data.materials):
        idb = o.node_tree if isinstance(o, bpy.types.Material) else o
        ad = idb.animation_data if idb else None
        if not ad or not ad.action: continue
        for ly in ad.action.layers:
            for st in ly.strips:
                for cb in st.channelbags:
                    for fc in cb.fcurves:
                        if "energy" in fc.data_path: continue
                        md = fc.modifiers.new("CYCLES") if o.name.startswith("fr") else None
                        for kp in fc.keyframe_points: kp.co.x += e; kp.handle_left.x += e; kp.handle_right.x += e
                        if o.name.startswith("sea") or o.name == "ocean": fc.extrapolation = "LINEAR"
    cam = lib.camera(sc, lens=27, fstop=8, focus=14); lib.key_cam_path(cam, a, b, (-1.25, -8.0, 1.2), SEA_CAM[0], (-1.6, 9, 2.9), SEA_CAM[1], ease=lambda t: 1 - (1 - t) ** 2.0 * (1 - 0.35 * t))


# --------------------------------------------------------------------------------------------- orbit
def S02(sc, a, b, pv):
    """The warhead coasts over the dark Pacific, slowly turning."""
    orbit.earth(stars=0.45); c = orbit.warhead(0.05); B = orbit.BURST; orbit.studio(B, 0.05, key=(-0.9, -0.5, 0.45))
    for f in (a, b + 2): t = (f - a) / (b - a); c.location = B + V3((0.012 * t, 0, 0.016 - 0.016 * t)); c.rotation_euler = (2.45, 0.42 + 0.10 * t, 0.5 * t); c.keyframe_insert("location", frame=f); c.keyframe_insert("rotation_euler", frame=f)
    cam = lib.camera(sc, lens=32); lib.key_cam_path(cam, a, b + 2, tuple(B + V3((0.13, -0.27, 0.075))), tuple(B + V3((0.08, -0.20, 0.045))), tuple(B + V3((0, 0, 0.0))), tuple(B + V3((0.004, 0, -0.008))), roll0=math.radians(-9), roll1=math.radians(-4))


def _burst(sc, a, b, f0, scale=1.0, lines=True, lk=1.0):
    a0 = min(a, f0 - 2)      # a burst already going at the cut must not start from black
    orbit.earth(stars=0.45); bt = orbit.burst(); fl, fm = orbit.field_lines(nl=620 if lines else 1); fl.hide_render = not lines
    for nm, r1, tau, g in (("core", 0.10, 5, 1.0), ("green", 0.62, 26, 1.0), ("red", 1.15, 48, 1.0)):
        o, m = bt[nm]
        for f in range(max(a, f0 - 1), b + 3, 2):
            t = max(0, f - f0); s = max(1e-3, r1 * scale * (1 - math.exp(-t / tau)) + 0.0006 * t); o.scale = (s,) * 3; o.keyframe_insert("scale", frame=f)
        key(m, "glow", [(a0, 0), (f0 - 1, 0), (f0 + 2, g), (b, g * (0.5 if nm == "core" else 0.95))]); key(m, "W", [(a, 0), (b, 0.8)])
    for f, v in ((a0, 0), (f0 - 1, 0), (f0 + 2, 5200), (f0 + 14, 1100), (b, 420)): bt["light"].energy = v * lk; bt["light"].keyframe_insert("energy", frame=f)
    key(fm, "glow", [(a0, 0), (f0 + 2, 0), (f0 + 10, 1.0), (b, 0.8)]); key(fm, "head", [(a0, 0.0), (f0 + 4, 0.0), (f0 + 34, 1.7), (b, 4.0)])


def S03(sc, a, b, pv):
    """'...where the space station flies': pull back along the limb; the cone is a glint 400 km up. (Counter overlay: 400 km)"""
    orbit.earth(stars=0.5); c = orbit.warhead(0.03); B = orbit.BURST; orbit.studio(B, 0.03, key=(-0.9, -0.5, 0.45), k=2.2); c.location = B; c.rotation_euler = (2.45, 0.42, 0.5)
    cam = lib.camera(sc, lens=30); lib.key_cam_path(cam, a, b + 2, tuple(B + V3((0.10, -0.26, 0.03))), tuple(B + V3((0.27, -0.78, 0.045))), tuple(B), tuple(B + V3((0, 0, -0.085))), roll0=math.radians(-4), roll1=math.radians(3))


def S06(sc, a, b, pv):
    """Silent burst from orbit: green ball, red shell, debris racing down the field lines."""
    _burst(sc, a, b, a - 4); cam = lib.camera(sc, lens=34); lib.key_cam_path(cam, a, b + 2, (3.6, -7.4, 13.3), (4.5, -9.6, 14.4), (0.1, 0.2, 10.5), (0.2, 0.5, 10.0), roll0=math.radians(6), roll1=math.radians(-2))


def S07(sc, a, b, pv):
    """The pulse: a pale ring sweeps over the sea from the burst and crosses Hawaii."""
    _burst(sc, a, b, a - 60, lines=False, lk=0.4); hit = F(CUE["hit"]); m_, nt, N, L, n, m, e = orbit._emis("ring", (0.55, 0.82, 1.0))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=256, ring_count=128, radius=orbit.R * 1.004); o = bpy.context.object; o.visible_shadow = False; o.visible_diffuse = False
    P = n("ShaderNodeVectorMath", {"operation": "NORMALIZE"}, _0=n("ShaderNodeNewGeometry").outputs["Position"]).outputs[0]; an = m("ARCCOSINE", n("ShaderNodeSeparateXYZ", _0=P).outputs[2]); d = m("SUBTRACT", env.val(nt, "r", 0.0), an)
    pr = m("ADD", m("EXPONENT", m("MULTIPLY", m("POWER", m("DIVIDE", d, 0.0018), 2.0), -1.0)), m("MULTIPLY", m("MULTIPLY", m("GREATER_THAN", d, 0.0), m("EXPONENT", m("MULTIPLY", d, -26.0))), 0.22))
    L.new(m("MULTIPLY", m("MULTIPLY", pr, nt.nodes["glow"].outputs[0]), 0.55), e.inputs["Strength"]); ad = n("ShaderNodeAddShader"); L.new(e.outputs[0], ad.inputs[0]); L.new(n("ShaderNodeBsdfTransparent").outputs[0], ad.inputs[1]); L.new(ad.outputs[0], n("ShaderNodeOutputMaterial").inputs[0]); o.data.materials.append(m_)
    HI = 1330 / 6371.0; key(m_, "glow", [(a, 1.0)]); key(m_, "r", [(a, 0.02), (hit, HI), (b + 2, HI * 1.75)]); env.linear(m_.node_tree)
    # Honolulu, placed on the globe by latitude and longitude so it sits on the island
    la0, lo0, la, lo = map(math.radians, (orbit.LAT, orbit.LON, 21.31, -157.86)); P_ = V3((math.cos(la) * math.cos(lo), math.cos(la) * math.sin(lo), math.sin(la)))
    up = V3((math.cos(la0) * math.cos(lo0), math.cos(la0) * math.sin(lo0), math.sin(la0))); no = V3((-math.sin(la0) * math.cos(lo0), -math.sin(la0) * math.sin(lo0), math.cos(la0))); ea = no.cross(up)
    q = V3((P_.dot(ea), P_.dot(no), P_.dot(up))) * orbit.R * 1.0012
    ci, nt2, _, L2, n2, m2, e2 = orbit._emis("city", (1.0, 0.62, 0.28), 34.0); ad2 = n2("ShaderNodeAddShader"); L2.new(e2.outputs[0], ad2.inputs[0]); L2.new(n2("ShaderNodeBsdfTransparent").outputs[0], ad2.inputs[1]); L2.new(ad2.outputs[0], n2("ShaderNodeOutputMaterial").inputs[0]); import random; r = random.Random(4)
    for i in range(110):                                     # a string of towns along the coast; invisible once dead
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=r.uniform(0.0009, 0.0024), location=q + V3((r.gauss(0, 0.030), r.gauss(0, 0.016), 0))); o_ = bpy.context.object; o_.data.materials.append(ci); o_.visible_glossy = False
    key(ci, "glow", [(a, 1.0), (hit, 1.0), (hit + 2, 1.7), (hit + 4, 0.2), (hit + 7, 0.6), (hit + 10, 0.08), (hit + 16, 0.0)])
    # Hawaii stays above the captions and clear of the app buttons
    cam = lib.camera(sc, lens=24); lib.key_cam_path(cam, a, b + 2, tuple(q + V3((1.75, 0.72, 0.80))), tuple(q + V3((1.42, 0.55, 0.69))), tuple(q + V3((-0.52, -0.23, 0.05))), tuple(q + V3((-0.13, -0.06, 0.0))), roll0=math.radians(5), roll1=math.radians(0))


def S11(sc, a, b, pv):
    """The belt wraps the planet: it spreads round in longitude as the camera arcs."""
    orbit.earth(stars=0.5); o, m = orbit.belt(); key(m, "glow", [(a, 0.45), (a + 20, 0.60)]); key(m, "spread", [(a, 0.7), (F(CUE["wrapped"]), 1.5), (b - 14, 3.7)]); key(m, "W", [(a, 0), (b, 0.7)])
    cam = lib.camera(sc, lens=36); lib.key_cam_path(cam, a, b + 2, (13, -22, 51), (32, -27, 63), (0, 0, 1.0), (0, 0, 0), roll0=math.radians(-10), roll1=math.radians(6))


def S12(sc, a, b, pv):
    """Telstar drifts through the belt; its solar cells brown and go dull one by one on 'damaged'."""
    orbit.earth(stars=0.45); r, c = orbit.telstar(0.06); p = V3((0, -2.0, 11.6)); orbit.studio(p, 0.06, key=(-0.8, -0.8, 0.5), k=1.25)
    for f in (a, b + 2): r.location = p; r.rotation_euler = (0.38, 0.22, 0.3 + 0.55 * (f - a) / (b - a)); r.keyframe_insert("rotation_euler", frame=f)
    n = F(CUE["damaged"]); key(c, "dead", [(a, 0.0), (n, 0.0), (b, 0.62)])
    cam = lib.camera(sc, lens=36); lib.key_cam_path(cam, a, b + 2, tuple(p + V3((0.19, -0.44, 0.066))), tuple(p + V3((0.09, -0.40, 0.040))), tuple(p + V3((0, 0, 0.008))), tuple(p + V3((0, 0, 0.010))), roll0=math.radians(8), roll1=math.radians(1))


def S13(sc, a, b, pv):
    """Today: 16,183 motes, one per active satellite in low orbit (enlarged so they can be seen)."""
    orbit.earth(sun=3.2, stars=0.4); orbit.swarm(size=0.013)
    cam = lib.camera(sc, lens=36); lib.key_cam_path(cam, a, b + 2, (3, -8, 14.5), (13, -28, 43), (0, 1, 9.5), (0, 0, 0), roll0=math.radians(-6), roll1=math.radians(3))


SAMPLES = {"S04": 128, "S11": 96}


def main():
    args = sys.argv[sys.argv.index("--") + 1:]; shot, out = args[0], args[1]; pv = "preview" in args; kw = dict(x.split("=") for x in args[2:] if "=" in x)
    sc = lib.reset(); base(sc, pv); a, b = rng(shot); globals()[shot](sc, a, b - 1, pv)
    if not pv: sc.cycles.samples = int(kw.get("samples", SAMPLES.get(shot, 64)))
    elif "samples" in kw: sc.cycles.samples = int(kw["samples"])
    sc.render.resolution_percentage = int(kw.get("pct", 100)); os.makedirs(out, exist_ok=True); sc.frame_start, sc.frame_end = a, b - 1
    if "still" in kw:
        for f in map(int, kw["still"].split("+")): sc.frame_set(f); sc.render.filepath = os.path.join(out, f"{shot}_{f:04d}.jpg"); bpy.ops.render.render(write_still=True)
        return
    sc.frame_step = int(kw.get("every", 1)); sc.render.filepath = os.path.join(out, f"{shot}_"); bpy.ops.render.render(animation=True)


if __name__ == "__main__": main()
