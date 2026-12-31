"""Jupiter in the Earth's sky, for reel 070. Real scale: at 384,400 km Jupiter is 21.4 degrees wide (the Moon 0.52).
One world shader holds everything, so the sea, wet sand and glass reflect it too:
  sky(): Blender's physical sky lit by the Sun, a second one lit by Jupiter itself, stars, the Moon for comparison,
  and Jupiter as a ray-traced squashed sphere (real map, moving clouds, its own day and night side), seen through the air."""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(os.path.dirname(HERE), "r067")]
from kit import *

R_ANG = math.radians(21.437 / 2); MOON_ANG = math.radians(.518 / 2)


def direction(az, el):
    """az in degrees from +Y towards +X, el above the horizon."""
    a, e = math.radians(az), math.radians(el); return V((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))


def vm(g, op, a, b=None, scale=None):
    x = g.t.nodes.new("ShaderNodeVectorMath"); x.operation = op
    for i, q in enumerate((a, b)):
        if q is not None: g.put(x.inputs[i], tuple(q) if isinstance(q, V) else q)
    if scale is not None: g.put(x.inputs["Scale"], scale)
    return x.outputs["Value"] if op in ("DOT_PRODUCT", "LENGTH", "DISTANCE") else x.outputs[0]


def jupiter_color(g, N, pole, lon=0.0, W=0.0, flow=1.0, img="8k_jupiter.jpg", sat=1.12):
    """N: unit normal on the globe. Map colour with fine turbulence added so close-ups hold up."""
    p = V(pole).normalized(); e1 = p.cross(V((0, 0, 1)) if abs(p.z) < .9 else V((0, 1, 0))).normalized(); e2 = p.cross(e1)
    x, y, z = (vm(g, "DOT_PRODUCT", N, q) for q in (e1, e2, p))
    lo = g.m("ADD", g.m("DIVIDE", g.m("ARCTAN2", y, x), 2 * math.pi), g.m("ADD", .5, lon)); la = g.m("ADD", .5, g.m("DIVIDE", g.m("ARCSINE", g.m("MINIMUM", g.m("MAXIMUM", z, -1.0), 1.0)), math.pi))
    q = g.n("CombineXYZ", X=g.m("MULTIPLY", lo, 60.0), Y=g.m("MULTIPLY", la, 90.0), Z=0.0)[0]
    n1 = g.n("TexNoise", {"noise_dimensions": "4D"}, Vector=q, W=W, Scale=1.0, Detail=5.0, Roughness=.6)["Color"]; w = vm(g, "SUBTRACT", n1, (.5, .5, .5))
    uv = vm(g, "ADD", g.n("CombineXYZ", X=lo, Y=la, Z=0.0)[0], vm(g, "MULTIPLY", w, (.0055 * flow, .0022 * flow, 0)))
    t = g.t.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(lib.A("planets", img), check_existing=True); t.interpolation = "Cubic"; t.extension = "REPEAT"; g.put(t.inputs[0], uv)
    st = g.n("TexNoise", {"noise_dimensions": "4D"}, Vector=vm(g, "ADD", vm(g, "MULTIPLY", q, (.7, 5.0, 1)), vm(g, "SCALE", w, scale=1.4)), W=W, Scale=2.0, Detail=6.0, Roughness=.65)[0]      # fine streaks along the winds
    c = g.n("HueSaturation", Saturation=sat, Value=1.0, Color=t.outputs[0])[0]; c = vm(g, "MULTIPLY", c, (1.06, .985, .86)); lum = g.n("RGBToBW", Color=c)[0]; c = vm(g, "SCALE", c, scale=g.m("POWER", g.m("MULTIPLY", g.m("MAXIMUM", lum, .02), 1.75), .75))      # deeper belts
    return vm(g, "SCALE", c, scale=g.m("ADD", .78, g.m("MULTIPLY", st, .44)))


def sky(sc, sun=(60, 8), jup=(0, 13), jsun=None, tilt=-14, lon=0.0, spin=0.0, sky_k=1.0, jup_k=1.0, night=0.0, stars=0.0, moon=None, sun_lamp=3.0, sun_col=(1, .80, .58), size=1.0, air=1.0, haze=(1.0, .0, .0), sun_disc=0.0, dust=1.0, below=(.02, .03, .04), frames=(0, 1500), cloud=0.0, cloud_col=(1.0, .62, .44), cloud_k=.30, cloud_seed=0.0, jlamp=0.0, jcol=(1.0, .93, .84), sun_keys=None, ring=0.0, disc=0.0, ring_w=.0075):
    """sun, jup: (azimuth, elevation) in degrees. jsun: where the Sun is as Jupiter sees it (default: the same Sun).
    Returns the world with sockets to key: K["sky"], K["jup"], K["night"], K["stars"], K["moon_x"], K["moon_y"]."""
    w = bpy.data.worlds.new("sky70"); sc.world = w; w.node_tree.nodes.clear(); g = NT(w); K = {}
    S, J = direction(*sun), direction(*jup); SJ = V(jsun).normalized() if jsun is not None else S; SV = None; d = g.n("TexCoord")["Generated"]
    z = g.n("SeparateXYZ", _0=d)[2]; up = g.m("MAXIMUM", z, 0.0)
    if sun_keys:                                                # the Sun moves: [(frame, az, el)]
        q3 = [g.value(0.0) for _ in range(3)]
        for f_, az_, el_ in sun_keys:
            for q_, c_ in zip(q3, direction(az_, el_)): key(q_, [(f_, c_)])
        for fc in _curves(w):
            for p_ in fc.keyframe_points: p_.interpolation = "LINEAR"
        SV = vm(g, "NORMALIZE", g.n("CombineXYZ", X=q3[0], Y=q3[1], Z=q3[2])[0]); SJ = SV
    for k, v in (("sky", sky_k), ("jup", jup_k), ("night", night), ("stars", stars), ("sun", sun_disc)): K[k] = g.value(v)
    # air: Blender's physical sky for the real Sun, and again for Jupiter's light
    def phys(az, el, turb):
        t = g.t.nodes.new("ShaderNodeTexSky"); t.sky_type = "MULTIPLE_SCATTERING"; t.sun_disc = False; t.sun_elevation = math.radians(el); t.sun_rotation = math.radians(az); t.altitude = 0
        for a, v in (("air_density", air), ("aerosol_density", turb), ("dust_density", turb), ("ozone_density", 1.6)):
            if hasattr(t, a): setattr(t, a, v)
        return t.outputs[0]
    day = vm(g, "SCALE", phys(sun[0], sun[1], dust), scale=K["sky"]); ngt = vm(g, "SCALE", phys(jup[0], max(jup[1], 3), .6), scale=K["night"]); airl = vm(g, "ADD", day, ngt)
    # Jupiter: ray against a sphere flattened by 6.5 percent along its pole
    r_ = J.cross(V((0, 0, 1))).normalized(); u_ = r_.cross(J); ti = math.radians(tilt); pole = (u_ * math.cos(ti) + r_ * math.sin(ti)).normalized(); s = math.sin(R_ANG) * size; k = 1 / .935 - 1
    dp = vm(g, "ADD", d, vm(g, "SCALE", pole, scale=g.m("MULTIPLY", vm(g, "DOT_PRODUCT", d, pole), k))); Jp = J + pole * (J.dot(pole) * k)
    A = vm(g, "DOT_PRODUCT", dp, dp); B = vm(g, "DOT_PRODUCT", dp, Jp); C = Jp.dot(Jp) - s * s; D = g.m("SUBTRACT", g.m("MULTIPLY", B, B), g.m("MULTIPLY", A, C)); t = g.m("DIVIDE", g.m("SUBTRACT", B, g.m("SQRT", g.m("MAXIMUM", D, 0.0))), A)
    N = vm(g, "NORMALIZE", vm(g, "SUBTRACT", vm(g, "SCALE", dp, scale=t), Jp)); hit = g.m("MULTIPLY", g.m("MULTIPLY", D, 1 / (s * s * .02), clamp=True), g.m("GREATER_THAN", B, 0.0))
    Wv = g.value(0.0); key(Wv, [(0, 0.0), (1800, 9.0)]); lon_ = g.value(lon); key(lon_, [(frames[0], lon), (frames[1], lon + spin * (frames[1] - frames[0]) / 30 / 360)]) if spin else None
    for fc in _curves(w): 
        for p in fc.keyframe_points: p.interpolation = "LINEAR"
    c = jupiter_color(g, N, pole, lon_, Wv); mu0 = vm(g, "DOT_PRODUCT", N, SJ); mu = g.m("MAXIMUM", g.m("MULTIPLY", vm(g, "DOT_PRODUCT", N, d), -1.0), 0.0)
    lit = g.m("MULTIPLY", g.m("POWER", g.m("MULTIPLY", g.m("ADD", mu0, .045), 1 / 1.045, clamp=True), .82), g.m("POWER", g.m("MAXIMUM", mu, .02), .22))
    jc = vm(g, "SCALE", vm(g, "MULTIPLY", c, g.ramp(lit, [(0, (1.0, .62, .42)), (.18, (1.0, .84, .70)), (.5, (1, 1, 1))])), scale=g.m("MULTIPLY", g.m("MULTIPLY", lit, hit), K["jup"]))
    rim = g.m("MULTIPLY", g.m("MULTIPLY", hit, g.m("POWER", g.m("SUBTRACT", 1.0, mu), 7.0)), g.m("MULTIPLY", g.m("ADD", mu0, .22), .9, clamp=True)); jc = vm(g, "ADD", jc, vm(g, "SCALE", (.55, .62, .80), scale=g.m("MULTIPLY", rim, g.m("MULTIPLY", K["jup"], .30))))      # its own haze at the lit edge
    if ring:                                                    # with the Sun behind it, every sunset on Jupiter at once: a thin red-gold ring of bent light
        K["ring"] = g.value(ring); aj = g.m("ARCCOSINE", g.m("MINIMUM", vm(g, "DOT_PRODUCT", d, J), .9999999)); ed_ = g.m("SQRT", g.m("MAXIMUM", g.m("SUBTRACT", 1.0, g.m("DIVIDE", D, s * s * .985)), 0.0)); r1 = g.m("SUBTRACT", ed_, 1.0)
        out_ = g.m("SUBTRACT", g.m("DIVIDE", aj, R_ANG * size), 1.0); th = g.m("EXPONENT", g.m("MULTIPLY", g.m("POWER", g.m("DIVIDE", r1, ring_w), 2.0), -1.0)); ha = g.m("MULTIPLY", g.m("EXPONENT", g.m("MULTIPLY", g.m("ABSOLUTE", out_), -9.0)), .045); nz_ = g.n("TexNoise", Vector=N, Scale=2.6, Detail=6.0, Roughness=.62)[0]
        toward = g.m("POWER", g.m("MAXIMUM", vm(g, "DOT_PRODUCT", vm(g, "NORMALIZE", vm(g, "SUBTRACT", d, J)), vm(g, "NORMALIZE", vm(g, "SUBTRACT", SJ, J)) if SV is not None else (0, 0, 1)), 0.0), 5.0) if SV is not None else 0.0
        am = g.m("MULTIPLY", K["ring"], g.m("ADD", g.m("MULTIPLY", g.m("MULTIPLY", g.m("POWER", g.m("MULTIPLY", nz_, 1.85), 3.2), .80), 1.0), g.m("MULTIPLY", toward, 2.6)))
        ringc = vm(g, "ADD", vm(g, "SCALE", (1.0, .30, .085), scale=g.m("MULTIPLY", th, am)), vm(g, "SCALE", (1.0, .36, .16), scale=g.m("MULTIPLY", ha, am)))
    # the air dims and reddens it low down
    path = g.m("DIVIDE", 1.0, g.m("ADD", up, .06)); T = g.n("CombineXYZ", X=g.m("EXPONENT", g.m("MULTIPLY", path, -.030 * air)), Y=g.m("EXPONENT", g.m("MULTIPLY", path, -.055 * air)), Z=g.m("EXPONENT", g.m("MULTIPLY", path, -.105 * air)))[0]
    jc = vm(g, "MULTIPLY", jc, T); K["hit"] = hit
    if ring: jc = vm(g, "ADD", jc, ringc)
    # stars, hidden behind it
    env = g.t.nodes.new("ShaderNodeTexEnvironment"); env.image = bpy.data.images.load(lib.A("planets", "8k_stars_milky_way.jpg"), check_existing=True); g.put(env.inputs[0], g.n("Mapping", Vector=d, Rotation=(.7, .35, 2.4))[0])
    st = vm(g, "SCALE", vm(g, "MULTIPLY", env.outputs[0], env.outputs[0]), scale=g.m("MULTIPLY", K["stars"], g.m("MULTIPLY", g.m("SUBTRACT", 1.0, hit), g.m("MULTIPLY", up, 5.0, clamp=True))))
    if disc:                                                    # a dark planet still has to read as a planet: dim the air in front of it, keep a ghost of the bands
        K["disc"] = g.value(disc); airl_ = vm(g, "ADD", vm(g, "SCALE", airl, scale=g.m("SUBTRACT", 1.0, g.m("MULTIPLY", hit, K["disc"]))), vm(g, "SCALE", vm(g, "MULTIPLY", airl, c), scale=g.m("MULTIPLY", g.m("MULTIPLY", hit, K["disc"]), .62)))
    else: airl_ = airl
    tot = vm(g, "ADD", vm(g, "ADD", airl_, jc), st)
    if moon is not None:                                        # the real Moon at the same distance, crossing in front
        K["moon_x"], K["moon_y"] = g.value(moon[0]), g.value(moon[1]); f_ = J; mx = g.m("DIVIDE", vm(g, "DOT_PRODUCT", d, r_), vm(g, "DOT_PRODUCT", d, f_)); my = g.m("DIVIDE", vm(g, "DOT_PRODUCT", d, u_), vm(g, "DOT_PRODUCT", d, f_)); q = math.tan(MOON_ANG)
        a, b = g.m("DIVIDE", g.m("SUBTRACT", mx, K["moon_x"]), q), g.m("DIVIDE", g.m("SUBTRACT", my, K["moon_y"]), q); rr = g.m("ADD", g.m("MULTIPLY", a, a), g.m("MULTIPLY", b, b)); inn = g.m("MULTIPLY", g.m("SUBTRACT", 1.0, rr), 14.0, clamp=True); h = g.m("SQRT", g.m("MAXIMUM", g.m("SUBTRACT", 1.0, rr), 0.0))
        im = g.t.nodes.new("ShaderNodeTexImage"); im.image = bpy.data.images.load(lib.A("planets", "8k_moon.jpg"), check_existing=True); g.put(im.inputs[0], g.n("CombineXYZ", X=g.m("ADD", .5, g.m("DIVIDE", g.m("ARCTAN2", a, h), 2 * math.pi)), Y=g.m("ADD", .5, g.m("DIVIDE", g.m("ARCSINE", g.m("MINIMUM", g.m("MAXIMUM", b, -1.0), 1.0)), math.pi)), Z=0.0)[0])
        SL = V((SJ.dot(r_), SJ.dot(u_), -SJ.dot(f_))); ml = g.m("MAXIMUM", g.m("ADD", g.m("ADD", g.m("MULTIPLY", a, SL.x), g.m("MULTIPLY", b, SL.y)), g.m("MULTIPLY", h, SL.z)), 0.0)
        mc = vm(g, "SCALE", im.outputs[0], scale=g.m("MULTIPLY", g.m("POWER", ml, .7), g.m("MULTIPLY", K["jup"], .42))); K["moon_k"] = g.value(moon[2] if len(moon) > 2 else 1.0); mc = vm(g, "SCALE", im.outputs[0], scale=g.m("MULTIPLY", g.m("POWER", ml, .7), g.m("MULTIPLY", K["moon_k"], .42 * jup_k if len(moon) < 3 else 1.0))); tot = g.mix(g.m("MULTIPLY", g.m("MULTIPLY", inn, g.m("MULTIPLY", K["moon_k"], 1e4, clamp=True)), g.m("GREATER_THAN", vm(g, "DOT_PRODUCT", d, f_), 0.0)), tot, vm(g, "ADD", mc, airl))
    if sun_disc:                                                # the Sun itself, hidden wherever Jupiter is in the way
        ca = vm(g, "DOT_PRODUCT", d, SV if SV is not None else S); ang = g.m("ARCCOSINE", g.m("MINIMUM", ca, .9999999)); K["sun_ang"] = ang
        sd = g.m("ADD", g.m("MULTIPLY", g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=ang, From_Min=math.radians(.30), From_Max=math.radians(.24))[0], 1.0), g.m("DIVIDE", .0000016, g.m("ADD", .000010, g.m("POWER", ang, 2.3))))
        tot = vm(g, "ADD", tot, vm(g, "SCALE", (1, .93, .82), scale=g.m("MULTIPLY", g.m("MULTIPLY", sd, K["sun"]), g.m("SUBTRACT", 1.0, hit))))
    if cloud:                                                   # thin evening cloud, nearer than the planet
        K["cloud"] = g.value(cloud); drift = g.value(cloud_seed); key(drift, [(0, cloud_seed), (3000, cloud_seed + 1.6)])
        for fc in _curves(w):
            for p_ in fc.keyframe_points: p_.interpolation = "LINEAR"
        inv = g.m("DIVIDE", 1.0, g.m("ADD", up, .035)); xy = g.n("CombineXYZ", X=g.m("MULTIPLY", g.n("SeparateXYZ", _0=d)[0], inv), Y=g.m("MULTIPLY", inv, .55), Z=drift)[0]
        wa = g.n("TexNoise", Vector=xy, Scale=.55, Detail=4.0)["Color"]; q_ = vm(g, "ADD", xy, vm(g, "SCALE", wa, scale=1.3)); cn = g.n("TexNoise", Vector=q_, Scale=.62, Detail=9.0, Roughness=.60)[0]; cn2 = g.n("TexNoise", Vector=vm(g, "ADD", q_, (.10, .06, 0)), Scale=.62, Detail=9.0, Roughness=.60)[0]
        band = g.m("MULTIPLY", g.m("MULTIPLY", up, 26.0, clamp=True), g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=up, From_Min=.44, From_Max=.10)[0]); den = g.m("MULTIPLY", g.m("MULTIPLY", g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=cn, From_Min=.50, From_Max=.74)[0], band), K["cloud"], clamp=True)
        li = g.m("ADD", .62, g.m("MULTIPLY", g.m("SUBTRACT", cn, cn2), 7.0), clamp=True); tot = g.mix(den, tot, vm(g, "ADD", vm(g, "SCALE", cloud_col, scale=g.m("MULTIPLY", li, cloud_k)), vm(g, "SCALE", airl, scale=.65)))
    tot = g.mix(g.m("MULTIPLY", z, -40.0, clamp=True), tot, (*below, 1))
    bg = g.n("Background", Color=tot, Strength=1.0)[0]; g.n("OutputWorld", Surface=bg); w.cycles.sampling_method = "MANUAL"; w.cycles.sample_map_resolution = 2048
    if sun_lamp:
        l = bpy.data.lights.new("sun", "SUN"); l.energy = sun_lamp; l.angle = math.radians(.6); l.color = sun_col; o = link(bpy.data.objects.new("sun", l)); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = S.to_track_quat("Z", "Y"); K["sun_ob"] = o
    if jlamp:                                                   # Jupiter's own light on the ground: a soft 21-degree source, so shadows have gentle edges
        l = bpy.data.lights.new("jup_light", "SUN"); l.energy = jlamp; l.angle = math.radians(15); l.color = jcol; o = link(bpy.data.objects.new("jup_light", l)); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = J.to_track_quat("Z", "Y"); o.visible_glossy = False; K["jlamp"] = l
    K["world"], K["J"], K["S"], K["r"], K["u"], K["pole"] = w, J, S, r_, u_, pole; K["g"] = g; K["tot"] = tot; return K


def _curves(idb):
    t = idb.node_tree; ad = t.animation_data
    if not ad or not ad.action: return []
    a = ad.action
    try: return [fc for la in a.layers for st in la.strips for cb in st.channelbags for fc in cb.fcurves]
    except AttributeError: return list(a.fcurves)
