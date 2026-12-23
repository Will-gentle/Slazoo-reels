"""Kaggle GPU job: install Blender (official Linux build), render the benchmark scene with Cycles (GPU) and Eevee,
write timings.json and the stills to /kaggle/working."""
import json, os, re, subprocess, time, urllib.request
W = "/kaggle/working"; os.chdir(W)
open("bench_scene.py","w").write('"""Blender benchmark scene (run inside Blender: blender -b -P bench_scene.py -- <engine> <samples> <out.png> <hdri>).\nA 9:16 product-style shot: glass sphere, brushed-metal sphere, glossy water-like plane, real HDRI light,\ndepth of field and motion blur, so the timing reflects a real reel shot."""\nimport bpy, sys, math, time\nengine, samples, out, hdri = sys.argv[sys.argv.index("--") + 1:][:4]\nsamples = int(samples)\nbpy.ops.wm.read_factory_settings(use_empty=True)\nsc = bpy.context.scene\nsc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1080, 1920, 100\nsc.render.fps = 30\n# world: HDRI\nw = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True\nnt = w.node_tree; env = nt.nodes.new("ShaderNodeTexEnvironment"); env.image = bpy.data.images.load(hdri)\nnt.links.new(env.outputs["Color"], nt.nodes["Background"].inputs["Color"])\ndef mat(name, **kw):\n    m = bpy.data.materials.new(name); m.use_nodes = True; p = m.node_tree.nodes["Principled BSDF"]\n    for k, v in kw.items(): p.inputs[k].default_value = v\n    return m\nbpy.ops.mesh.primitive_plane_add(size=20)\nfloor = bpy.context.object; floor.data.materials.append(mat("water", **{"Base Color": (0.02, 0.05, 0.08, 1), "Roughness": 0.05, "Metallic": 0.0}))\nmod = floor.modifiers.new("ripples", "DISPLACE"); tex = bpy.data.textures.new("n", "CLOUDS"); tex.noise_scale = 0.4; mod.texture = tex; mod.strength = 0.04\nbpy.ops.object.modifier_add(type="SUBSURF"); floor.modifiers["Subdivision"].levels = 6; floor.modifiers["Subdivision"].render_levels = 6\nfloor.modifiers.move(1, 0) if False else None\nbpy.ops.mesh.primitive_uv_sphere_add(radius=0.6, location=(-0.35, 0, 0.6), segments=96, ring_count=48); g = bpy.context.object\nbpy.ops.object.shade_smooth(); g.data.materials.append(mat("glass", **{"Transmission Weight": 1.0, "Roughness": 0.0, "IOR": 1.45}))\nbpy.ops.mesh.primitive_uv_sphere_add(radius=0.45, location=(0.55, 0.6, 0.45), segments=96, ring_count=48); m = bpy.context.object\nbpy.ops.object.shade_smooth(); m.data.materials.append(mat("metal", **{"Base Color": (0.9, 0.55, 0.3, 1), "Metallic": 1.0, "Roughness": 0.25}))\n# moving object for motion blur\nm.keyframe_insert("location", frame=1); m.location.x += 0.3; m.keyframe_insert("location", frame=3)\ncam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam\ncam.location = (0, -3.6, 1.1); cam.rotation_euler = (math.radians(81), 0, 0); cam.data.lens = 50\ncam.data.dof.use_dof = True; cam.data.dof.focus_object = g; cam.data.dof.aperture_fstop = 2.0\nsc.frame_set(2); sc.render.use_motion_blur = True\nsc.render.filepath = out; sc.render.image_settings.file_format = "PNG"\nif engine == "CYCLES":\n    sc.render.engine = "CYCLES"\n    prefs = bpy.context.preferences.addons["cycles"].preferences\n    for kind in ("OPTIX", "CUDA"):\n        try:\n            prefs.compute_device_type = kind; prefs.get_devices()\n            if any(d.type == kind for d in prefs.devices): break\n        except Exception: pass\n    for d in prefs.devices: d.use = d.type != "CPU"\n    sc.cycles.device = "GPU"; sc.cycles.samples = samples; sc.cycles.use_denoising = True\n    sc.cycles.denoiser = "OPENIMAGEDENOISE"  # the OptiX denoiser fails to start on Kaggle\'s T4s\n    if hasattr(sc.cycles, "denoising_use_gpu"): sc.cycles.denoising_use_gpu = True\n    print("DEVICES", prefs.compute_device_type, [(d.name, d.type, d.use) for d in prefs.devices])\nelse:\n    sc.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE"\n    e = sc.eevee; e.taa_render_samples = samples\n    for a in ("use_raytracing", "use_shadows"):\n        if hasattr(e, a): setattr(e, a, True)\ntry:\n    import gpu; print("GPU_RENDERER", gpu.platform.renderer_get(), gpu.platform.backend_type_get())\nexcept Exception as e: print("GPU_RENDERER unknown", e)\nt = time.time(); bpy.ops.render.render(write_still=True); print(f"RENDER_SECONDS {engine} {samples} {time.time() - t:.2f}")\n')
def sh(c, check=True): print("+", c, flush=True); return subprocess.run(c, shell=True, check=check, capture_output=False)
# newest 4.x LTS-ish release from the official index
idx = urllib.request.urlopen("https://download.blender.org/release/").read().decode()
vers = sorted({tuple(map(int, v.split("."))) for v in re.findall(r"Blender(\d+\.\d+)/", idx)}, reverse=True)
url = None
for v in vers:
    page = urllib.request.urlopen(f"https://download.blender.org/release/Blender{v[0]}.{v[1]}/").read().decode()
    files = sorted(set(re.findall(r"blender-[\d.]+-linux-x64\.tar\.xz", page)), key=lambda f: tuple(map(int, re.findall(r"\d+", f)[:3])))
    if files: url = f"https://download.blender.org/release/Blender{v[0]}.{v[1]}/{files[-1]}"; break
print("Blender:", url, flush=True)
t0 = time.time()
sh(f"wget -q {url} -O b.tar.xz && tar -xf b.tar.xz && rm b.tar.xz")
B = [os.path.join(W, d, "blender") for d in os.listdir(W) if d.startswith("blender-")][0]
sh("apt-get -qq update >/dev/null 2>&1; apt-get -qq install -y libxi6 libxxf86vm1 libxfixes3 libxrender1 libxkbcommon0 libsm6 libgl1 libegl1 >/dev/null 2>&1", check=False)
setup = time.time() - t0
sh("nvidia-smi --query-gpu=name,memory.total --format=csv", check=False)
hdri = os.path.join(W, "studio.hdr")
urllib.request.urlretrieve("https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/studio_small_09_2k.hdr", hdri)
results = {"blender": url, "setup_seconds": round(setup)}
sh("ls /usr/share/glvnd/egl_vendor.d/ /etc/vulkan/icd.d/ /usr/share/vulkan/icd.d/ 2>&1; ldconfig -p | grep -iE 'libEGL_nvidia|libGLX_nvidia|vulkan' | head", check=False)
nv_egl = {"__EGL_VENDOR_LIBRARY_FILENAMES": "/usr/share/glvnd/egl_vendor.d/10_nvidia.json"}
runs = [("CYCLES", 32, [], {}), ("CYCLES", 128, [], {}), ("EEVEE", 64, [], nv_egl), ("EEVEE", 64, ["--gpu-backend", "vulkan"], {})]
for eng, s, extra, env in runs:
    tag = f"{eng.lower()}_{s}" + ("_vulkan" if extra else "")
    out = f"{W}/bench_{tag}.png"
    p = subprocess.run([B, "-b", *extra, "-P", "bench_scene.py", "--", eng, str(s), out, hdri],
                       capture_output=True, text=True, timeout=1500, env={**os.environ, **env})
    log = p.stdout + p.stderr
    m = re.findall(r"RENDER_SECONDS \S+ \d+ ([\d.]+)", log)
    dev = re.findall(r"DEVICES .*", log)
    results[tag] = {"seconds": float(m[-1]) if m else None, "ok": os.path.exists(out), "devices": dev[:1], "gpu": re.findall(r"GPU_RENDERER .*", log)[:1], "tail": log[-900:] if not m else ""}
    print(tag, results[tag], flush=True)
json.dump(results, open(f"{W}/timings.json", "w"), indent=2)
sh(f"rm -rf {os.path.dirname(B)}", check=False)
