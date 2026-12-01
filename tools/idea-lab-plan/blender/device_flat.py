"""Idea Lab plan (rev E): a phone lying flat, seen from above, on a shadow catcher.

The render has a transparent background with the phone's real soft shadow in
the alpha, so the site mock-ups can lay the device straight onto their paper.
The screen is a headless-Edge shot of one of the specimen's mock screens
(tools/idea-lab-plan/shoot-specimen.mjs --png).

    blender -b --python device_flat.py -- --screen <shot.png> --out <device.png> \
        [--rot -6] [--samples 128] [--w 900] [--h 1200]

Everything is procedural: no downloaded assets.
"""
import argparse
import math
import sys
import time

import bpy
from mathutils import Vector

T0 = time.time()
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--screen", required=True)
ap.add_argument("--out", required=True)
ap.add_argument("--rot", type=float, default=-6.0)
ap.add_argument("--samples", type=int, default=128)
ap.add_argument("--w", type=int, default=900)
ap.add_argument("--h", type=int, default=1200)
a = ap.parse_args(argv)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
coll = sc.collection


def node_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return m, nt, bsdf


img = bpy.data.images.load(a.screen)
iw, ih = img.size
BEZ = 0.0034
SW = 0.0672
SH = SW * ih / iw
PW, PH, PT = SW + 2 * BEZ, SH + 2 * BEZ, 0.0082
rot = math.radians(a.rot)

# ── the surface: a shadow catcher (only the shadow survives, in the alpha) ──
bpy.ops.mesh.primitive_plane_add(size=1.2, location=(0, 0, 0))
ground = bpy.context.active_object
ground.is_shadow_catcher = True

# ── the phone ───────────────────────────────────────────────────────────────
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, PT / 2 + 0.0003))
phone = bpy.context.active_object
phone.scale = (PW, PH, PT)
phone.rotation_euler = (0, 0, rot)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
bev = phone.modifiers.new("round", "BEVEL")
bev.width = 0.0088
bev.segments = 12
bev.limit_method = "NONE"
m, nt, bsdf = node_mat("body")
bsdf.inputs["Base Color"].default_value = (0.018, 0.019, 0.022, 1)
bsdf.inputs["Metallic"].default_value = 0.35
bsdf.inputs["Roughness"].default_value = 0.36
phone.data.materials.append(m)
bpy.ops.object.shade_smooth()

bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, PT + 0.0005))
screen = bpy.context.active_object
screen.scale = (SW, SH, 1)
screen.rotation_euler = (0, 0, rot)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
m, nt, bsdf = node_mat("screen")
tex = nt.nodes.new("ShaderNodeTexImage")
tex.image = img
tex.interpolation = "Cubic"
bsdf.inputs["Base Color"].default_value = (0, 0, 0, 1)
nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
bsdf.inputs["Emission Strength"].default_value = 1.0
bsdf.inputs["Roughness"].default_value = 0.06
bsdf.inputs["Coat Weight"].default_value = 0.2
bsdf.inputs["Coat Roughness"].default_value = 0.04
screen.data.materials.append(m)

# ── light: one big soft window from the top left + an even white room ──────
world = bpy.data.worlds.new("room")
sc.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (1, 1, 1, 1)
bg.inputs["Strength"].default_value = 0.35

key = bpy.data.lights.new("key", "AREA")
key.shape = "DISK"
key.size = 0.9
key.energy = 30
lk = bpy.data.objects.new("key", key)
coll.objects.link(lk)
lk.location = (-0.32, 0.36, 0.5)
d = Vector((0, 0, 0)) - lk.location
lk.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()

# ── camera: straight down, long lens ────────────────────────────────────────
cam_data = bpy.data.cameras.new("cam")
cam_data.lens = 90
cam_data.sensor_fit = "VERTICAL"
cam_data.sensor_height = 24
cam = bpy.data.objects.new("cam", cam_data)
coll.objects.link(cam)
frame_h = PH * 1.2
cam.location = (0.006, -0.004, frame_h * cam_data.lens / cam_data.sensor_height)
cam.rotation_euler = (0, 0, 0)
sc.camera = cam

# ── render ──────────────────────────────────────────────────────────────────
sc.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
used = []
for backend in ("OPTIX", "CUDA"):
    try:
        prefs.compute_device_type = backend
    except TypeError:
        continue
    prefs.get_devices()
    for dv in prefs.devices:
        dv.use = dv.type == backend
    used = [dv.name for dv in prefs.devices if dv.type == backend]
    if used:
        break
sc.cycles.device = "GPU" if used else "CPU"
sc.cycles.samples = a.samples
sc.cycles.use_adaptive_sampling = True
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 6
sc.view_settings.view_transform = "Standard"
sc.render.resolution_x = a.w
sc.render.resolution_y = a.h
sc.render.film_transparent = True
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGBA"
sc.render.filepath = a.out
bpy.ops.render.render(write_still=True)
print("REPORT", {"device": used or ["CPU"], "seconds": round(time.time() - T0, 1), "out": a.out})
