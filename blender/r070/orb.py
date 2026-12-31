"""Space set for reel 070: Jupiter, Earth and Io as real globes. One unit = 1,000 km unless a shot says otherwise."""
from land import *
from land import _curves, _lin


def space(sc, sun, stars=.25, sun_e=3.4, fill=.0015):
    w = bpy.data.worlds.new("space"); sc.world = w; w.node_tree.nodes.clear(); g = NT(w); d = g.n("TexCoord")["Generated"]; e = g.t.nodes.new("ShaderNodeTexEnvironment"); e.image = bpy.data.images.load(lib.A("planets", "8k_stars_milky_way.jpg"), check_existing=True); g.put(e.inputs[0], g.n("Mapping", Vector=d, Rotation=(.7, .35, 2.4))[0]); c = vm(g, "ADD", vm(g, "SCALE", vm(g, "MULTIPLY", e.outputs[0], e.outputs[0]), scale=stars), (fill, fill * 1.1, fill * 1.4)); g.n("OutputWorld", Surface=g.n("Background", Color=c)[0])
    S = V(sun).normalized(); l = bpy.data.lights.new("sun", "SUN"); l.energy = sun_e; l.angle = math.radians(.55); l.color = (1, .97, .93); o = link(bpy.data.objects.new("sun", l)); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = S.to_track_quat("Z", "Y"); return S


def ball(name, R, loc, m_, seg=256, squash=1.0, parent=None):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1.0); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.shade_smooth(); me.materials.append(m_); o = link(bpy.data.objects.new(name, me), parent); o.location = loc; o.scale = (R, R, R * squash); return o


def jupiter(R=71.492, loc=(0, 0, 0), lon=0.0, tilt=(0, -16), spin=0.0, gain=1.0, flow=1.0):
    m, g = mat("jup", (.8, .7, .6), 1.0, Specular_IOR_Level=0.0); N = vm(g, "NORMALIZE", g.obj()); L = g.value(lon); W = g.value(0.0); key(L, [(0, lon), (1500, lon + spin * 50)]); key(W, [(0, 0.0), (1800, 9.0)]); _lin(m); c = jupiter_color(g, N, (0, 0, 1), L, W, flow)
    g.set(Base_Color=vm(g, "SCALE", c, scale=gain * .95)); f = g.n("LayerWeight", Blend=.5)["Facing"]; g.set(Base_Color=g.mix(g.m("MULTIPLY", g.m("POWER", f, 3.5), .85), vm(g, "SCALE", c, scale=gain * .95), (.10, .085, .08, 1)))      # limb darkening
    o = ball("jupiter", R, loc, m, 384, .935); o.rotation_euler = (math.radians(tilt[0]), math.radians(tilt[1]), 0); return o


def tex_ll(g, img, N, lon=0.0, color=True):
    s = g.n("SeparateXYZ", _0=N); t = g.t.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(lib.A("planets", img), check_existing=True); t.interpolation = "Cubic"
    if not color: t.image.colorspace_settings.name = "Non-Color"
    g.put(t.inputs[0], g.n("CombineXYZ", X=g.m("ADD", g.m("DIVIDE", g.m("ARCTAN2", s[1], s[0]), 2 * math.pi), g.m("ADD", .5, lon)), Y=g.m("ADD", .5, g.m("DIVIDE", g.m("ARCSINE", g.m("MINIMUM", g.m("MAXIMUM", s[2], -1.0), 1.0)), math.pi)), Z=0.0)[0]); return t.outputs[0]


def earth(S, R=6.371, loc=(0, 0, 0), lon=0.0, rot=(0, -23, 0), clouds=1.0, air=1.0, night=1.0, spin=0.0, shine=(0, 0, 0)):
    """Day side, city lights, moving cloud with its own shadow, sea glint, and a thin blue shell of air."""
    m = bpy.data.materials.new("earth"); m.node_tree.nodes.clear(); g = NT(m); geo = g.n("NewGeometry"); n_, inc = geo["Normal"], geo["Incoming"]; N = vm(g, "NORMALIZE", g.obj()); L = g.value(lon); key(L, [(0, lon), (1500, lon + spin * 50)]); _lin(m); day = tex_ll(g, "8k_earth_daymap.jpg", N, L); cl = g.n("RGBToBW", Color=tex_ll(g, "8k_earth_clouds.jpg", N, g.m("ADD", L, .013)))[0]; ni = tex_ll(g, "8k_earth_nightmap.jpg", N, L)
    mu0 = vm(g, "DOT_PRODUCT", n_, S); lit = g.m("POWER", g.m("MAXIMUM", g.m("ADD", mu0, .03), 0.0), .8); mu = g.m("MAXIMUM", vm(g, "DOT_PRODUCT", n_, inc), .02); s = g.n("SeparateColor", Color=day); sea = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=g.m("SUBTRACT", s[2], g.m("MULTIPLY", s[0], 1.15)), From_Min=.005, From_Max=.045)[0]
    c = g.mix(sea, vm(g, "SCALE", day, scale=1.35), (.010, .035, .085, 1)); hv = vm(g, "NORMALIZE", vm(g, "ADD", inc, S)); gl = g.m("MULTIPLY", g.m("POWER", g.m("MAXIMUM", vm(g, "DOT_PRODUCT", hv, n_), 0.0), 90.0), g.m("MULTIPLY", sea, .9)); c = vm(g, "ADD", c, vm(g, "SCALE", (1, .92, .8), scale=gl)); ck = g.m("MULTIPLY", g.m("POWER", cl, .85), 1.15 * clouds, clamp=True); c = g.mix(ck, c, (.92, .94, .97, 1)); base_ = c
    c = vm(g, "SCALE", vm(g, "MULTIPLY", c, g.ramp(lit, [(0, (1, .42, .20)), (.22, (1, .80, .62)), (.5, (1, 1, 1))])), scale=g.m("MULTIPLY", lit, 1.15)); nk = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=mu0, From_Min=.02, From_Max=-.16)[0]
    c = vm(g, "ADD", c, vm(g, "SCALE", vm(g, "MULTIPLY", ni, (1.0, .72, .40)), scale=g.m("MULTIPLY", g.m("MULTIPLY", nk, g.m("SUBTRACT", 1.0, g.m("MULTIPLY", ck, .8))), 1.6 * night)))
    if any(shine): c = vm(g, "ADD", c, vm(g, "SCALE", vm(g, "MULTIPLY", base_, (1, .86, .72)), scale=g.m("MULTIPLY", g.m("MAXIMUM", vm(g, "DOT_PRODUCT", n_, V(shine).normalized()), 0.0), V(shine).length)))      # light bounced off Jupiter
    t = g.m("SUBTRACT", 1.0, g.m("EXPONENT", g.m("DIVIDE", -.09 * air, mu))); c = vm(g, "ADD", vm(g, "SCALE", c, scale=g.m("SUBTRACT", 1.0, t)), vm(g, "SCALE", (.28, .52, 1.0), scale=g.m("MULTIPLY", t, g.m("ADD", .006, g.m("MULTIPLY", lit, .85))))); g.n("OutputMaterial", Surface=g.n("Emission", Color=c)[0]); m.cycles.emission_sampling = "NONE"; o = ball("earth", R, loc, m, 320); o.rotation_euler = [math.radians(q) for q in rot]
    a = bpy.data.materials.new("air"); a.node_tree.nodes.clear(); g = NT(a); geo = g.n("NewGeometry"); mu = g.m("ABSOLUTE", vm(g, "DOT_PRODUCT", geo["Normal"], geo["Incoming"])); k = g.m("MULTIPLY", g.m("POWER", g.m("MULTIPLY", mu, 3.1, clamp=True), 2.6), g.m("MAXIMUM", g.m("ADD", vm(g, "DOT_PRODUCT", geo["Normal"], S), .22), 0.0)); k = g.m("MULTIPLY", k, geo["Backfacing"]); g.n("OutputMaterial", Surface=g.n("AddShader", _0=g.n("BsdfTransparent")[0], _1=g.n("Emission", Color=(.24, .50, 1.0, 1), Strength=g.m("MULTIPLY", k, 1.25 * air))[0])[0]); a.cycles.emission_sampling = "NONE"; q = ball("air", R * 1.045, loc, a, 192); q.visible_shadow = False; return o, q


def io(R=1.8216, loc=(0, 0, 0), lon=0.0, rot=(0, 0, 0), glow=0.0, sat=.95, spin=0.0, bump=.012, S=None):
    m, g = mat("io", (.8, .7, .3), .9, Specular_IOR_Level=.2); N = vm(g, "NORMALIZE", g.obj()); L = g.value(lon); key(L, [(0, lon), (1500, lon + spin * 50)]); _lin(m); c = tex_ll(g, "io_8k.jpg", N, L); lum = g.n("RGBToBW", Color=c)[0]; q = g.n("TexNoise", Vector=N, Scale=60.0, Detail=9.0, Roughness=.62)[0]
    c2 = g.n("HueSaturation", Saturation=sat, Value=1.55, Color=vm(g, "MULTIPLY", c, (1.14, .98, .86)))[0]; c2 = vm(g, "SCALE", c2, scale=g.m("ADD", .72, g.m("MULTIPLY", q, .56))); g.set(Base_Color=c2, Normal=g.bump(g.m("ADD", lum, g.m("MULTIPLY", q, .35)), .55, bump * R))
    if glow:
        k = g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=lum, From_Min=.085, From_Max=.035)[0]; vo = g.t.nodes.new("ShaderNodeTexVoronoi"); g.put(vo.inputs["Vector"], vm(g, "ADD", N, vm(g, "SCALE", g.n("TexNoise", Vector=N, Scale=40.0, Detail=3.0)["Color"], scale=.05))); g.put(vo.inputs["Scale"], 13.0); rnd = g.n("SeparateColor", Color=vo.outputs["Color"])[0]; k = g.m("MAXIMUM", k, g.m("MULTIPLY", g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=vo.outputs["Distance"], From_Min=.19, From_Max=.05)[0], g.m("GREATER_THAN", rnd, .15))); fl = g.n("TexNoise", {"noise_dimensions": "4D"}, Vector=N, W=L, Scale=90.0, Detail=5.0)[0]; g.set(Emission_Color=(1.0, .30, .055, 1), Emission_Strength=g.m("MULTIPLY", g.m("MULTIPLY", k, g.m("POWER", g.m("MULTIPLY", fl, 1.8), 4.0)), glow))
    o = ball("io", R, loc, m, 320); o.rotation_euler = [math.radians(v) for v in rot]; return o


def fountain(parent_loc, R, lat, lon, h=.17, wide=1.25, k=1.0, col=(.62, .72, 1.0)):
    """An umbrella plume: gas thrown up and falling back in ballistic arcs, thin as smoke."""
    n = V((math.cos(lat) * math.cos(lon), math.cos(lat) * math.sin(lon), math.sin(lat))); H = h * R; m = bpy.data.materials.new("plume"); m.node_tree.nodes.clear(); g = NT(m); p = g.obj(); s = g.n("SeparateXYZ", _0=p); a = g.m("ARCTAN2", s[1], s[0]); z = g.m("DIVIDE", s[2], H); t = g.value(0.0); key(t, [(0, 0), (1500, 26.0)]); _lin(m); rr = g.m("DIVIDE", g.m("SQRT", g.m("ADD", g.m("MULTIPLY", s[0], s[0]), g.m("MULTIPLY", s[1], s[1]))), H)
    st = g.n("TexNoise", Vector=g.n("CombineXYZ", X=g.m("MULTIPLY", g.m("COSINE", a), 4.0), Y=g.m("MULTIPLY", g.m("SINE", a), 4.0), Z=g.m("SUBTRACT", g.m("MULTIPLY", rr, 2.2), t))[0], Scale=1.6, Detail=6.0, Roughness=.6)[0]; geo = g.n("NewGeometry"); f = g.m("ABSOLUTE", vm(g, "DOT_PRODUCT", geo["Normal"], geo["Incoming"])); den = g.m("MULTIPLY", g.m("DIVIDE", .22, g.m("ADD", f, .22)), g.m("MULTIPLY", g.m("POWER", g.m("MULTIPLY", st, 1.60), 3.6), g.m("ADD", g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=z, From_Min=.05, From_Max=.80)[0], g.m("MULTIPLY", g.m("EXPONENT", g.m("MULTIPLY", rr, -7.0)), 1.6)))); den = g.m("MULTIPLY", den, g.n("MapRange", {"interpolation_type": "SMOOTHSTEP"}, Value=f, From_Min=.0, From_Max=.16)[0])
    g.n("OutputMaterial", Surface=g.n("AddShader", _0=g.n("BsdfTransparent")[0], _1=g.n("Emission", Color=(*col, 1), Strength=g.m("MULTIPLY", den, .115 * k))[0])[0]); m.cycles.emission_sampling = "NONE"; e = empty("vent", V(parent_loc) + n * R * .998); e.rotation_mode = "QUATERNION"; e.rotation_quaternion = n.to_track_quat("Z", "Y")
    for q in (1.0, .955, .91, .86, .80, .73, .65, .56, .46, .35):
        prof = [(max(.02, wide * q * x) * H, 4 * q * H * (x * (1 - x)) * 1.0 + .0) for x in np.linspace(0, 1, 40)]; v, f_ = lathe(prof, 96); o = mesh("arc", v, f_, m, parent=e); o.visible_shadow = False
    return e
