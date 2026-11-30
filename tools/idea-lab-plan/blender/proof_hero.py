"""Idea Lab plan: the specimen's hero still (headless Blender Cycles).

The made-up bakery idea "Proof" opens on a real render: a phone lying on a
floured oak counter beside two loaves on linen, early-morning window light.
The phone's screen is mock screen A, shot from the live page by
shoot-screen.mjs, so the render shows exactly what the designer drew.

    blender -b --python proof_hero.py -- --screen <screen-a.png> --out <hero.png> \
        [--samples 160] [--w 1600] [--h 900]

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
ap.add_argument("--samples", type=int, default=160)
ap.add_argument("--w", type=int, default=1600)
ap.add_argument("--h", type=int, default=900)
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
    return m, nt, bsdf, out


def link(o):
    coll.objects.link(o)
    return o


# ── counter: oiled oak with flour dust ──────────────────────────────────────
bpy.ops.mesh.primitive_plane_add(size=1.6, location=(0, 0, 0))
counter = bpy.context.active_object
counter.name = "counter"
m, nt, bsdf, out = node_mat("oak")
tc = nt.nodes.new("ShaderNodeTexCoord")
mp = nt.nodes.new("ShaderNodeMapping")
mp.inputs["Scale"].default_value = (1.0, 22.0, 1.0)  # long grain along x
nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
grain = nt.nodes.new("ShaderNodeTexNoise")
grain.inputs["Scale"].default_value = 6.0
grain.inputs["Detail"].default_value = 12.0
grain.inputs["Roughness"].default_value = 0.62
grain.inputs["Distortion"].default_value = 0.8
nt.links.new(mp.outputs["Vector"], grain.inputs["Vector"])
ramp = nt.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].position = 0.3
ramp.color_ramp.elements[0].color = (0.25, 0.12, 0.05, 1)
ramp.color_ramp.elements[1].position = 0.72
ramp.color_ramp.elements[1].color = (0.62, 0.38, 0.19, 1)
nt.links.new(grain.outputs["Fac"], ramp.inputs["Fac"])
# flour: a sparse, soft white speckle mixed over the wood
dust = nt.nodes.new("ShaderNodeTexNoise")
dust.inputs["Scale"].default_value = 140.0
dust.inputs["Detail"].default_value = 2.0
nt.links.new(tc.outputs["Object"], dust.inputs["Vector"])
dust_r = nt.nodes.new("ShaderNodeValToRGB")
dust_r.color_ramp.elements[0].position = 0.66
dust_r.color_ramp.elements[0].color = (0, 0, 0, 1)
dust_r.color_ramp.elements[1].position = 0.8
dust_r.color_ramp.elements[1].color = (0.45, 0.45, 0.45, 1)
nt.links.new(dust.outputs["Fac"], dust_r.inputs["Fac"])
mix = nt.nodes.new("ShaderNodeMix")
mix.data_type = "RGBA"
mix.inputs["B"].default_value = (0.92, 0.89, 0.84, 1)
nt.links.new(dust_r.outputs["Color"], mix.inputs["Factor"])
nt.links.new(ramp.outputs["Color"], mix.inputs["A"])
nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
bsdf.inputs["Roughness"].default_value = 0.42
bump = nt.nodes.new("ShaderNodeBump")
bump.inputs["Strength"].default_value = 0.12
nt.links.new(grain.outputs["Fac"], bump.inputs["Height"])
nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
counter.data.materials.append(m)

# ── back wall (out of focus) ────────────────────────────────────────────────
bpy.ops.mesh.primitive_plane_add(size=3, location=(0, 0.75, 0.6), rotation=(math.radians(90), 0, 0))
wall = bpy.context.active_object
m, nt, bsdf, out = node_mat("wall")
bsdf.inputs["Base Color"].default_value = (0.78, 0.68, 0.56, 1)
bsdf.inputs["Roughness"].default_value = 0.9
wall.data.materials.append(m)

# ── the phone ───────────────────────────────────────────────────────────────
PW, PH, PT = 0.0716, 0.1546, 0.0080
phone_loc = Vector((-0.045, 0.012, PT / 2 + 0.0004))
phone_rot = math.radians(-9)
bpy.ops.mesh.primitive_cube_add(size=1, location=phone_loc)
phone = bpy.context.active_object
phone.name = "phone"
phone.scale = (PW, PH, PT)
phone.rotation_euler = (0, 0, phone_rot)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
bev = phone.modifiers.new("round", "BEVEL")
bev.width = 0.0095
bev.segments = 10
bev.limit_method = "NONE"
m, nt, bsdf, out = node_mat("phone_body")
bsdf.inputs["Base Color"].default_value = (0.035, 0.037, 0.045, 1)
bsdf.inputs["Metallic"].default_value = 0.55
bsdf.inputs["Roughness"].default_value = 0.32
phone.data.materials.append(m)
bpy.ops.object.shade_smooth()

# screen: the shot of mock A, inset in a glass top
SW, SH = PW - 0.0058, PH - 0.0058
bpy.ops.mesh.primitive_plane_add(size=1, location=(phone_loc.x, phone_loc.y, PT + 0.0006))
screen = bpy.context.active_object
screen.name = "screen"
screen.scale = (SW, SH, 1)
screen.rotation_euler = (0, 0, phone_rot)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
img = bpy.data.images.load(a.screen)
m, nt, bsdf, out = node_mat("screen")
tex = nt.nodes.new("ShaderNodeTexImage")
tex.image = img
tex.interpolation = "Cubic"
# lit from inside, not by the window: black base, the shot as emission, a glass coat on top
bsdf.inputs["Base Color"].default_value = (0.0, 0.0, 0.0, 1)
nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
bsdf.inputs["Emission Strength"].default_value = 1.35
bsdf.inputs["Coat Weight"].default_value = 0.25
bsdf.inputs["Coat Roughness"].default_value = 0.05
bsdf.inputs["Roughness"].default_value = 0.08
bsdf.inputs["Specular IOR Level"].default_value = 0.6
screen.data.materials.append(m)

# ── a striped tea towel under the loaves ─────────────────────────────────────
bpy.ops.mesh.primitive_plane_add(size=1, location=(0.22, 0.13, 0.0015))
linen = bpy.context.active_object
linen.scale = (0.40, 0.30, 1)
linen.rotation_euler = (0, 0, math.radians(11))
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
m, nt, bsdf, out = node_mat("towel")
tc = nt.nodes.new("ShaderNodeTexCoord")
sx = nt.nodes.new("ShaderNodeSeparateXYZ")
nt.links.new(tc.outputs["Object"], sx.inputs["Vector"])
ax = nt.nodes.new("ShaderNodeMath")
ax.operation = "ABSOLUTE"
nt.links.new(sx.outputs["X"], ax.inputs[0])


def band(lo, hi):
    g = nt.nodes.new("ShaderNodeMath")
    g.operation = "GREATER_THAN"
    g.inputs[1].default_value = lo
    nt.links.new(ax.outputs["Value"], g.inputs[0])
    l = nt.nodes.new("ShaderNodeMath")
    l.operation = "LESS_THAN"
    l.inputs[1].default_value = hi
    nt.links.new(ax.outputs["Value"], l.inputs[0])
    mm = nt.nodes.new("ShaderNodeMath")
    mm.operation = "MULTIPLY"
    nt.links.new(g.outputs["Value"], mm.inputs[0])
    nt.links.new(l.outputs["Value"], mm.inputs[1])
    return mm


b1 = band(0.135, 0.152)
b2 = band(0.158, 0.164)
both = nt.nodes.new("ShaderNodeMath")
both.operation = "MAXIMUM"
nt.links.new(b1.outputs["Value"], both.inputs[0])
nt.links.new(b2.outputs["Value"], both.inputs[1])
tm = nt.nodes.new("ShaderNodeMix")
tm.data_type = "RGBA"
tm.inputs["A"].default_value = (0.86, 0.83, 0.76, 1)
tm.inputs["B"].default_value = (0.55, 0.08, 0.06, 1)
nt.links.new(both.outputs["Value"], tm.inputs["Factor"])
nt.links.new(tm.outputs["Result"], bsdf.inputs["Base Color"])
weave = nt.nodes.new("ShaderNodeTexWave")
weave.inputs["Scale"].default_value = 300
weave.inputs["Distortion"].default_value = 1.2
lb = nt.nodes.new("ShaderNodeBump")
lb.inputs["Strength"].default_value = 0.18
nt.links.new(weave.outputs["Fac"], lb.inputs["Height"])
nt.links.new(lb.outputs["Normal"], bsdf.inputs["Normal"])
bsdf.inputs["Roughness"].default_value = 0.9
linen.data.materials.append(m)


def crust(name, slash_scale, slash_rot, cross=False):
    m, nt, bsdf, out = node_mat(name)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n1 = nt.nodes.new("ShaderNodeTexNoise")
    n1.inputs["Scale"].default_value = 4.5
    n1.inputs["Detail"].default_value = 6
    nt.links.new(tc.outputs["Object"], n1.inputs["Vector"])
    r = nt.nodes.new("ShaderNodeValToRGB")
    r.color_ramp.elements[0].position = 0.28
    r.color_ramp.elements[0].color = (0.17, 0.065, 0.02, 1)
    r.color_ramp.elements[1].position = 0.8
    r.color_ramp.elements[1].color = (0.78, 0.5, 0.2, 1)
    mid = r.color_ramp.elements.new(0.55)
    mid.color = (0.5, 0.25, 0.07, 1)
    nt.links.new(n1.outputs["Fac"], r.inputs["Fac"])
    # the score: a pale band along a rotated axis of the loaf's own space
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Rotation"].default_value = (0, 0, slash_rot)
    mp.inputs["Scale"].default_value = (1, slash_scale, 1)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(mp.outputs["Vector"], sep.inputs["Vector"])
    ab = nt.nodes.new("ShaderNodeMath")
    ab.operation = "ABSOLUTE"
    nt.links.new(sep.outputs["Y"], ab.inputs[0])
    band = nt.nodes.new("ShaderNodeMapRange")
    band.inputs["From Min"].default_value = 0.0
    band.inputs["From Max"].default_value = 0.12
    band.inputs["To Min"].default_value = 1.0
    band.inputs["To Max"].default_value = 0.0
    band.clamp = True
    nt.links.new(ab.outputs["Value"], band.inputs["Value"])
    top = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], top.inputs["Vector"])
    on_top = nt.nodes.new("ShaderNodeMath")
    on_top.operation = "GREATER_THAN"
    on_top.inputs[1].default_value = 0.35
    nt.links.new(top.outputs["Z"], on_top.inputs[0])
    if cross:
        mp2 = nt.nodes.new("ShaderNodeMapping")
        mp2.inputs["Rotation"].default_value = (0, 0, slash_rot + math.pi / 2)
        nt.links.new(tc.outputs["Object"], mp2.inputs["Vector"])
        sep2 = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(mp2.outputs["Vector"], sep2.inputs["Vector"])
        ab2 = nt.nodes.new("ShaderNodeMath")
        ab2.operation = "ABSOLUTE"
        nt.links.new(sep2.outputs["Y"], ab2.inputs[0])
        band2 = nt.nodes.new("ShaderNodeMapRange")
        band2.inputs["From Max"].default_value = 0.12
        band2.inputs["To Min"].default_value = 1.0
        band2.inputs["To Max"].default_value = 0.0
        band2.clamp = True
        nt.links.new(ab2.outputs["Value"], band2.inputs["Value"])
        both = nt.nodes.new("ShaderNodeMath")
        both.operation = "MAXIMUM"
        nt.links.new(band.outputs["Result"], both.inputs[0])
        nt.links.new(band2.outputs["Result"], both.inputs[1])
        band = both
    gate = nt.nodes.new("ShaderNodeMath")
    gate.operation = "MULTIPLY"
    nt.links.new(band.outputs[0], gate.inputs[0])
    nt.links.new(on_top.outputs["Value"], gate.inputs[1])
    mx = nt.nodes.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    mx.inputs["B"].default_value = (0.82, 0.62, 0.36, 1)
    nt.links.new(gate.outputs["Value"], mx.inputs["Factor"])
    nt.links.new(r.outputs["Color"], mx.inputs["A"])
    nt.links.new(mx.outputs["Result"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.8
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.22
    inv = nt.nodes.new("ShaderNodeMath")
    inv.operation = "SUBTRACT"
    nt.links.new(n1.outputs["Fac"], inv.inputs[0])
    nt.links.new(gate.outputs["Value"], inv.inputs[1])
    nt.links.new(inv.outputs["Value"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], bsdf.inputs["Normal"])
    # flour on the crust
    fl = nt.nodes.new("ShaderNodeTexNoise")
    fl.inputs["Scale"].default_value = 3.2
    fl.inputs["Detail"].default_value = 10
    nt.links.new(tc.outputs["Object"], fl.inputs["Vector"])
    flr = nt.nodes.new("ShaderNodeValToRGB")
    flr.color_ramp.elements[0].position = 0.5
    flr.color_ramp.elements[1].position = 0.78
    nt.links.new(fl.outputs["Fac"], flr.inputs["Fac"])
    fm = nt.nodes.new("ShaderNodeMix")
    fm.data_type = "RGBA"
    fm.inputs["B"].default_value = (0.9, 0.87, 0.8, 1)
    gm = nt.nodes.new("ShaderNodeMath")
    gm.operation = "MULTIPLY"
    gm.inputs[1].default_value = 0.3
    nt.links.new(flr.outputs["Color"], gm.inputs[0])
    topf = nt.nodes.new("ShaderNodeMath")
    topf.operation = "MULTIPLY"
    nt.links.new(gm.outputs["Value"], topf.inputs[0])
    nt.links.new(on_top.outputs["Value"], topf.inputs[1])
    nt.links.new(topf.outputs["Value"], fm.inputs["Factor"])
    nt.links.new(mx.outputs["Result"], fm.inputs["A"])
    nt.links.new(fm.outputs["Result"], bsdf.inputs["Base Color"])
    return m


def loaf(name, loc, size, rot, slash_scale, slash_rot, cross=False):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=1, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    o.rotation_euler = (0, 0, rot)
    # flatten the base so it sits on the linen
    for v in o.data.vertices:
        if v.co.z < -0.25:
            v.co.z = -0.25 + (v.co.z + 0.25) * 0.15
    lumps = bpy.data.textures.new(name + "_lumps", "CLOUDS")
    lumps.noise_scale = 0.6
    d = o.modifiers.new("lumps", "DISPLACE")
    d.texture = lumps
    d.strength = 0.035
    o.data.materials.append(crust(name + "_crust", slash_scale, slash_rot, cross))
    bpy.ops.object.shade_smooth()
    return o


loaf("boule", (0.15, 0.19, 0.032), (0.078, 0.078, 0.05), 0.4, 1.0, 0.6, cross=True)
loaf("batard", (0.26, 0.06, 0.028), (0.115, 0.056, 0.044), math.radians(32), 1.0, 0.25)

# ── light ───────────────────────────────────────────────────────────────────
world = bpy.data.worlds.new("dawn")
sc.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.42, 0.36, 0.3, 1)
bg.inputs["Strength"].default_value = 0.15

win = bpy.data.lights.new("window", "AREA")
win.shape = "RECTANGLE"
win.size, win.size_y = 1.4, 0.9
win.energy = 70
win.color = (1.0, 0.82, 0.62)
lw = link(bpy.data.objects.new("window", win))
lw.location = (-0.85, 0.45, 0.75)
lw.rotation_euler = (math.radians(55), 0, math.radians(-120))

fill = bpy.data.lights.new("fill", "AREA")
fill.size = 1.2
fill.energy = 9
fill.color = (0.78, 0.86, 1.0)
lf = link(bpy.data.objects.new("fill", fill))
lf.location = (0.7, -0.8, 0.9)
lf.rotation_euler = (math.radians(50), 0, math.radians(40))

# ── camera ──────────────────────────────────────────────────────────────────
cam_data = bpy.data.cameras.new("cam")
cam_data.lens = 44
cam_data.dof.use_dof = True
cam_data.dof.aperture_fstop = 2.0
cam = link(bpy.data.objects.new("cam", cam_data))
cam.location = (-0.01, -0.33, 0.37)
target = Vector((0.025, 0.06, 0.0))
d = target - cam.location
cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
cam_data.dof.focus_distance = (Vector((phone_loc.x, phone_loc.y, PT)) - cam.location).length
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
sc.view_settings.view_transform = "AgX"
for look in ("AgX - Medium High Contrast", "AgX - Base Contrast"):
    try:
        sc.view_settings.look = look
        break
    except TypeError:
        continue
sc.view_settings.exposure = -0.2
sc.render.resolution_x = a.w
sc.render.resolution_y = a.h
sc.render.film_transparent = False
sc.render.image_settings.file_format = "PNG"
sc.render.filepath = a.out
bpy.ops.render.render(write_still=True)
print("REPORT", {"device": used or ["CPU"], "seconds": round(time.time() - T0, 1), "out": a.out})
