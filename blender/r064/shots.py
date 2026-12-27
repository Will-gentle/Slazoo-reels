"""Reel 064 shots: "Your arms can't think. An octopus's 8 can."

Usage: blender -b -P shots.py -- <shot> <out_dir> [preview] [pct=N] [every=N] [still=FRAME]
Each shot builds the shared underwater set, then its own camera, octopus animation and material keys.
The octopus is rebuilt every frame (and subframe, for motion blur) by a frame_change_pre handler.
Times (T) are seconds on the reel timeline, set from words.json.
"""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE)); sys.path.insert(0, HERE)
import bpy
import numpy as np
import lib, env, octo

FPS = 30
T = {  # shot start/end seconds on the reel timeline (words.json after tightening: 39.3 s)
    "S01": (0.0, 1.70), "S02": (1.70, 3.65), "S03": (3.65, 5.88), "S04": (5.88, 7.42), "S05": (7.42, 10.05),
    "S06": (10.05, 13.55), "S07": (13.55, 16.62), "S08": (16.62, 20.85), "S09": (20.85, 23.80), "S10": (23.80, 25.97),
    "S11": (25.97, 27.60), "S12": (27.60, 31.50), "S13": (31.50, 33.50), "S14": (33.50, 34.72), "S15": (34.72, 39.02),
    "S16": (39.02, 39.80),
}
F = lambda s: int(round(s * FPS))
def rng(k):
    a, b = T[k]; return F(a), F(b) + 1
SHELL = (0.74, -0.42, 0.0)
OCTO = (0.0, 0.0, 0.0)


def smooth(x):
    x = max(0.0, min(1.0, x)); return x * x * x * (x * (6 * x - 15) + 10)


def ramp(f, a, b):
    return smooth((f - a) / max(1e-6, b - a))


# --------------------------------------------------------------------------------- shared set
def build(sc, preview, snow_center=(0.0, 0.0, 0.8), snow_size=(4.0, 4.0, 1.8), grass=1500, kelp=True, surface=True):
    lib.setup_render(sc, samples=48, preview=preview)
    cy = sc.cycles
    cy.volume_step_rate = 2.0 if not preview else 4.0
    cy.volume_max_steps = 256
    cy.volume_bounces = 1
    cy.use_light_tree = True
    sc.render.fps = FPS
    env.world(sc)
    env.sand()
    FAST = os.environ.get("VOL", "1") == "0"
    if FAST:
        env.mist(sc, start=0.4, depth=6.0); env.god_rays(n=9)
    else:
        env.water_volume()
    cs = env.caustic_spot(target=(0.2, 0, 0))
    if FAST: cs.data.energy *= 0.62; cs.data.color = (0.9, 1.0, 0.95)
    if surface: env.water_surface()
    env.rocks([(-0.95, 0.75, 0.55, 0.55), (0.9, 1.25, 0.42, 0.6), (-2.2, 2.6, 0.95, 0.5), (2.4, 3.2, 0.8, 0.55), (-0.3, 1.6, 0.3, 0.6)])
    env.shell(SHELL, 0.075, 0.7)
    env.shell((-0.75, -0.9, 0.0), 0.05, 2.1, name="shell2")
    env.seagrass(exclude=[(0, 0, 1.25), (SHELL[0], SHELL[1], 0.25), (1.1, -1.6, 0.75)], count=grass)
    if kelp: env.kelp()
    env.marine_snow(center=snow_center, size=snow_size, count=2600 if not preview else 900)
    mats = dict(skin=env.skin_material(), sucker=env.sucker_material(), cords=env.neural_material("cords"),
                ring=env.neural_material("ring", (1.0, 0.72, 0.25)), brain=env.brain_material(), eye=env.eye_material())
    o = octo.Octopus(mats["skin"], mats["sucker"], mats["cords"], mats["brain"], mats["eye"], loc=OCTO)
    o.ring.data.materials.clear(); o.ring.data.materials.append(mats["ring"])
    env.compositor(sc, fog=(0.03, 0.22, 0.26) if FAST else None)
    return o, mats


def drive(o, posefn):
    """Register a handler that sets the pose for each (sub)frame and rebuilds the octopus."""
    def h(scene, *a):
        f = scene.frame_current + scene.frame_subframe
        o.pose.t = f / FPS
        posefn(o.pose, f)
        o.update()
    bpy.app.handlers.frame_change_pre.clear()
    bpy.app.handlers.frame_change_pre.append(h)
    h(bpy.context.scene)


def focus_keys(cam, keys):
    """keys: [(frame, distance)] for a rack focus."""
    for f, d in keys:
        cam.data.dof.focus_distance = d; cam.data.dof.keyframe_insert("focus_distance", frame=f)


def key(m, name, pts):
    for f, v in pts: env.keyval(m, name, f, v)


def lid(o, f, closed):
    for e in o.eyes:
        if "sgn" in e:
            sg = e["sgn"]
            e.rotation_euler = (math.radians(-95 * closed) * 0 + 0, math.radians(-10 + 95 * closed), math.radians(sg * 70))
            e.keyframe_insert("rotation_euler", frame=f)


def dim(pts):
    """Key the sun (caustic spot) strength: X-ray moments go dark so the nerves are the light."""
    l = bpy.data.objects["caustic_sun"].data
    e0 = l["e0"] if "e0" in l else l.energy
    l["e0"] = e0
    for f, k in pts:
        l.energy = e0 * k; l.keyframe_insert("energy", frame=f)


def idle(p, f, wave=1.0):
    p.wave = wave; p.curl = 1.0; p.spread = 1.0


# ------------------------------------------------------------------------------------- shots
def track_focus(sc, cam, o, a, b, arm, pick):
    """Key focus_distance each frame on the real arm: pick(depths, xs, ys) -> depth to hold sharp (xs, ys = -1..1 in frame)."""
    last = cam.data.dof.focus_distance
    for f in range(a, b + 3):
        sc.frame_set(f)
        mw = cam.matrix_world; R = np.array(mw.to_3x3()); loc = np.array(mw.translation)
        c = (octo.centreline(o.pose, arm)[1] - loc) @ R
        d = np.maximum(-c[:, 2], 1e-6); k = cam.data.lens / 18.0
        last = pick(d, c[:, 0] / d * k * 16 / 9, c[:, 1] / d * k) or last
        cam.data.dof.focus_distance = last; cam.data.dof.keyframe_insert("focus_distance", frame=f)
    sc.frame_set(a)


def S01(sc, a, b, preview):
    o, m = build(sc, preview, snow_center=(0.4, -1.4, 0.7), snow_size=(3.5, 3.5, 1.6))
    cam = lib.camera(sc, lens=30, fstop=3.2, focus=2.4)
    lib.key_cam_path(cam, a, b + 2, (1.25, -1.85, 0.3), (0.95, -1.4, 0.32), (0.0, 0.1, 0.2), (0.0, 0.08, 0.17))
    focus_keys(cam, [(a, 2.2), (b + 2, 1.7)])
    def pose(p, f):
        idle(p, f); p.lift[:] = 0.0
        p.lift[2] = 0.5 * ramp(f, a, b) ; p.lift[3] = 0.35 * ramp(f, a + 10, b)
    drive(o, pose)


def S02(sc, a, b, preview):
    o, m = build(sc, preview, snow_center=(0.7, -0.9, 0.5), snow_size=(2.5, 2.5, 1.2))
    cam = lib.camera(sc, lens=35, fstop=3.2, focus=0.95)
    lib.key_cam_path(cam, a, b + 2, (0.78, -0.62, 0.22), (0.68, -0.55, 0.24), (0.0, 0.0, 0.17), (0.0, 0.02, 0.2), roll0=math.radians(-3), roll1=math.radians(1))
    def pose(p, f):
        idle(p, f, 0.8)
        for i in range(8):
            p.lift[i] = 0.62 * ramp(f, a + i * 2, a + i * 2 + 28) * (0.55 + 0.45 * math.sin(i * 2.1 + 0.6))
        p.curl = 1.0 + 0.3 * ramp(f, a, b)
    drive(o, pose)


def S03(sc, a, b, preview):
    o, m = build(sc, preview, snow_center=(0.5, -0.4, 0.4), snow_size=(1.6, 1.6, 0.9), grass=900)
    cam = lib.camera(sc, lens=50, fstop=4.5, focus=1.05)
    lib.key_cam_path(cam, a, b + 2, (0.95, -0.55, 0.34), (0.82, -0.47, 0.31), (-0.03, 0.0, 0.18), (-0.02, 0.0, 0.17))
    x0 = F(4.42)   # "brain"
    dim([(a, 1.0), (x0, 1.0), (x0 + 16, 0.18)])
    for mm in (m["skin"], m["sucker"]): key(mm, "xray", [(a, 0.0), (x0, 0.0), (x0 + 16, 0.92)])
    key(m["brain"], "glow", [(a, 0.0), (x0 + 6, 0.0), (x0 + 22, 1.0)])
    key(m["cords"], "glow", [(a, 0.0), (b, 0.0)])
    def pose(p, f): idle(p, f, 0.6)
    drive(o, pose)


def S04(sc, a, b, preview):
    o, m = build(sc, preview, snow_center=(0.6, -1.0, 0.6), snow_size=(3.0, 3.0, 1.5))
    cam = lib.camera(sc, lens=28, fstop=4.0, focus=1.6)
    lib.key_cam_path(cam, a, b + 2, (0.6, -0.55, 0.42), (1.25, -1.25, 0.95), (0.0, 0.0, 0.15), (0.05, 0.1, 0.05))
    focus_keys(cam, [(a, 0.8), (b + 2, 1.75)])
    dim([(a, 0.18)])
    for mm in (m["skin"], m["sucker"]): key(mm, "xray", [(a, 0.92), (b, 0.92)])
    key(m["brain"], "glow", [(a, 1.0), (a + 10, 0.35)])
    key(m["cords"], "glow", [(a, 0.0), (F(6.2), 0.0), (F(6.55), 1.0)])   # lights on "arms"
    key(m["cords"], "phase", [(a, 0.0), (b + 2, -2.5)])
    def pose(p, f): idle(p, f, 0.8)
    drive(o, pose)


def S05(sc, a, b, preview):
    """Fly along one glowing nerve cord inside a translucent arm (macro)."""
    o, m = build(sc, preview, snow_center=(0.5, -0.1, 0.2), snow_size=(1.4, 1.4, 0.6), grass=900)
    dim([(a, 0.18)])
    for mm in (m["skin"], m["sucker"]): key(mm, "xray", [(a, 0.95)])
    key(m["brain"], "glow", [(a, 0.25)])
    key(m["cords"], "glow", [(a, 1.0)]); key(m["cords"], "phase", [(a, 0.0), (b + 2, -3.0)])
    def pose(p, f): idle(p, f, 0.35); p.curl = 0.5
    drive(o, pose)
    # camera rides just above arm 7, looking along it toward the tip
    s0, p0, _ = octo.centreline(o.pose, 7)
    path = [p0[int(k)] for k in np.linspace(8, 70, 8)]
    cam = lib.camera(sc, lens=24, fstop=5.6, focus=0.3)
    up = np.array([0, 0, 0.055])
    lib.key_cam_path(cam, a, b + 2, tuple(path[0] + up - (path[1] - path[0]) * 0.8), tuple(path[4] + up), tuple(path[3]), tuple(path[7]))
    # hold the nerve sharp a third of the way up its visible run (it was focused 12 cm away: ~100 px of blur)
    def pick(d, x, y):
        on = np.flatnonzero((d > 0.05) & (abs(x) < 1) & (abs(y) < 1))
        return float(np.percentile(d[on], 35)) if len(on) else None
    track_focus(sc, cam, o, a, b, 7, pick)


def S06(sc, a, b, preview):
    """Top-down X-ray: 8 glowing cords radiate from the crown; pulses stream outward."""
    o, m = build(sc, preview, snow_center=(0.0, 0.0, 1.2), snow_size=(3, 3, 1.4), kelp=False)
    cam = lib.camera(sc, lens=32, fstop=8.0, focus=2.2)
    lib.key_cam_path(cam, a, b + 2, (0.05, -0.12, 2.15), (0.04, -0.1, 1.85), (0.0, 0.0, 0.0), (0.0, 0.0, 0.0), roll0=0.0, roll1=math.radians(-12))
    dim([(a, 0.18)])
    for mm in (m["skin"], m["sucker"]): key(mm, "xray", [(a, 0.95)])
    key(m["brain"], "glow", [(a, 0.3)]); key(m["cords"], "glow", [(a, 1.2)])
    key(m["cords"], "phase", [(a, 0.0), (b + 2, -4.0)]); key(m["ring"], "glow", [(a, 0.4)])
    def pose(p, f): idle(p, f, 0.5); p.curl = 0.6; p.clear = 0.02
    drive(o, pose)


def S07(sc, a, b, preview):
    """Macro over a coiled arm tip: on the curl the two sucker rows face up at the camera; it tracks along them."""
    o, m = build(sc, preview, snow_center=(0.9, 0.2, 0.5), snow_size=(1.2, 1.2, 0.8), grass=900)
    def pose(p, f):
        idle(p, f, 0.2); p.lift[:] = 0.0
        p.lift[7] = 0.35; p.curl = 1.55
    drive(o, pose)
    s0, p0, _ = octo.centreline(o.pose, 7)
    t, n, bn = octo.frames(p0)
    k0, k1 = 92, 106    # on the coiled tip the oral side (n) faces out and up
    cam = lib.camera(sc, lens=50, fstop=14.0, focus=0.155)
    off = lambda k: p0[k] + n[k] * 0.15 + np.array([0, 0, 0.03]) - t[k] * 0.03
    lib.key_cam_path(cam, a, b + 2, tuple(off(k0)), tuple(off(k1)), tuple(p0[k0]), tuple(p0[min(k1, 108)]))
    def pick(d, x, y):      # the nearest on-screen part of the coiled tip, minus the sucker height
        on = np.flatnonzero((np.arange(len(d)) > 84) & (d > 0.05) & (abs(x) < 1) & (abs(y) < 0.7))
        return float(d[on].min()) - 0.005 if len(on) else None
    track_focus(sc, cam, o, a, b, 7, pick)


def S08(sc, a, b, preview):
    """An arm tip reaches the shell; only the suckers touching it light up ('taste')."""
    o, m = build(sc, preview, snow_center=(0.75, -0.6, 0.25), snow_size=(1.2, 1.2, 0.6), grass=900)
    sx, sy, _ = SHELL
    cam = lib.camera(sc, lens=55, fstop=3.2, focus=0.42)
    lib.key_cam_path(cam, a, b + 2, (sx + 0.22, sy - 0.33, 0.14), (sx + 0.17, sy - 0.27, 0.12), (sx - 0.005, sy + 0.055, 0.012), (sx + 0.0, sy + 0.05, 0.01))
    t0 = F(18.3)   # "touches"
    key(m["sucker"], "taste", [(a, 0.0), (t0 - 2, 0.0), (t0 + 4, 1.0), (t0 + 30, 0.55), (b, 0.45)])
    def pose(p, f):
        idle(p, f, 0.3)
        p.reach_arm = 0; p.reach_target = (sx, sy, 0.03)
        p.reach_bend = 0.85 + 0.25 * ramp(f, a, t0); p.reach_grab = 0.35 * ramp(f, t0, b)
        p.touch = (sx, sy, 0.02); p.touch_r = 0.09; p.clear = 0.03
    drive(o, pose)
    cam.data.dof.aperture_fstop = 5.0
    def pick(d, x, y):      # hold the suckers on the shell sharp as the camera moves in
        near = np.argsort(np.linalg.norm(octo.centreline(o.pose, 0)[1] - np.array([sx, sy, 0.03]), axis=1))[:6]
        return float(d[near].mean()) - 0.005
    track_focus(sc, cam, o, a, b, 0, pick)


def _reach_cam(o):
    """Camera perpendicular to arm 0's line to the shell, so the travelling bend reads in profile."""
    th = (0.5) * 2 * math.pi / 8
    base = np.array([octo.BASE_RING * math.cos(th), octo.BASE_RING * math.sin(th), 0.0])
    tgt = np.array(SHELL)
    mid = (base + tgt) / 2; d = tgt - base; d /= np.linalg.norm(d)
    side = np.array([-d[1], d[0], 0.0])
    if side[1] > 0: side = -side            # look from the -y side (where the light falls)
    return mid, side, d


def S09(sc, a, b, preview):
    """The octopus eyes the shell; the reach begins (a bend forms at the base of the arm)."""
    o, m = build(sc, preview, snow_center=(0.6, -1.0, 0.5), snow_size=(2.5, 2.5, 1.2))
    mid, side, d = _reach_cam(o)
    sh = np.array(SHELL)
    # over the octopus's shoulder toward the shell: head soft in the foreground, shell sharp beyond
    cam = lib.camera(sc, lens=34, fstop=4.0, focus=1.6)
    c0 = -d * 0.7 + side * 0.55 + np.array([0, 0, 0.5]); c1 = -d * 0.62 + side * 0.5 + np.array([0, 0, 0.46])
    lib.key_cam_path(cam, a, b + 2, tuple(c0), tuple(c1), tuple(sh + np.array([0, 0, 0.02])), tuple(sh + np.array([0, 0, 0.03])))
    sx, sy, _ = SHELL
    def pose(p, f):
        idle(p, f, 0.5)
        p.reach_arm = 0; p.reach_target = (sx, sy, 0.03)
        p.reach_bend = 0.28 * ramp(f, a + 10, b + 2)
    drive(o, pose)


def S10(sc, a, b, preview):
    """Side view of the reach: a bend travels from base to tip, unrolling the arm onto the shell (Sumbre 2001)."""
    o, m = build(sc, preview, snow_center=(0.4, -1.0, 0.4), snow_size=(2.2, 2.2, 1.0))
    mid, side, d = _reach_cam(o)
    sh = np.array(SHELL)
    # from just beyond the shell, looking back: the arm unrolls toward the lens and lands on the shell in the foreground
    cam = lib.camera(sc, lens=30, fstop=4.0, focus=0.5)
    c0 = sh + d * 0.42 + side * 0.18 + np.array([0, 0, 0.2]); c1 = sh + d * 0.36 + side * 0.15 + np.array([0, 0, 0.16])
    lib.key_cam_path(cam, a, b + 2, tuple(c0), tuple(c1), tuple(sh - d * 0.35 + np.array([0, 0, 0.08])), tuple(sh - d * 0.2 + np.array([0, 0, 0.03])))
    focus_keys(cam, [(a, 0.85), (b + 2, 0.48)])
    sx, sy, _ = SHELL
    def pose(p, f):
        idle(p, f, 0.4)
        p.reach_arm = 0; p.reach_target = (sx, sy, 0.03)
        p.reach_bend = 0.28 + 0.8 * ramp(f, a, a + int(0.72 * (b - a)))
        p.reach_grab = ramp(f, a + int(0.68 * (b - a)), b)
    drive(o, pose)


def S11(sc, a, b, preview):
    o, m = build(sc, preview, snow_center=(0.0, 0.0, 1.2), snow_size=(3, 3, 1.4), kelp=False)
    cam = lib.camera(sc, lens=30, fstop=8.0, focus=2.0)
    lib.key_cam_path(cam, a, b + 2, (0.3, -0.5, 1.9), (0.2, -0.35, 1.7), (0.0, 0.0, 0.0), (0.0, 0.0, 0.0), roll0=math.radians(10), roll1=math.radians(0))
    dim([(a, 0.18)])
    for mm in (m["skin"], m["sucker"]): key(mm, "xray", [(a, 0.95)])
    key(m["cords"], "glow", [(a, 0.9)]); key(m["cords"], "phase", [(a, 0.0), (b + 2, 3.0)])   # pulses run inward
    key(m["ring"], "glow", [(a, 0.6), (b, 1.4)]); key(m["ring"], "phase", [(a, 0.0), (b + 2, 4.0)])
    key(m["brain"], "glow", [(a, 0.05)])
    def pose(p, f): idle(p, f, 0.9); p.clear = 0.02
    drive(o, pose)


def S12(sc, a, b, preview):
    """Close top-down on the crown: the nerve ring glows, pulses run round it; the brain above stays dark."""
    o, m = build(sc, preview, snow_center=(0.0, 0.0, 0.6), snow_size=(1.2, 1.2, 0.6), kelp=False, grass=900)
    cam = lib.camera(sc, lens=45, fstop=4.0, focus=0.6)
    lib.key_cam_path(cam, a, b + 2, (0.16, -0.32, 0.95), (0.1, -0.22, 0.82), (0.0, 0.0, 0.07), (0.0, 0.0, 0.07), roll0=math.radians(-6), roll1=math.radians(8))
    dim([(a, 0.18)])
    for mm in (m["skin"], m["sucker"]): key(mm, "xray", [(a, 0.97)])
    key(m["ring"], "glow", [(a, 0.3), (a + 12, 2.2)]); key(m["ring"], "phase", [(a, 0.0), (b + 2, 6.0)])
    key(m["cords"], "glow", [(a, 0.35)]); key(m["cords"], "phase", [(a, 0.0), (b + 2, 3.0)])
    key(m["brain"], "glow", [(a, 0.0)])
    def pose(p, f): idle(p, f, 0.6); p.clear = 0.02
    drive(o, pose)


def S13(sc, a, b, preview):
    """A shaft of light slides across a raised arm; where it lands the chromatophores flush."""
    o, m = build(sc, preview, snow_center=(0.6, -0.8, 0.5), snow_size=(2.0, 2.0, 1.2))
    # a narrow beam (volumetric shaft) that sweeps across the arm
    l = bpy.data.lights.new("beam", "SPOT"); l.energy = 9000; l.spot_size = math.radians(9); l.spot_blend = 0.4; l.color = (1.0, 0.95, 0.82)
    l.shadow_soft_size = 0.05
    bo = bpy.data.objects.new("beam", l); sc.collection.objects.link(bo)
    for f, x in ((a, 0.2), (b, 0.75)):
        bo.location = (x, -0.6, 5.5); lib.look_at(bo, (x * 0.8, -0.35, 0.1)); bo.keyframe_insert("location", frame=f); bo.keyframe_insert("rotation_euler", frame=f)
    cam = lib.camera(sc, lens=42, fstop=3.5, focus=0.9)
    lib.key_cam_path(cam, a, b + 2, (0.95, -1.05, 0.3), (0.85, -0.95, 0.26), (0.35, -0.3, 0.15), (0.45, -0.32, 0.12))
    key(m["skin"], "flush", [(a, 0.0), (F(32.5), 0.0), (b, 1.0)])   # flushes on "light"
    def pose(p, f):
        idle(p, f, 0.5); p.lift[:] = 0.0; p.lift[0] = 0.7; p.lift[7] = 0.4
    drive(o, pose)


def S14(sc, a, b, preview):
    """Close on the eye: the lid closes; the skin keeps flushing in the light."""
    o, m = build(sc, preview, snow_center=(-0.4, 0.6, 0.4), snow_size=(1, 1, 0.6), grass=900)
    cam = lib.camera(sc, lens=70, fstop=4.0, focus=0.4)
    lib.key_cam_path(cam, a, b + 2, (0.36, -0.36, 0.26), (0.32, -0.32, 0.24), (0.06, -0.08, 0.19), (0.06, -0.08, 0.19))
    key(m["skin"], "flush", [(a, 0.6), (a + 12, 1.0), (b - 6, 0.5), (b, 0.9)])
    c0 = F(33.95)  # between "eyes" and "needed": the pupil reads first
    lid(o, a, 0.0); lid(o, c0, 0.0); lid(o, c0 + 9, 1.0)
    def pose(p, f): idle(p, f, 0.5)
    drive(o, pose)


def S15(sc, a, b, preview):
    """The octopus inks and jets away: a smoke-sim ink cloud bursts toward the camera."""
    o, m = build(sc, preview, snow_center=(0.6, -1.0, 0.6), snow_size=(3, 3, 1.4))
    cam = lib.camera(sc, lens=30, fstop=4.0, focus=1.4)
    lib.key_cam_path(cam, a, b + 2, (1.15, -1.3, 0.38), (1.0, -1.15, 0.36), (0.0, 0.0, 0.15), (-0.1, 0.1, 0.3))
    # small impact shake when the ink fires
    i0 = F(35.62)  # "scientists"
    for k in range(10):
        f = i0 + k
        sc.frame_set(f)
        cam.location.x += 0.006 * (-1) ** k * (1 - k / 10); cam.location.z += 0.004 * (-1) ** (k + 1) * (1 - k / 10)
        cam.keyframe_insert("location", frame=f)
    if os.environ.get("INK", "proc") == "manta" and not preview:
        ink(sc, a, b, i0, preview)
    else:
        ink_proc(sc, a, b, i0)
    # jet: pitch head-first and shoot up and away (+y), arms streaming behind
    r = o.root
    for f in range(a, b + 3):
        g = ramp(f, i0 + 4, i0 + 30); h = ramp(f, i0 + 4, b + 2)
        r.location = (0.0 - 0.15 * h, 0.0 + 1.6 * h ** 1.4, 0.0 + 0.55 * h)
        r.rotation_euler = (math.radians(-70 * g), 0, math.radians(-15 * g))
        r.keyframe_insert("location", frame=f); r.keyframe_insert("rotation_euler", frame=f)
    def pose(p, f):
        idle(p, f, 0.9)
        g = ramp(f, i0, i0 + 14)
        p.spread = 1.0 - 1.0 * g; p.curl = 1.0 - 0.8 * g; p.wave = 0.9 + 0.6 * g
    drive(o, pose)


def ink(sc, a, b, i0, preview):
    """Mantaflow gas sim: an inflow under the mantle fires for ~0.4 s, ink billows and drifts."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.15, -0.3, 0.6)); dom = bpy.context.object; dom.name = "ink_domain"
    dom.scale = (1.6, 1.6, 1.2)
    md = dom.modifiers.new("fluid", "FLUID"); md.fluid_type = "DOMAIN"
    ds = md.domain_settings; ds.domain_type = "GAS"; ds.resolution_max = 64 if preview else 160
    ds.use_adaptive_domain = False; ds.cache_type = "ALL"; ds.cache_frame_start = i0 - 2; ds.cache_frame_end = b + 2
    ds.cache_directory = os.path.join(bpy.app.tempdir or "/tmp", "ink_cache")
    ds.use_noise = not preview
    if not preview: ds.noise_scale = 2
    ds.vorticity = 0.25; ds.alpha = -0.2; ds.beta = 0.4  # ink is slightly heavier than the water
    ds.use_dissolve_smoke = True; ds.dissolve_speed = 160
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.05, location=(0.12, -0.05, 0.12)); src = bpy.context.object; src.name = "ink_src"
    ms = src.modifiers.new("fluid", "FLUID"); ms.fluid_type = "FLOW"
    fs = ms.flow_settings; fs.flow_type = "SMOKE"; fs.flow_behavior = "INFLOW"; fs.smoke_color = (0.02, 0.01, 0.015)
    fs.use_initial_velocity = True; fs.velocity_coord = (1.0, -1.6, 0.6); fs.density = 1.0
    fs.surface_distance = 1.0
    src.hide_render = True
    for f, on in ((i0 - 1, 0.0), (i0, 1.0), (i0 + 12, 1.0), (i0 + 13, 0.0)):
        fs.density = on; fs.keyframe_insert("density", frame=f)
    m, nt = env.mat("ink")
    nt.nodes.remove(nt.nodes["Principled BSDF"])
    pv = nt.nodes.new("ShaderNodeVolumePrincipled")
    pv.inputs["Color"].default_value = (0.03, 0.02, 0.025, 1); pv.inputs["Density"].default_value = 18.0
    pv.inputs["Absorption Color"].default_value = (0.05, 0.03, 0.04, 1)
    at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_name = "density"
    nt.links.new(at.outputs["Fac"], pv.inputs["Density"])
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; mul.inputs[1].default_value = 22.0
    nt.links.new(at.outputs["Fac"], mul.inputs[0]); nt.links.new(mul.outputs[0], pv.inputs["Density"])
    nt.links.new(pv.outputs[0], nt.nodes["Material Output"].inputs["Volume"])
    dom.data.materials.append(m)
    sc.frame_set(i0 - 2)
    with bpy.context.temp_override(object=dom, active_object=dom, selected_objects=[dom]):
        bpy.ops.fluid.bake_all()


def ink_proc(sc, a, b, i0):
    """Procedural ink: a volume whose density is billowing 4D noise inside an expanding, drifting blob."""
    # one volume only: overlapping volumes crashed CUDA (integrator_shade_volume), so the ink is added into the
    # water volume's own shader when it exists; otherwise (fast mode) it gets its own box
    wv = bpy.data.objects.get("water_volume")
    if wv is not None:
        m = wv.data.materials[0]; nt = m.node_tree
    else:
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0.35, -0.45, 0.35)); v = bpy.context.object; v.name = "ink_vol"
        v.scale = (1.4, 1.4, 1.0)
        m, nt = env.mat("ink_p")
        nt.nodes.remove(nt.nodes["Principled BSDF"])
    N = nt.nodes; L = nt.links
    tc = N.new("ShaderNodeTexCoord")
    # blob centre moves from the siphon toward the camera; radius grows
    cen = N.new("ShaderNodeCombineXYZ"); rad = env.value(nt, "rad", 0.0)
    cx, cy, cz = env.value(nt, "cx", 0.1), env.value(nt, "cy", -0.05), env.value(nt, "cz", 0.12)
    L.new(cx.outputs[0], cen.inputs[0]); L.new(cy.outputs[0], cen.inputs[1]); L.new(cz.outputs[0], cen.inputs[2])
    w = env.value(nt, "W", 0.0)
    nz = N.new("ShaderNodeTexNoise"); nz.noise_dimensions = "4D"; nz.inputs["Scale"].default_value = 3.2; nz.inputs["Detail"].default_value = 6.0
    nz.inputs["Roughness"].default_value = 0.62; nz.inputs["Distortion"].default_value = 0.6
    geo0 = N.new("ShaderNodeNewGeometry"); L.new(geo0.outputs["Position"], nz.inputs["Vector"]); L.new(w.outputs[0], nz.inputs["W"])
    # warp position by noise for billows, then distance to centre
    sub = N.new("ShaderNodeVectorMath"); sub.operation = "SUBTRACT"; L.new(nz.outputs["Color"], sub.inputs[0]); sub.inputs[1].default_value = (0.5, 0.5, 0.5)
    sc_ = N.new("ShaderNodeVectorMath"); sc_.operation = "SCALE"; L.new(sub.outputs[0], sc_.inputs[0]); sc_.inputs["Scale"].default_value = 0.5
    geo = N.new("ShaderNodeNewGeometry")
    wp = N.new("ShaderNodeVectorMath"); wp.operation = "ADD"; L.new(geo.outputs["Position"], wp.inputs[0]); L.new(sc_.outputs[0], wp.inputs[1])
    d = N.new("ShaderNodeVectorMath"); d.operation = "DISTANCE"; L.new(wp.outputs[0], d.inputs[0]); L.new(cen.outputs[0], d.inputs[1])
    q = N.new("ShaderNodeMath"); q.operation = "DIVIDE"; L.new(d.outputs["Value"], q.inputs[0]); L.new(rad.outputs[0], q.inputs[1])
    fall = N.new("ShaderNodeMapRange"); fall.inputs["From Min"].default_value = 0.55; fall.inputs["From Max"].default_value = 1.0
    fall.inputs["To Min"].default_value = 1.0; fall.inputs["To Max"].default_value = 0.0; L.new(q.outputs[0], fall.inputs["Value"])
    n2 = N.new("ShaderNodeMapRange"); n2.inputs["From Min"].default_value = 0.42; n2.inputs["From Max"].default_value = 0.68; L.new(nz.outputs["Fac"], n2.inputs["Value"])
    dens = N.new("ShaderNodeMath"); dens.operation = "MULTIPLY"; L.new(fall.outputs[0], dens.inputs[0]); L.new(n2.outputs[0], dens.inputs[1])
    amt = env.value(nt, "amt", 0.0)
    d2 = N.new("ShaderNodeMath"); d2.operation = "MULTIPLY"; L.new(dens.outputs[0], d2.inputs[0]); L.new(amt.outputs[0], d2.inputs[1])
    if wv is not None:
        pv = next(n for n in N if n.bl_idname == "ShaderNodeVolumePrincipled")
        base = pv.inputs["Density"].default_value
        tot = N.new("ShaderNodeMath"); tot.operation = "ADD"; tot.inputs[0].default_value = base; L.new(d2.outputs[0], tot.inputs[1])
        L.new(tot.outputs[0], pv.inputs["Density"])
        # colour: water where clear, near-black ink where dense
        fr = N.new("ShaderNodeMath"); fr.operation = "DIVIDE"; L.new(d2.outputs[0], fr.inputs[0]); L.new(tot.outputs[0], fr.inputs[1])
        for sock, ink_c in (("Color", (0.04, 0.025, 0.03, 1)), ("Absorption Color", (0.06, 0.035, 0.05, 1))):
            mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"; L.new(fr.outputs[0], mx.inputs["Factor"])
            mx.inputs[6].default_value = tuple(pv.inputs[sock].default_value); mx.inputs[7].default_value = ink_c
            L.new(mx.outputs[2], pv.inputs[sock])
    else:
        pv = N.new("ShaderNodeVolumePrincipled"); pv.inputs["Color"].default_value = (0.04, 0.025, 0.03, 1)
        pv.inputs["Absorption Color"].default_value = (0.06, 0.035, 0.05, 1)
        L.new(d2.outputs[0], pv.inputs["Density"])
        L.new(pv.outputs[0], N["Material Output"].inputs["Volume"])
        v.data.materials.append(m)
    for f in range(i0 - 1, b + 3):
        t = max(0.0, (f - i0) / 30.0)
        g = 1 - math.exp(-t * 1.3)                      # billows out, slowing down
        late = smooth((f - (b - 14)) / 14.0)            # last ~0.5 s: rolls into the lens (cut to the loop)
        env.keyval(m, "rad", f, 0.03 + 0.34 * g + 0.5 * late)
        env.keyval(m, "cx", f, 0.12 + 0.2 * g + 0.45 * late); env.keyval(m, "cy", f, -0.08 - 0.25 * g - 0.6 * late)
        env.keyval(m, "cz", f, 0.14 + 0.12 * g + 0.1 * late)
        env.keyval(m, "W", f, t * 0.45)
        env.keyval(m, "amt", f, 0.0 if f < i0 else 90.0 * (1 - 0.45 * g))


def S16(sc, a, b, preview):
    """'Because': the ink clears onto the exact opening frame of S01 (the loop)."""
    o, m = build(sc, preview, snow_center=(0.4, -1.4, 0.7), snow_size=(3.5, 3.5, 1.6))
    cam = lib.camera(sc, lens=30, fstop=3.2, focus=2.4)
    lib.key_cam_path(cam, a, b + 2, (1.42, -2.1, 0.29), (1.25, -1.85, 0.3), (0.0, 0.11, 0.21), (0.0, 0.1, 0.2))
    end = F(T["S16"][1])
    def pose(p, f):
        idle(p, f); p.lift[:] = 0.0
        p.t = (f - end) / FPS       # arm wave phase reaches S01's frame-0 pose exactly at the loop point
    drive(o, pose)


SHOTS = {k: globals()[k] for k in T}
SAMPLES = {"S05": 56, "S07": 56, "S08": 56, "S14": 56, "S15": 64}


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    shot, out = args[0], args[1]
    preview = "preview" in args
    kw = dict(x.split("=") for x in args[2:] if "=" in x)
    if "ink" in kw: os.environ["INK"] = kw["ink"]
    if "vol" in kw: os.environ["VOL"] = kw["vol"]
    sc = lib.reset()
    a, b = rng(shot)
    SHOTS[shot](sc, a, b - 1, preview)
    if not preview:
        sc.cycles.samples = SAMPLES.get(shot, 48)
    sc.render.resolution_percentage = int(kw.get("pct", 100))
    os.makedirs(out, exist_ok=True)
    sc.frame_start, sc.frame_end = a, b - 1
    if "still" in kw:
        f = int(kw["still"]); sc.frame_set(f); sc.render.filepath = os.path.join(out, f"{shot}_{f:04d}.jpg")
        bpy.ops.render.render(write_still=True); print("SAVED", sc.render.filepath); return
    sc.frame_step = int(kw.get("every", 1))
    sc.render.filepath = os.path.join(out, f"{shot}_")      # -> <shot>_####.jpg, numbered on the reel timeline
    sc.render.use_overwrite = False                         # resume: skip frames already on disk
    sc.render.image_settings.file_format = "JPEG"; sc.render.image_settings.quality = 95
    bpy.ops.render.render(animation=True)


if __name__ in ("__main__", "shots_mod") or "--" in sys.argv:
    if "--" in sys.argv and __name__ == "__main__":
        main()
