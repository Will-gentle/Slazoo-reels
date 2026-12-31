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
    c = g.n("HueSaturation", Saturation=sat, Value=1.0, Color=t.outputs[0])[0]; return vm(g, "SCALE", c, scale=g.m("ADD", .80, g.m("MULTIPLY", st, .40)))


def sky(sc, sun=(60, 8), jup=(0, 13), jsun=None, tilt=-14, lon=0.0, spin=0.0, sky_k=1.0, jup_k=1.0, night=0.0, stars=0.0, moon=None, sun_lamp=3.0, sun_col=(1, .80, .58), size=1.0, air=1.0, haze=(1.0, .0, .0), sun_disc=0.0, dust=1.0, below=(.02, .03, .04), frames=(0, 1500)):
    """sun, jup: (azimuth, elevation) in degrees. jsun: where the Sun is as Jupiter sees it (default: the same Sun).
    Returns the world with sockets to key: K["sky"], K["jup"], K["night"], K["stars"], K["moon_x"], K["moon_y"]."""
    w = bpy.data.worlds.new("sky70"); sc.world = w; w.node_tree.nodes.clear(); g = NT(w); K = {}
    S, J = direction(*sun), direction(*jup); SJ = V(jsun).normalized() if jsun is not None else S; d = g.n("TexCoord")["Generated"]
    z = g.n("SeparateXYZ", _0=d)[2]; up = g.m("MAXIMUM", z, 0.0)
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
    # the air dims and reddens it low down
    path = g.m("DIVIDE", 1.0, g.m("ADD", up, .06)); T = g.n("CombineXYZ", X=g.m("EXPONENT", g.m("MULTIPLY", path, -.030 * air)), Y=g.m("EXPONENT", g.m("MULTIPLY", path, -.055 * air)), Z=g.m("EXPONENT", g.m("MULTIPLY", path, -.105 * air)))[0]
    jc = vm(g, "MULTIPLY", jc, T); K["hit"] = hit
    # stars, hidden behind it
    env = g.t.nodes.new("ShaderNodeTexEnvironment"); env.image = bpy.data.images.load(lib.A("planets", "8k_stars_milky_way.jpg"), check_existing=True); g.put(env.inputs[0], g.n("Mapping", Vector=d, Rotation=(.7, .35, 2.4))[0])
    st = vm(g, "SCALE", vm(g, "MULTIPLY", env.outputs[0], env.outputs[0]), scale=g.m("MULTIPLY", K["stars"], g.m("MULTIPLY", g.m("SUBTRACT", 1.0, hit), g.m("MULTIPLY", up, 5.0, clamp=True))))
    tot = vm(g, "ADD", vm(g, "ADD", airl, jc), st)
    if moon is not None:                                        # the real Moon at the same distance, crossing in front
        K["moon_x"], K["moon_y"] = g.value(moon[0]), g.value(moon[1]); f_ = J; mx = g.m("DIVIDE", vm(g, "DOT_PRODUCT", d, r_), vm(g, "DOT_PRODUCT", d, f_)); my = g.m("DIVIDE", vm(g, "DOT_PRODUCT", d, u_), vm(g, "DOT_PRODUCT", d, f_)); q = math.tan(MOON_ANG)
        a, b = g.m("DIVIDE", g.m("SUBTRACT", mx, K["moon_x"]), q), g.m("DIVIDE", g.m("SUBTRACT", my, K["moon_y"]), q); rr = g.m("ADD", g.m("MULTIPLY", a, a), g.m("MULTIPLY", b, b)); inn = g.m("MULTIPLY", g.m("SUBTRACT", 1.0, rr), 14.0, clamp=True); h = g.m("SQRT", g.m("MAXIMUM", g.m("SUBTRACT", 1.0, rr), 0.0))
        im = g.t.nodes.new("ShaderNodeTexImage"); im.image = bpy.data.images.load(lib.A("planets", "8k_moon.jpg"), check_existing=True); g.put(im.inputs[0], g.n("CombineXYZ", X=g.m("ADD", .5, g.m("DIVIDE", g.m("ARCTAN2", a, h), 2 * math.pi)), Y=g.m("ADD", .5, g.m("DIVIDE", g.m("ARCSINE", g.m("MINIMUM", g.m("MAXIMUM", b, -1.0), 1.0)), math.pi)), Z=0.0)[0])
        SL = V((SJ.dot(r_), SJ.dot(u_), -SJ.dot(f_))); ml = g.m("MAXIMUM", g.m("ADD", g.m("ADD", g.m("MULTIPLY", a, SL.x), g.m("MULTIPLY", b, SL.y)), g.m("MULTIPLY", h, SL.z)), 0.0)
        mc = vm(g, "SCALE", im.outputs[0], scale=g.m("MULTIPLY", g.m("POWER", ml, .7), g.m("MULTIPLY", K["jup"], .42))); tot = g.mix(g.m("MULTIPLY", inn, g.m("GREATER_THAN", vm(g, "DOT_PRODUCT", d, f_), 0.0)), tot, vm(g, "ADD", mc, airl))
    if sun_disc:                                                # the Sun itself, hidden wherever Jupiter is in the way
        ca = vm(g, "DOT_PRODUCT", d, S); ang = g.m("ARCCOSINE", g.m("MINIMUM", ca, .9999999)); K["sun_ang"] = ang
        sd = g.m("ADD", g.m("MULTIPLY", g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=ang, From_Min=math.radians(.30), From_Max=math.radians(.24))[0], 1.0), g.m("DIVIDE", .000022, g.m("ADD", .00004, g.m("POWER", ang, 2.0))))
        tot = vm(g, "ADD", tot, vm(g, "SCALE", (1, .93, .82), scale=g.m("MULTIPLY", g.m("MULTIPLY", sd, K["sun"]), g.m("SUBTRACT", 1.0, hit))))
    tot = g.mix(g.m("MULTIPLY", z, -40.0, clamp=True), tot, (*below, 1))
    bg = g.n("Background", Color=tot, Strength=1.0)[0]; g.n("OutputWorld", Surface=bg); w.cycles.sampling_method = "MANUAL"; w.cycles.sample_map_resolution = 2048
    if sun_lamp:
        l = bpy.data.lights.new("sun", "SUN"); l.energy = sun_lamp; l.angle = math.radians(.6); l.color = sun_col; o = link(bpy.data.objects.new("sun", l)); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = S.to_track_quat("Z", "Y"); K["sun_ob"] = o
    K["world"], K["J"], K["S"], K["r"], K["u"], K["pole"] = w, J, S, r_, u_, pole; K["g"] = g; K["tot"] = tot; return K


def _curves(idb):
    t = idb.node_tree; ad = t.animation_data
    if not ad or not ad.action: return []
    a = ad.action
    try: return [fc for la in a.layers for st in la.strips for cb in st.channelbags for fc in cb.fcurves]
    except AttributeError: return list(a.fcurves)
