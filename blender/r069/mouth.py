"""Inside your mouth: a tongue in macro, saliva boiling on it, teeth and Earth beyond. 1 unit = 1 cm; the tip points to -Y."""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix
import space
from space import lib, nodes, val, key, newmat, vm, ramp, linear
X0, X1, Y0, Y1 = -2.5, 2.5, -2.45, 4.4


def _noise(X, Y, s, seed, o=4):
    r = np.random.default_rng(seed); out = 0 * X; a = 1.0
    for k in range(o):
        for _ in range(4): th, ph = r.uniform(0, 2 * np.pi, 2); out += a * np.sin((X * np.cos(th) + Y * np.sin(th)) * s * 1.9 ** k + ph + 1.3 * np.sin((X * np.sin(th) - Y * np.cos(th)) * s * 1.1 * 1.9 ** k + 2 * ph))
        a *= .55
    return out / 6


def _blur(a, s):
    k = int(3 * s) | 1; x = np.arange(-k, k + 1); g = np.exp(-x * x / (2 * s * s)); g /= g.sum()
    p = np.pad(a, k, mode="edge"); f = lambda v: np.convolve(v, g, "valid")
    return np.apply_along_axis(f, 0, np.apply_along_axis(f, 1, p))


def shape(X, Y):
    """Resting tongue: domed across, a median groove, tip dropping behind the lower teeth, rising to the back."""
    w = 1.55 + .55 * np.clip((Y + 2.3) / 2.6, 0, 1); w = w * np.sqrt(np.clip((Y + 2.42) / .95, 0.0, 1)); q = np.abs(X) / np.maximum(w, .02)
    z = .30 * (1 - np.clip(q, 0, 1.3) ** 2.6) - 1.5 * np.clip(q - .92, 0, 1) - .16 * np.exp(-(X / .17) ** 2) * np.clip((Y + 2.0) / 1.2, 0, 1)
    return z + .10 * np.clip(Y + 1, 0, 9) ** 1.25 * .55 - .55 * np.clip((-1.35 - Y) / 1.0, 0, 1) ** 1.8 + .05 * _noise(X, Y, 1.5, 3), q


def tongue(res=.0062):
    nx, ny = int((X1 - X0) / res), int((Y1 - Y0) / res); X, Y = np.meshgrid(np.linspace(X0, X1, nx), np.linspace(Y0, Y1, ny)); base, q = shape(X, Y)
    rg = np.random.default_rng(5); sp = .058; I, K = np.floor(X / sp).astype(int), np.floor(Y / sp).astype(int); jx, jy, jh = rg.uniform(.0, 1.0, (3, 512, 512)); H = 0 * X; TIP = 0 * X
    ln = .5 + .5 * _noise(X, Y, 2.2, 8, 3)
    for di in (-1, 0, 1):
        for dk in (-1, 0, 1):
            a, b = (I + di) % 512, (K + dk) % 512; cx, cy = (I + di + jx[a, b]) * sp, (K + dk + jy[a, b]) * sp
            dx, dy = (X - cx), (Y - cy); h = (.012 + .044 * jh[a, b] ** 1.6) * (.40 + .85 * ln); t = np.clip(1 - np.sqrt(dx * dx + (dy * .85) ** 2) / (sp * (.48 + .30 * jh[(a * 7 + 3) % 512, b])), 0, 1); t = t ** 1.15; g = h * t
            up = g > H; H = np.where(up, g, H); TIP = np.where(up, t, TIP)
    F = 0 * X; pts = []                                                                              # fungiform: smooth red domes
    while len(pts) < 95:
        x, y = rg.uniform(-2, 2), rg.uniform(-2.2, 4.2) if len(pts) > 35 else rg.uniform(-2.2, 0)
        if all((x - a) ** 2 + (y - b) ** 2 > .24 ** 2 for a, b in pts): pts.append((x, y))
    for x, y in pts:
        r = rg.uniform(.030, .048); i0, i1 = np.searchsorted(X[0], (x - .2, x + .2)); j0, j1 = np.searchsorted(Y[:, 0], (y - .2, y + .2)); d = np.hypot(X[j0:j1, i0:i1] - x, Y[j0:j1, i0:i1] - y) / r
        F[j0:j1, i0:i1] = np.maximum(F[j0:j1, i0:i1], np.sqrt(np.clip(1 - d ** 2.6, 0, 1)) * r * .95)
        H[j0:j1, i0:i1] *= np.clip((d - .95) / .5, 0, 1)
    Z = base + np.maximum(H, F); fun = np.clip(F / .03, 0, 1)
    wet = _blur(base + H * .6, 6) + .030 + .070 * np.clip(_noise(X, Y, 2.6, 21, 3) + .35, 0, 1) + .075 * np.exp(-(X / .24) ** 2) * np.clip((Y + 1.9) / 1.0, 0, 1)
    wet = np.where(q > 1.02, base - .2, wet)
    def mesh(nm, z):
        co = np.stack([X, Y, z], -1).reshape(-1, 3).astype(np.float32); i = np.arange(nx * ny).reshape(ny, nx); f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
        me = bpy.data.meshes.new(nm); me.vertices.add(len(co)); me.vertices.foreach_set("co", co.ravel()); me.loops.add(f.size); me.loops.foreach_set("vertex_index", f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, f.size, 4)); me.update(calc_edges=True); me.shade_smooth()
        o = bpy.data.objects.new(nm, me); bpy.context.scene.collection.objects.link(o); return o
    t = mesh("tongue", Z); s = mesh("saliva", wet)
    for nm, a in (("tip", TIP), ("fun", fun), ("low", np.clip(H / .06, 0, 1))): at = t.data.attributes.new(nm, "FLOAT", "POINT"); at.data.foreach_set("value", a.astype(np.float32).ravel())
    m, nt, p = newmat("tongue"); N, L, n, mm = nodes(nt); A = lambda k: n("ShaderNodeAttribute", {"attribute_name": k}).outputs["Fac"]; ob = n("ShaderNodeTexCoord").outputs["Object"]
    mix = lambda f, a, b: n("ShaderNodeMix", {"data_type": "RGBA"}, _0=f, _6=a, _7=b).outputs[2]; nz = n("ShaderNodeTexNoise", Vector=ob, Scale=2.4, Detail=5.0).outputs[0]
    c = mix(mm("POWER", A("tip"), 1.4), (.24, .050, .055, 1), (.66, .36, .34, 1)); c = mix(mm("MULTIPLY", nz, .5), c, (.46, .16, .165, 1)); c = mix(A("fun"), c, (.56, .12, .12, 1)); L.new(c, p.inputs["Base Color"])
    p.inputs["Subsurface Weight"].default_value = .55; p.inputs["Subsurface Radius"].default_value = (1.0, .28, .18); p.inputs["Subsurface Scale"].default_value = .16; p.inputs["Roughness"].default_value = .30; p.inputs["Coat Weight"].default_value = 1.0; p.inputs["Coat Roughness"].default_value = .06; p.inputs["Coat IOR"].default_value = 1.35
    L.new(n("ShaderNodeBump", Strength=.25, Distance=.01, Height=n("ShaderNodeTexNoise", Vector=ob, Scale=60.0, Detail=4.0).outputs[0]).outputs[0], p.inputs["Normal"]); t.data.materials.append(m)
    w, nt, p = newmat("saliva"); N, L, n, mm = nodes(nt); p.inputs["Transmission Weight"].default_value = 1; p.inputs["IOR"].default_value = 1.33; p.inputs["Roughness"].default_value = .015; p.inputs["Base Color"].default_value = (1, .985, .98, 1)
    T = val(nt, "t", 0.0); amp = val(nt, "boil", 0.0); ob = n("ShaderNodeTexCoord").outputs["Object"]
    rp = n("ShaderNodeTexNoise", {"noise_dimensions": "4D"}, Vector=ob, W=T, Scale=7.0, Detail=3.0).outputs[0]
    L.new(n("ShaderNodeBump", Strength=mm("ADD", .10, mm("MULTIPLY", amp, .75)), Distance=.05, Height=rp).outputs[0], p.inputs["Normal"]); no_black(w); s.data.materials.append(w); key(w, "t", [(0, 0.0), (1500, 150.0)]); linear(nt)
    s.visible_shadow = False
    return t, s, w, (X[0], Y[:, 0], wet, q)


def no_black(m, col=(.40, .15, .14)):
    """Light trapped in many bubbles at once would die as black specks: past a few bounces it takes the tongue's own colour."""
    nt = m.node_tree; N, L, n, mm = nodes(nt); out = N["Material Output"]; old = out.inputs["Surface"].links[0].from_socket; mx = n("ShaderNodeMixShader", _0=mm("GREATER_THAN", n("ShaderNodeLightPath").outputs["Ray Depth"], 25.5)); L.new(old, mx.inputs[1]); L.new(n("ShaderNodeEmission", Color=(*col, 1), Strength=.40).outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs["Surface"]); m.cycles.emission_sampling = "NONE"


def film_mat():
    """A saliva bubble: a thin clear skin, bright at the rim, with a trace of thin-film colour."""
    m = bpy.data.materials.new("bubble"); nt = m.node_tree; nt.nodes.clear(); N, L, n, mm = nodes(nt); fr = n("ShaderNodeFresnel", IOR=1.36).outputs[0]; lw = n("ShaderNodeLayerWeight", Blend=.35).outputs["Facing"]
    tint = ramp(nt, mm("FRACT", mm("ADD", mm("MULTIPLY", lw, 2.2), n("ShaderNodeObjectInfo").outputs["Random"])), [(0, (1, .93, .95)), (.35, (.86, .96, 1)), (.7, (1, .98, .86)), (1, (1, .93, .95))], "LINEAR")
    g = n("ShaderNodeBsdfGlossy", Color=tint, Roughness=.012); t = n("ShaderNodeBsdfTransparent", Color=(.985, .97, .97, 1)); mx = n("ShaderNodeMixShader", _0=mm("ADD", mm("MULTIPLY", fr, 1.25, clamp=True), mm("MULTIPLY", mm("POWER", lw, 7.0), .25), clamp=True)); L.new(t.outputs[0], mx.inputs[1]); L.new(g.outputs[0], mx.inputs[2])
    m2 = n("ShaderNodeMixShader", _0=n("ShaderNodeNewGeometry").outputs["Backfacing"]); L.new(mx.outputs[0], m2.inputs[1]); L.new(n("ShaderNodeBsdfTransparent").outputs[0], m2.inputs[2])      # light only bounces off the outside, so rims never go black
    L.new(m2.outputs[0], n("ShaderNodeOutputMaterial").inputs["Surface"]); return m


def bubbles(field, f0, f1, n=1500, rmax=.16, focus=None, seed=2, start=.0, fps=30, frenzy=1.7, keep=None):
    """Bubbles swell out of the film and burst. They start one by one at f0 and are everywhere by f1."""
    xs, ys, wet, q = field; rg = np.random.default_rng(seed); P, Rr, tries = [], [], 0; RAD = sorted(np.minimum(rmax * 1.35, .030 * (1 - rg.random(n)) ** (-1 / 1.7)), reverse=True)      # big ones first, small ones fill the gaps
    while len(P) < n:
        if focus and rg.random() < .6: x, y = rg.normal(focus[0], focus[2]), rg.normal(focus[1], focus[2] * 1.4)
        else: x, y = rg.uniform(-1.9, 1.9), rg.uniform(-2.1, 4.0)
        i, j = np.searchsorted(xs, x), np.searchsorted(ys, y)
        if not (0 < i < len(xs) - 1 and 0 < j < len(ys) - 1) or q[j, i] > .93: continue
        r = RAD[len(P)]
        if keep and not keep(x, y, r): continue
        if any((x - a_[0]) ** 2 + (y - a_[1]) ** 2 < ((r + b_) * .93) ** 2 for a_, b_ in zip(P, Rr)) and tries < 90000: tries += 1; continue
        P.append((x, y, wet[j, i] + r * .18)); Rr.append(r)
    me = bpy.data.meshes.new("bub"); me.from_pydata(P, [], []); Rr = np.array(Rr)
    def at(nm, arr): a = me.attributes.new(nm, "FLOAT", "POINT"); a.data.foreach_set("value", np.asarray(arr, np.float32))
    span = f1 - f0; at("rad", Rr); at("born", f0 + span * rg.uniform(start, 1, n) ** (1 / frenzy)); at("life", fps * np.clip(.25 + Rr * 5.0 * rg.uniform(.7, 1.5, n), .22, 1.5)); at("gap", fps * rg.uniform(.05, .5, n))
    o = bpy.data.objects.new("bubbles", me); bpy.context.scene.collection.objects.link(o)
    bm = bmesh.new()                                                                                # a real liquid shell: outer skin and inner air wall
    bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=40, radius=1); k = len(bm.faces); bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=40, radius=.925); bm.faces.ensure_lookup_table(); bmesh.ops.reverse_faces(bm, faces=bm.faces[k:])
    gl, nt_, p_ = newmat("spit"); p_.inputs["Transmission Weight"].default_value = 1; p_.inputs["IOR"].default_value = 1.33; p_.inputs["Roughness"].default_value = 0.0; p_.inputs["Base Color"].default_value = (1, 1, 1, 1); p_.inputs["Thin Film Thickness"].default_value = 380; p_.inputs["Thin Film IOR"].default_value = 1.33; no_black(gl)
    f = lib.obj_from_bm("bub1", bm, gl); f.location = (0, 0, 9000); f.hide_render = True; f.visible_shadow = False
    g = bpy.data.node_groups.new("bub", "GeometryNodeTree"); g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"); N, L = g.nodes, g.links; I, O = N.new("NodeGroupInput"), N.new("NodeGroupOutput")
    def attr(nm): a = N.new("GeometryNodeInputNamedAttribute"); a.data_type = "FLOAT"; a.inputs[0].default_value = nm; return a.outputs[0]
    def mt(op, a, b=0.0):
        x = N.new("ShaderNodeMath"); x.operation = op
        for i, v in enumerate((a, b)):
            if hasattr(v, "is_output"): L.new(v, x.inputs[i])
            else: x.inputs[i].default_value = v
        return x.outputs[0]
    fr = N.new("GeometryNodeInputSceneTime").outputs["Frame"]; dt = mt("SUBTRACT", fr, attr("born")); per = mt("ADD", attr("life"), attr("gap")); age = mt("MODULO", mt("MAXIMUM", dt, 0.0), per); u = mt("DIVIDE", age, attr("life"))
    on = mt("MULTIPLY", mt("GREATER_THAN", dt, 0.0), mt("LESS_THAN", u, 1.0)); wob = mt("ADD", 1.0, mt("MULTIPLY", mt("SINE", mt("ADD", mt("MULTIPLY", fr, 1.1), mt("MULTIPLY", attr("rad"), 900.0))), .025))
    size = mt("MULTIPLY", mt("MULTIPLY", attr("rad"), mt("POWER", mt("MAXIMUM", u, .0001), .42)), mt("MULTIPLY", on, wob))
    sp = N.new("GeometryNodeSetPosition"); L.new(I.outputs[0], sp.inputs[0]); cx = N.new("ShaderNodeCombineXYZ"); L.new(mt("MULTIPLY", size, .42), cx.inputs[2]); L.new(cx.outputs[0], sp.inputs["Offset"])
    ip = N.new("GeometryNodeInstanceOnPoints"); L.new(sp.outputs[0], ip.inputs["Points"]); oi = N.new("GeometryNodeObjectInfo"); oi.inputs["Object"].default_value = f; oi.inputs["As Instance"].default_value = True; L.new(oi.outputs["Geometry"], ip.inputs["Instance"]); L.new(size, ip.inputs["Scale"]); L.new(ip.outputs[0], O.inputs[0])
    o.modifiers.new("bub", "NODES").node_group = g; return o, np.array(P)


def spray(field, a, b, n=900, seed=9):
    """Droplets flung off bursting bubbles; with no air they fly dead straight."""
    xs, ys, wet, q = field; rg = np.random.default_rng(seed); P = []
    while len(P) < n:
        x, y = rg.normal(.1, .8), rg.normal(-.1, 1.0); i, j = np.searchsorted(xs, x), np.searchsorted(ys, y)
        if 0 < i < len(xs) - 1 and 0 < j < len(ys) - 1 and q[j, i] < .9: P.append((x, y, wet[j, i] + .02))
    o = space.jet(P, (0, -.25, 1), n=n, spread=.42, speed=(1.2, 7.0), life=.8, size=(.003, .014), start=a, ramp_up=b - a, seed=seed, name="spray", flake=False); return o


def teeth(open_=1.5):
    """Both arches from the CC0 jaw: enamel with real depth, wet gums. open_: cm between the arches."""
    with bpy.data.libraries.load(lib.A("suit069", "anatomy.blend")) as (a, b): b.objects = ["Jaw - Realistic"]
    o = b.objects[0]; bpy.context.scene.collection.objects.link(o); o.matrix_world = Matrix.Identity(4); o.data.transform(Matrix.Scale(100, 4)); bpy.context.view_layer.objects.active = o
    for x in bpy.context.selected_objects: x.select_set(False)
    o.select_set(True); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.separate(type="LOOSE"); bpy.ops.object.mode_set(mode="OBJECT"); P = list(bpy.context.selected_objects)
    en, nt, p = newmat("enamel"); N, L, n, m = nodes(nt); ob = n("ShaderNodeTexCoord").outputs["Object"]; z = n("ShaderNodeTexNoise", Vector=ob, Scale=2.0, Detail=5.0).outputs[0]
    L.new(n("ShaderNodeMix", {"data_type": "RGBA"}, _0=z, _6=(.80, .70, .52, 1), _7=(.90, .86, .76, 1)).outputs[2], p.inputs["Base Color"]); p.inputs["Subsurface Weight"].default_value = .5; p.inputs["Subsurface Radius"].default_value = (.5, .4, .3); p.inputs["Subsurface Scale"].default_value = .15; p.inputs["Roughness"].default_value = .22; p.inputs["Coat Weight"].default_value = 1; p.inputs["Coat Roughness"].default_value = .03
    gm, nt, p = newmat("gum"); N, L, n, m = nodes(nt); ob = n("ShaderNodeTexCoord").outputs["Object"]; z = n("ShaderNodeTexNoise", Vector=ob, Scale=3.0, Detail=6.0).outputs[0]
    L.new(n("ShaderNodeMix", {"data_type": "RGBA"}, _0=z, _6=(.42, .07, .075, 1), _7=(.70, .24, .23, 1)).outputs[2], p.inputs["Base Color"]); p.inputs["Subsurface Weight"].default_value = .5; p.inputs["Subsurface Radius"].default_value = (1, .3, .2); p.inputs["Subsurface Scale"].default_value = .25; p.inputs["Roughness"].default_value = .28; p.inputs["Coat Weight"].default_value = 1; p.inputs["Coat Roughness"].default_value = .05
    sy = n("ShaderNodeSeparateXYZ", _0=vm(nt, "ADD", ob, vm(nt, "SCALE", n("ShaderNodeTexNoise", Vector=ob, Scale=1.3, Detail=2.0).outputs[1], scale=.9))); rug = m("MULTIPLY", m("ADD", m("SINE", m("MULTIPLY", sy.outputs[1], 13.0)), 1.0), .6)      # the ridges you can feel with your tongue
    L.new(n("ShaderNodeBump", Strength=.35, Distance=.02, Height=n("ShaderNodeTexNoise", Vector=ob, Scale=16.0, Detail=5.0).outputs[0]).outputs[0], p.inputs["Normal"])
    zc = {q: np.mean([v.co.z for v in q.data.vertices]) for q in P}; big = max(P, key=lambda q: len(q.data.vertices)); T_ = [q for q in P if q is not big]; mid = np.median([zc[q] for q in T_]); lowt = max(v.co.z for q in T_ if zc[q] < mid for v in q.data.vertices)
    for q in P: q.data.materials.clear(); q.data.materials.append(gm if q is big else en); q.data.shade_smooth(); s = q.modifiers.new("s", "SUBSURF"); s.render_levels = 2; s.levels = 0
    up = big.copy(); up.data = big.data.copy(); bpy.context.scene.collection.objects.link(up); cut = mid
    for q, hi in ((big, False), (up, True)):
        bm = bmesh.new(); bm.from_mesh(q.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if (v.co.z < cut) == hi], context="VERTS"); bm.to_mesh(q.data); bm.free()
    for q in T_ + [up]:
        if q is up or zc[q] > mid: q.location.z += open_
        else: q.location.z += .20
    big.location.z += .20; up.hide_render = True; palate(gm, open_); return P + [up]


def palate(mat, open_):
    """The roof of the mouth as one clean surface: gum round the teeth, a high arch, the hard ridges behind the front teeth and the seam down the middle."""
    nx, ny = 460, 560; X, Y = np.meshgrid(np.linspace(-3.6, 3.6, nx), np.linspace(-3.3, 5.0, ny)); arc = -2.72 + .60 * X * X; d = (Y - arc) / np.sqrt(1 + (1.2 * X) ** 2); z0 = 2.42 + .10 * np.cos(np.abs(X) * 2 * np.pi / .82)
    t = np.clip(d / 2.1, 0, 1); inn = z0 + 1.75 * (1 - (1 - t) ** 2.4); out = z0 + .9 * np.clip(-d, 0, 1) ** .8; Z = np.where(d > 0, inn, out)
    w = np.exp(-((d - .85) / .55) ** 2) * np.clip((np.abs(X) - .06) / .25, 0, 1) * np.clip((1.9 - np.abs(X)) / .6, 0, 1); ph = (Y + .42 * np.abs(X) + .10 * _noise(X, Y, 2.0, 31, 3)) * 2 * np.pi / .36
    Z -= .055 * w * np.clip(np.sin(ph), -.2, 1) ** 1 * (.7 + .5 * _noise(X, Y, 1.6, 33, 2)); Z -= .10 * np.exp(-(X / .13) ** 2 - ((d - .32) / .17) ** 2); Z += .030 * np.exp(-(X / .05) ** 2) * np.clip((d - .5) / .3, 0, 1); Z += .012 * _noise(X, Y, 6.0, 35, 3)
    i = np.arange(nx * ny).reshape(ny, nx); f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); me = bpy.data.meshes.new("palate"); me.from_pydata(np.stack([X, Y, Z + (open_ - 1.5)], -1).reshape(-1, 3).tolist(), [], f.tolist()); me.shade_smooth(); me.materials.append(mat); o = bpy.data.objects.new("palate", me); bpy.context.scene.collection.objects.link(o); return o


def lips(open_=1.5):
    """Soft skin rim, always out of focus, that frames the way out."""
    m, nt, p = newmat("lip"); p.inputs["Base Color"].default_value = (.46, .13, .12, 1); p.inputs["Subsurface Weight"].default_value = .4; p.inputs["Subsurface Scale"].default_value = .3; p.inputs["Roughness"].default_value = .3; p.inputs["Coat Weight"].default_value = .5
    bpy.ops.mesh.primitive_torus_add(major_radius=1.55, minor_radius=.95, major_segments=96, minor_segments=32); o = bpy.context.object; bpy.ops.object.shade_smooth(); o.rotation_euler = (math.radians(90), 0, 0); o.scale = (4.3, 3.3, 1.5); o.location = (0, -5.0, .95); o.data.materials.append(m); return o


def beyond(bright=1.0, sub=(.15, .1), scale=26.0):
    """What you see out of your own mouth: the visor's rim, black space and Earth, far out of focus."""
    m = bpy.data.materials.new("beyond"); nt = m.node_tree; nt.nodes.clear(); N, L, n, mm = nodes(nt); s = n("ShaderNodeSeparateXYZ", _0=n("ShaderNodeTexCoord").outputs["Object"]); x, z = s.outputs[0], s.outputs[1]
    t = n("ShaderNodeTexImage", {"extension": "MIRROR"}, Vector=n("ShaderNodeMapping", Vector=n("ShaderNodeTexCoord").outputs["Object"], Location=(.42, .40, 0), Scale=(.012, .020, 1)).outputs[0]); t.image = bpy.data.images.load(lib.A("planets", "sam_near.jpg"), check_existing=True)
    hz = mm("SUBTRACT", mm("ADD", 1.5, mm("MULTIPLY", mm("MULTIPLY", x, x), -.012)), z); g = mm("MULTIPLY", hz, 3.0, clamp=True)
    air = mm("EXPONENT", mm("MULTIPLY", mm("ABSOLUTE", hz), -1.6)); c = vm(nt, "ADD", vm(nt, "SCALE", vm(nt, "ADD", t.outputs[0], (.05, .13, .30)), scale=g), vm(nt, "SCALE", (.25, .55, 1.0), scale=mm("MULTIPLY", air, 1.6)))
    L.new(n("ShaderNodeEmission", Color=c, Strength=bright).outputs[0], n("ShaderNodeOutputMaterial").inputs["Surface"]); m.cycles.emission_sampling = "NONE"
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, -scale, 0), rotation=(math.radians(90), 0, 0)); o = bpy.context.object; o.data.materials.append(m); o.name = "beyond"; return o


def light(sc, k=1.0, warm=False):
    w = lib.world_hdri(sc, lib.A("hdri", "en_suite.hdr"), 1.0, 1.2); nt = w.node_tree; N, L_, n, m = nodes(nt); bg = next(x for x in N if x.type == "BACKGROUND")   # only reflections see the room; everything else stays dark
    L_.new(m("ADD", .015, m("MULTIPLY", m("MAXIMUM", n("ShaderNodeLightPath").outputs["Is Glossy Ray"], 0.0), 1.0)), bg.inputs["Strength"])
    L = []; sw = (lambda c: (1, .74, .44) if c[2] > .95 else c) if warm else (lambda c: c)
    for nm, loc, tgt, size, e, c in (("key", (2.6, -7.5, 5.0), (0, -.6, 0), 2.6, 1000, (1, .95, .88)), ("earth", (-1.0, -8.0, -.6), (0, 0, .3), 5.0, 420, (.42, .66, 1.0)), ("roof", (.9, 1.6, 3.4), (0, -.2, 0), 2.2, 42, (1, .74, .62)), ("rake", (-3.0, -1.0, 1.5), (.3, .2, .1), .9, 170, (.62, .80, 1.0)), ("spark", (-2.2, -6.4, 3.6), (0, -.4, 0), .5, 260, (1, 1, 1))):
        o = lib.area_light(nm, loc, (0, 0, 0), size, e * k, sw(c)); o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); L.append(o)
    return L


def beyond_lamps(scale=26.0):
    """1966 outside the lips: a dark steel drum and its caged lamps, melted by the lens."""
    m = bpy.data.materials.new("lamps"); nt = m.node_tree; nt.nodes.clear(); N, L, n, mm = nodes(nt); ob = n("ShaderNodeTexCoord").outputs["Object"]; s = 0.0
    for x, y, r, k in ((-5.0, 5.5, .8, 9), (4.6, 6.0, .8, 9), (-3.0, 2.4, .5, 6), (2.7, 2.8, .5, 6), (0.2, 1.2, 1.1, 2.6), (-7.5, .5, .5, 3), (7.0, .8, .5, 3)): d = vm(nt, "DISTANCE", ob, (x, y, 0)); s = mm("ADD", s, mm("MULTIPLY", mm("LESS_THAN", d, r), k))
    c = vm(nt, "ADD", vm(nt, "SCALE", (1, .66, .34), scale=s), vm(nt, "SCALE", (.10, .13, .10), scale=mm("ADD", .5, n("ShaderNodeTexNoise", Vector=ob, Scale=.3).outputs[0])))
    L.new(n("ShaderNodeEmission", Color=c, Strength=1.0).outputs[0], n("ShaderNodeOutputMaterial").inputs["Surface"]); m.cycles.emission_sampling = "NONE"; bpy.ops.mesh.primitive_plane_add(size=60, location=(0, -scale, 0), rotation=(math.radians(90), 0, 0)); bpy.context.object.data.materials.append(m)


def hero_bubble(field, at, a, pop, r):
    """One big bubble that swells for the whole shot, trembles and bursts at `pop`."""
    xs, ys, wet, q = field; z = wet[np.searchsorted(ys, at[1]), np.searchsorted(xs, at[0])]; bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=160, v_segments=96, radius=1); k = len(bm.faces); bmesh.ops.create_uvsphere(bm, u_segments=160, v_segments=96, radius=.972); bm.faces.ensure_lookup_table(); bmesh.ops.reverse_faces(bm, faces=bm.faces[k:])
    g, nt, p = newmat("herospit"); p.inputs["Transmission Weight"].default_value = 1; p.inputs["IOR"].default_value = 1.33; p.inputs["Roughness"].default_value = 0; p.inputs["Base Color"].default_value = (1, 1, 1, 1); p.inputs["Thin Film Thickness"].default_value = 420; p.inputs["Thin Film IOR"].default_value = 1.4; no_black(g)
    o = lib.obj_from_bm("hero", bm, g); o.visible_shadow = False; n = pop - a
    for i in range(-2, n + 1):
        u = max(0, i + 14) / (n + 14); s = r * u ** .55; w = .018 * math.sin(i * .9) + .012 * math.sin(i * 1.7); o.scale = (s * (1 + w), s * (1 + w * .4), s * (1 - w)); o.location = (at[0], at[1], z + s * .50); o.keyframe_insert("scale", frame=a + i); o.keyframe_insert("location", frame=a + i)
    for f, h in ((a - 2, False), (pop, True)): o.hide_render = h; o.keyframe_insert("hide_render", frame=f)
    e = Vector((at[0], at[1], z + r * .5)); rg = np.random.default_rng(3); P = rg.normal(0, 1, (700, 3)); P /= np.linalg.norm(P, axis=1)[:, None]; P = P[P[:, 2] > -.2] * r + np.array(e); space.jet(P, (0, .1, 1), n=len(P), spread=1.1, speed=(1.5, 9.0), life=.7, size=(.003, .017), start=pop, ramp_up=1, seed=4, name="burst", flake=False); return o
