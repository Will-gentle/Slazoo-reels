"""TinyLev, the 72-speaker acoustic levitator, built to the paper's numbers: 10 mm transducers in rings of 6, 12 and 18, two bowls of 6 cm radius."""
from kit import *
import field

M = {}


def mats():
    """Printed plastic with real layer lines, spun aluminium, steel mesh, copper, solder."""
    try:
        if M and M["pla"].name in bpy.data.materials: return M
    except ReferenceError: pass
    M.clear(); m, g = mat("pla", (.020, .022, .026), .46); ob = g.n("NewGeometry")["Position"]; z = g.n("SeparateXYZ", _0=ob)[2]; wob = g.m("MULTIPLY", g.n("TexNoise", Vector=ob, Scale=2.2, Detail=3.0)[0], .012); lay = g.m("PINGPONG", g.m("ADD", z, wob), .012)
    fine = g.n("TexNoise", Vector=g.n("Mapping", Vector=ob, Scale=(3, 3, 90))[0], Scale=6.0, Detail=4.0)[0]; g.set(Normal=g.bump(g.m("ADD", g.m("MULTIPLY", g.m("POWER", g.m("DIVIDE", lay, .012), .5), 1.0), g.m("MULTIPLY", fine, .20)), .26, .004), Specular_IOR_Level=.6, Sheen_Weight=.05)
    g.set(Roughness=g.m("ADD", .36, g.m("MULTIPLY", fine, .22))); M["pla"] = m
    m, g = mat("alu", (.86, .87, .88), .24, 1.0, Anisotropic=.6); ob = g.obj(); s = g.n("SeparateXYZ", _0=ob); ring = g.n("TexNoise", Vector=g.n("CombineXYZ", X=g.m("MULTIPLY", s[2], 60), Y=0.0, Z=g.m("MULTIPLY", g.m("SQRT", g.m("ADD", g.m("MULTIPLY", s[0], s[0]), g.m("MULTIPLY", s[1], s[1]))), 60))[0], Scale=5.0, Detail=5.0)[0]; sm = g.n("TexNoise", Vector=g.n("NewGeometry")["Position"], Scale=3.0, Detail=6.0, Roughness=.65)[0]
    g.set(Roughness=g.m("ADD", .14, g.m("ADD", g.m("MULTIPLY", ring, .12), g.m("MULTIPLY", g.m("POWER", sm, 3.0), .8))), Normal=g.bump(ring, .12, .002)); M["alu"] = m
    m, g = mat("mesh", (.33, .34, .36), .34, 1.0); g.set(Normal=g.bump(g.n("TexNoise", Vector=g.obj(), Scale=240.0, Detail=3.0)[0], .25, .002)); M["mesh"] = m
    m, g = mat("cone", (.95, .70, .36), .22, 1.0); M["cone"] = m; zz = g.n("SeparateXYZ", _0=g.n("NewGeometry")["Position"])[2]; up = g.m("GREATER_THAN", zz, 0.0); M["glow_top"], M["glow_bot"] = g.value(0), g.value(0)
    g.set(Emission_Color=g.mix(up, (.05, .45, 1.0), (1.0, .36, .06)), Emission_Strength=g.n("Mix", {"data_type": "FLOAT"}, _0=up, _2=M["glow_bot"], _3=M["glow_top"])[0]); m, g = mat("dark", (.006, .006, .007), .8); M["dark"] = m
    m, g = mat("copper", (.92, .45, .24), .25, 1.0); M["copper"] = m; m, g = mat("solder", (.75, .76, .78), .18, 1.0); g.set(Normal=g.bump(g.n("TexNoise", Vector=g.obj(), Scale=22.0)[0], .3, .02)); M["solder"] = m
    for k, c in (("wr", (.55, .018, .012)), ("wk", (.012, .012, .014)), ("wy", (.75, .36, .02))): m, g = mat(k, c, .38, 0.0, Coat_Weight=.3); M[k] = m
    return M


def grille(R=.405, pitch=.066, hole=.0235, th=.010):
    """A real perforated disc: every hole is geometry, properly round, and none is cut by the rim."""
    parts = []; N = 36; A = [math.radians(10 * k) for k in range(N)]; hexr = pitch / math.sqrt(3); lim = R - .006
    O = np.array([[hexr * math.cos(math.pi / 6) / math.cos((a % (math.pi / 3)) - math.pi / 6) * math.cos(a + math.pi / 6), hexr * math.cos(math.pi / 6) / math.cos((a % (math.pi / 3)) - math.pi / 6) * math.sin(a + math.pi / 6)] for a in A])
    I = np.array([[hole * math.cos(a + math.pi / 6), hole * math.sin(a + math.pi / 6)] for a in A])
    for i in range(-8, 9):
        for j in range(-8, 9):
            c = np.array([pitch * (i + .5 * j), pitch * j * math.sqrt(3) / 2]); d = np.hypot(*c)
            if d > R + pitch * .4: continue
            if d + hole > lim - .004: parts.append((np.c_[O + c, np.full(N, th)], [tuple(range(N))], 1)); continue
            v = np.concatenate([np.c_[O + c, np.full(N, th)], np.c_[I + c, np.full(N, th)], np.c_[I + c, np.zeros(N)]]); f = [(k, (k + 1) % N, N + (k + 1) % N, N + k) for k in range(N)] + [(N + k, N + (k + 1) % N, 2 * N + (k + 1) % N, 2 * N + k) for k in range(N)]; parts.append((v, f, 1))
    v, f = lathe([(lim, 0), (lim, th * 1.02), (R + .05, th * 1.02), (R + .05, 0)], 96); parts.append((v, f, 1)); return merge(parts)


def transducer():
    """One speaker, front face at the origin looking along +Z."""
    if "transducer" in bpy.data.meshes: return bpy.data.meshes["transducer"]
    m = mats(); P = []; v, f = lathe([(.42, -.055), (.432, -.012), (.446, 0), (.470, .004), (.488, -.006), (.495, -.030), (.495, -.66), (.485, -.69), (.44, -.70), (.0, -.70)], 96); P.append((v, f, 0))
    v, f, i = grille(); v = v + (0, 0, -.045); P += [(v, f, 1)]; v, f = lathe([(.0, -.30), (.05, -.30), (.09, -.27), (.19, -.17), (.27, -.115), (.275, -.12), (.19, -.185), (.09, -.29)], 72); P.append((v, f, 2)); v, f = lathe([(.0, -.36), (.43, -.36), (.43, -.05)], 48); P.append((v, f, 3))
    for x in (-.25, .25): v, f = tube([(x, 0, -.69), (x, 0, -.95)], .028, 10); P.append((v, f, 4)); v, f = lathe([(.0, -.93), (.05, -.90), (.066, -.83), (.045, -.74), (.028, -.70)], 14); P.append((v + (x, 0, 0), f, 4))
    v, f, i = merge(P); o = mesh("transducer", v, f, [m["alu"], m["mesh"], m["cone"], m["dark"], m["solder"]], idx=i); me = o.data; me.set_sharp_from_angle(angle=math.radians(38)); bpy.data.objects.remove(o); me.name = "transducer"; return me


def bowl(top=True, parent=None):
    """One half: printed shell with a collar round every speaker, 36 speakers, wiring on the back."""
    m = mats(); root = empty("bowl_top" if top else "bowl_bot", parent=parent); root.rotation_euler = (0, 0, 0) if top else (math.pi, 0, 0); R = field.R0
    S = field.seats(True); t0, t1 = math.radians(4.6), math.radians(37.4); A = np.linspace(t0, t1, 26); prof = [((R + .20) * math.sin(a), (R + .20) * math.cos(a)) for a in A] + [((R + .30) * math.sin(t1 + .012), (R + .30) * math.cos(t1 + .012))] + [((R + .44) * math.sin(a), (R + .44) * math.cos(a)) for a in A[::-1]]
    v, f = lathe(prof, 160, True); P = [(v, f, 0)]
    for s in S:
        d = -s / np.linalg.norm(s); q = V(d).to_track_quat("Z", "Y").to_matrix(); v, f = lathe([(.500, -.10), (.512, -.085), (.600, -.085), (.615, -.10), (.63, -.50), (.500, -.50)], 48, True); P.append((v @ np.array(q).T + s, f, 0))
    r0 = (R + .32) * math.sin(t1); z0 = (R + .32) * math.cos(t1); v, f = lathe([(r0 - .10, z0 - .16), (r0 + .34, z0 - .16), (r0 + .40, z0 - .10), (r0 + .40, z0 + .10), (r0 + .34, z0 + .16), (r0 - .10, z0 + .16)], 160, True); P.append((v, f, 0))
    v, f, i = merge(P); sh = mesh("shell", v, f, [m["pla"]], parent=root); sh.data.set_sharp_from_angle(angle=math.radians(35)); T = transducer(); rng = np.random.default_rng(5)
    pins = []
    for s in S:
        o = link(bpy.data.objects.new("tx", T), root); d = -s / np.linalg.norm(s); o.location = s; o.rotation_mode = "QUATERNION"; o.rotation_quaternion = V(d).to_track_quat("Z", "Y") @ Quaternion((0, 0, 1), float(rng.uniform(-.25, .25))); w = np.array(o.rotation_quaternion.to_matrix()); pins.append([w @ np.array((x, 0, -.93)) + s for x in (-.25, .25)])
    j = 0; W = []
    for n, th in field.RING:                       # bus wire from pin to pin round each ring, one red and one black
        for c in (0, 1):
            p = [pins[j + k][c] for k in range(n)]; pts = []
            for k in range(n): a, b = p[k], p[(k + 1) % n]; mid = (a + b) / 2; pts += [a, mid * (1 + .018 + .012 * rng.random())]
            v, f = tube(curve(pts + [pts[0]], 8), .034, 8, False); W.append((v, f, c))
        j += n
    v, f, i = merge(W); mesh("bus", v, f, [m["wr"], m["wk"]], idx=i, parent=root); return root


def columns(parent=None, az=(90, 210, 330)):
    m = mats(); t1 = math.radians(37.4); r = (field.R0 + .32) * math.sin(t1) + .22; z = (field.R0 + .32) * math.cos(t1); P = []
    for a in az:
        a = math.radians(a); c = np.array((r * math.cos(a), r * math.sin(a), 0)); v, f = tube([c + (0, 0, h) for h in np.linspace(-z - 2.55, z + .3, 24)], lambda u: .27 + .10 * (abs(2 * u - 1) ** 6), 32); P.append((v, f, 0)); v, f = lathe([(0, 0), (.75, 0), (.78, .05), (.78, .22), (.70, .30), (0, .30)], 48); P.append((v + c + (0, 0, -z - 2.6), f, 0))
    v, f, i = merge(P); o = mesh("columns", v, f, [m["pla"]], parent=parent); o.data.set_sharp_from_angle(angle=math.radians(40)); return o


FLOOR = -((field.R0 + .32) * math.cos(math.radians(37.4)) + 2.6)


def levitator():
    r = empty("levitator"); return dict(root=r, top=bowl(True, r), bot=bowl(False, r), col=columns(r))


def sound(gain=1.0, front=None, sharp=1.6, clear=(.10, .75)):
    """The computed field as glowing air. Keys: top, bot (0..1 travelling waves from each bowl), phase (radians), stand (0..1 frozen layers)."""
    n = "field067"
    d = np.load(os.path.join(AS, "ant067", "field.npz")); T, S = d["top"].astype(np.float32), d["stand"].astype(np.float32); nz, nr = S.shape; px = np.ones((nz, nr, 4), np.float32); px[..., 0] = T[..., 0]; px[..., 1] = T[..., 1]; px[..., 2] = S; im = bpy.data.images.new(n, nr, nz, float_buffer=True, is_data=True); im.pixels.foreach_set(px.ravel()); im.pack()
    m = bpy.data.materials.new("sound"); m.use_nodes = True; g = NT(m); t = g.t; t.nodes.clear(); out = t.nodes.new("ShaderNodeOutputMaterial"); s = g.n("SeparateXYZ", _0=g.n("NewGeometry")["Position"]); r = g.m("SQRT", g.m("ADD", g.m("MULTIPLY", s[0], s[0]), g.m("MULTIPLY", s[1], s[1])))
    def look(zz): return g.n("SeparateColor", _0=g.n("TexImage", {"image": im, "extension": "EXTEND", "interpolation": "Cubic"}, Vector=g.n("CombineXYZ", X=g.m("DIVIDE", r, field.RM), Y=g.m("ADD", g.m("DIVIDE", zz, 2 * field.ZM), .5), Z=0.0)[0])[0])
    A, B = look(s[2]), look(g.m("MULTIPLY", s[2], -1.0)); K = {k: g.value(v) for k, v in dict(top=0, bot=0, phase=0, stand=0, gain=gain).items()}; co, si = g.m("COSINE", K["phase"]), g.m("SINE", K["phase"])
    wave = lambda c: g.m("ADD", g.m("MULTIPLY", c[0], co), g.m("MULTIPLY", c[1], si)); pos = lambda x, p: g.m("POWER", g.m("MAXIMUM", x, 0.0), p); edge = g.m("MULTIPLY", g.m("SUBTRACT", 1.0, g.m("POWER", g.m("MINIMUM", g.m("DIVIDE", r, 3.3), 1.0), 6.0)), g.m("SUBTRACT", 1.0, g.m("POWER", g.m("MINIMUM", g.m("DIVIDE", g.m("SQRT", g.m("ADD", g.m("MULTIPLY", r, r), g.m("MULTIPLY", s[2], s[2]))), 5.95), 1.0), 10.0)))
    a, b = g.m("MULTIPLY", pos(wave(A), sharp), K["top"]), g.m("MULTIPLY", pos(wave(B), sharp), K["bot"]); st = g.m("MULTIPLY", g.m("POWER", A[2], 1.7), K["stand"])
    def lit(c, x): return g.n("VectorMath", {"operation": "SCALE"}, _0=c, Scale=x)[0]
    col = g.n("VectorMath", {"operation": "ADD"}, _0=g.n("VectorMath", {"operation": "ADD"}, _0=lit((1.0, .33, .05), a), _1=lit((.04, .42, 1.0), b))[0], _1=lit(g.n("Mix", {"data_type": "VECTOR"}, _0=g.m("MINIMUM", st, 1.0), _4=(.10, .45, 1.0), _5=(.75, .95, 1.0))[1], g.m("MULTIPLY", st, 1.5)))[0]
    if front is not None:                                    # (direction lens -> subject, clear distance): the air in front of the subject stays clear
        d = np.array(front, float); d /= np.linalg.norm(d); dd = g.m("ADD", g.m("ADD", g.m("MULTIPLY", s[0], float(d[0])), g.m("MULTIPLY", s[1], float(d[1]))), g.m("MULTIPLY", s[2], float(d[2]))); edge = g.m("MULTIPLY", edge, g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=dd, From_Min=clear[0], From_Max=clear[1])[0])
    e = g.n("Emission", Color=col, Strength=g.m("MULTIPLY", g.m("MULTIPLY", edge, K["gain"]), 2.2)); t.links.new(e[0], out.inputs["Volume"])
    v, f = lathe([(0, -5.3), (3.3, -5.3), (3.3, 5.3), (0, 5.3)], 48); o = mesh("soundair", v, f, m, smooth=False); o.visible_shadow = False
    try: m.cycles.volume_sampling = "DISTANCE"
    except Exception: pass
    m.volume_intersection_method = "FAST" if hasattr(m, "volume_intersection_method") else None
    return o, K
