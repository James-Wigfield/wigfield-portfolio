"""House Horror plan: night look test (headless Blender Cycles).

Not game art and not Unreal output. It answers one question on this PC: does the real house
geometry (the Memory Rooms level blends) hold up as a horror set once it is lit at night?

It merges COPIES of the two Memory Rooms level blends (ground + first) and the exterior roof,
removes the suburb (fences, lawn, neighbours), and stands the house alone in a clearing of a
pale, dead forest whose trees all lean slightly toward the house. Ground fog, moonlight,
one lit window. Optional: a torch beam (first-person) and the Understudy (--figure).

    blender -b <scratch>/ground.blend --python look_test.py -- \
        --scratch <dir with first.blend + exterior.blend> --shot key|inside|landing \
        --out <file.png> [--samples 160] [--w 1600] [--figure]

Never point it at memory-rooms-work/: it only ever opens copies.
"""
import argparse
import json
import math
import random
import sys
import time
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector, noise

T0 = time.time()
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--scratch", required=True)
ap.add_argument("--shot", default="key")
ap.add_argument("--out", required=True)
ap.add_argument("--samples", type=int, default=160)
ap.add_argument("--w", type=int, default=1600)
ap.add_argument("--aspect", type=float, default=2.39)
ap.add_argument("--figure", action="store_true")
ap.add_argument("--trees", type=int, default=900)
ap.add_argument("--save", default="")
a = ap.parse_args(argv)
SCR = Path(a.scratch)
STREET = a.shot in ("street", "title")
PENT = a.shot == "penthouse"
if PENT:
    a.trees = 0
REPORT = {"shot": a.shot}
random.seed(7)

sc = bpy.context.scene
coll = sc.collection

# ── 1. merge the house ───────────────────────────────────────────────────────


def append(path, keep):
    with bpy.data.libraries.load(str(path), link=False) as (src, dst):
        dst.objects = [n for n in src.objects if keep(n)]
    for o in dst.objects:
        if o is not None and o.name not in coll.objects:
            coll.objects.link(o)


SHEET = a.shot == "sheet"
if SHEET:
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
else:
    append(SCR / "first.blend", lambda n: True)
    append(SCR / "exterior.blend", lambda n: n == "roof" or n.startswith("site__canopy") or n.startswith("site__pergola"))

for o in list(bpy.data.objects):
    if o.type in {"LIGHT", "CAMERA"} or o.name.startswith("floor__band"):
        bpy.data.objects.remove(o, do_unlink=True)

for c in list(bpy.data.collections):
    for o in c.objects:
        o.hide_render = False

# Section caps (the dollhouse cut colour) become plain dark plaster.
for m in bpy.data.materials:
    if m.name.startswith("emit_section"):
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bs = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bs.inputs["Base Color"].default_value = (0.05, 0.05, 0.05, 1)
        nt.links.new(bs.outputs[0], out.inputs[0])

# Interior glows (screens, RGB) stay, but quieter: a sleeping house. Screens go dark.
for m in bpy.data.materials:
    if m.name.startswith("emit_7e93a8") and m.use_nodes:
        for n in m.node_tree.nodes:
            if n.bl_idname == "ShaderNodeBsdfPrincipled":
                n.inputs["Base Color"].default_value = (0.008, 0.009, 0.011, 1)
                n.inputs["Roughness"].default_value = 0.15
for m in bpy.data.materials:
    if m.name.startswith("emit_") and not m.name.startswith("emit_section") and m.use_nodes:
        for n in m.node_tree.nodes:
            k = 0.02 if m.name.startswith("emit_7e93a8") else (0.12 if m.name.startswith("emit_ff") or m.name.startswith("emit_3d") or m.name.startswith("emit_36") else 0.35)
            if n.bl_idname == "ShaderNodeEmission":
                n.inputs["Strength"].default_value *= k
            if n.bl_idname == "ShaderNodeBsdfPrincipled" and "Emission Strength" in n.inputs:
                n.inputs["Emission Strength"].default_value *= k

HOUSE = (0.2, -35.8, 10.0, 0.0)  # x0, y0, x1, y1 of the footprint (plan metres)
HC = Vector(((HOUSE[0] + HOUSE[2]) / 2, (HOUSE[1] + HOUSE[3]) / 2, 0))


def rect_dist(x, y):
    dx = max(HOUSE[0] - x, 0, x - HOUSE[2])
    dy = max(HOUSE[1] - y, 0, y - HOUSE[3])
    return math.hypot(dx, dy)


def smooth(e0, e1, v):
    t = min(max((v - e0) / (e1 - e0), 0), 1)
    return t * t * (3 - 2 * t)


def ground_z(x, y):
    if STREET and -70 < x < 80 and -110 < y < 12:
        return -0.12
    w = smooth(5, 30, rect_dist(x, y))
    n = noise.noise(Vector((x * 0.035, y * 0.035, 0.3))) * 1.6 + noise.noise(Vector((x * 0.12, y * 0.12, 4.0))) * 0.35
    return -0.12 + w * n


# ── 2. materials ─────────────────────────────────────────────────────────────


def mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    return m, nt


def ground_material():
    m, nt = mat("hh_forest_floor")
    N, L = nt.nodes, nt.links
    out = N.new("ShaderNodeOutputMaterial")
    bs = N.new("ShaderNodeBsdfPrincipled")
    tc = N.new("ShaderNodeTexCoord")
    n1 = N.new("ShaderNodeTexNoise")
    n1.inputs["Scale"].default_value = 0.6
    n1.inputs["Detail"].default_value = 8
    vo = N.new("ShaderNodeTexVoronoi")
    vo.inputs["Scale"].default_value = 9
    ramp = N.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.010, 0.009, 0.007, 1)
    ramp.color_ramp.elements[1].color = (0.050, 0.044, 0.035, 1)
    mix = N.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs["B"].default_value = (0.11, 0.10, 0.085, 1)  # pale twigs and bark flakes
    vr = N.new("ShaderNodeMapRange")
    vr.inputs["From Min"].default_value = 0.0
    vr.inputs["From Max"].default_value = 0.08
    vr.inputs["To Min"].default_value = 0.35
    vr.inputs["To Max"].default_value = 0.0
    bump = N.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.6
    L.new(tc.outputs["Object"], n1.inputs["Vector"])
    L.new(tc.outputs["Object"], vo.inputs["Vector"])
    L.new(n1.outputs["Fac"], ramp.inputs["Fac"])
    L.new(ramp.outputs["Color"], mix.inputs["A"])
    L.new(vo.outputs["Distance"], vr.inputs["Value"])
    L.new(vr.outputs["Result"], mix.inputs["Factor"])
    L.new(mix.outputs["Result"], bs.inputs["Base Color"])
    L.new(n1.outputs["Fac"], bump.inputs["Height"])
    L.new(bump.outputs["Normal"], bs.inputs["Normal"])
    bs.inputs["Roughness"].default_value = 0.93
    L.new(bs.outputs[0], out.inputs[0])
    return m


def bark_material():
    m, nt = mat("hh_bark_ghost")
    N, L = nt.nodes, nt.links
    out = N.new("ShaderNodeOutputMaterial")
    bs = N.new("ShaderNodeBsdfPrincipled")
    tc = N.new("ShaderNodeTexCoord")
    mp = N.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (6, 6, 0.35)
    nz = N.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 3
    nz.inputs["Detail"].default_value = 6
    ramp = N.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[0].color = (0.26, 0.25, 0.23, 1)
    ramp.color_ramp.elements[1].position = 0.7
    ramp.color_ramp.elements[1].color = (0.62, 0.61, 0.57, 1)
    oi = N.new("ShaderNodeObjectInfo")
    tone = N.new("ShaderNodeMapRange")
    tone.inputs["To Min"].default_value = 0.45
    tone.inputs["To Max"].default_value = 1.0
    mul = N.new("ShaderNodeMix")
    mul.data_type = "RGBA"
    mul.blend_type = "MULTIPLY"
    mul.inputs["Factor"].default_value = 1.0
    # dark wet skirt at the base of each trunk
    geo = N.new("ShaderNodeNewGeometry")
    sep = N.new("ShaderNodeSeparateXYZ")
    base = N.new("ShaderNodeMapRange")
    base.inputs["From Min"].default_value = 0.0
    base.inputs["From Max"].default_value = 1.6
    base.inputs["To Min"].default_value = 0.25
    base.inputs["To Max"].default_value = 1.0
    mul2 = N.new("ShaderNodeMix")
    mul2.data_type = "RGBA"
    mul2.blend_type = "MULTIPLY"
    mul2.inputs["Factor"].default_value = 1.0
    bump = N.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.35
    L.new(tc.outputs["Object"], mp.inputs["Vector"])
    L.new(mp.outputs["Vector"], nz.inputs["Vector"])
    L.new(nz.outputs["Fac"], ramp.inputs["Fac"])
    L.new(oi.outputs["Random"], tone.inputs["Value"])
    L.new(ramp.outputs["Color"], mul.inputs["A"])
    L.new(tone.outputs["Result"], mul.inputs["B"])
    L.new(geo.outputs["Position"], sep.inputs["Vector"])
    L.new(sep.outputs["Z"], base.inputs["Value"])
    L.new(mul.outputs["Result"], mul2.inputs["A"])
    L.new(base.outputs["Result"], mul2.inputs["B"])
    L.new(mul2.outputs["Result"], bs.inputs["Base Color"])
    L.new(nz.outputs["Fac"], bump.inputs["Height"])
    L.new(bump.outputs["Normal"], bs.inputs["Normal"])
    bs.inputs["Roughness"].default_value = 0.82
    L.new(bs.outputs[0], out.inputs[0])
    return m


def skin_material():
    m, nt = mat("hh_figure")
    N, L = nt.nodes, nt.links
    out = N.new("ShaderNodeOutputMaterial")
    bs = N.new("ShaderNodeBsdfPrincipled")
    bs.inputs["Base Color"].default_value = (0.012, 0.011, 0.010, 1)
    bs.inputs["Roughness"].default_value = 0.55
    L.new(bs.outputs[0], out.inputs[0])
    return m


GROUND_M = ground_material()
BARK_M = bark_material()

# ── 3. ground ────────────────────────────────────────────────────────────────
me = bpy.data.meshes.new("hh_ground")
S, R = 220, 360.0
verts, faces = [], []
for j in range(S + 1):
    for i in range(S + 1):
        x = HC.x - R / 2 + R * i / S
        y = HC.y - R / 2 + R * j / S
        verts.append((x, y, ground_z(x, y)))
for j in range(S):
    for i in range(S):
        k = j * (S + 1) + i
        faces.append((k, k + 1, k + S + 2, k + S + 1))
me.from_pydata(verts, [], faces)
me.update()
for p in me.polygons:
    p.use_smooth = True
g = bpy.data.objects.new("hh_ground", me)
g.data.materials.append(GROUND_M)
coll.objects.link(g)

# ── 4. trees: pale, dead, too tall, all leaning a little toward the house ────
dg = bpy.context.evaluated_depsgraph_get()


FOLIAGE_M = None


def foliage_material():
    m, nt = mat("hh_foliage")
    N, L = nt.nodes, nt.links
    out = N.new("ShaderNodeOutputMaterial")
    bs = N.new("ShaderNodeBsdfPrincipled")
    bs.inputs["Base Color"].default_value = (0.055, 0.07, 0.055, 1)
    bs.inputs["Roughness"].default_value = 0.85
    L.new(bs.outputs[0], out.inputs[0])
    return m


def make_tree(seed):
    global FOLIAGE_M
    if FOLIAGE_M is None:
        FOLIAGE_M = foliage_material()
    rnd = random.Random(seed)
    tips = []
    H = rnd.uniform(16, 26)
    cu = bpy.data.curves.new(f"hh_tree_c{seed}", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_mode = "ROUND"
    cu.bevel_depth = 1.0
    cu.bevel_resolution = 2
    cu.resolution_u = 3

    def spline(pts):
        sp = cu.splines.new("NURBS")
        sp.points.add(len(pts) - 1)
        for i, (p, r) in enumerate(pts):
            sp.points[i].co = (p.x, p.y, p.z, 1)
            sp.points[i].radius = r
        sp.order_u = 3
        sp.use_endpoint_u = True

    def grow(p, d, L, r0, depth):
        n = [9, 6, 4, 3][depth]
        pts, q, dv = [], p.copy(), d.normalized()
        for i in range(n + 1):
            t = i / n
            r = r0 * (1 - 0.82 * t)
            if depth == 0:
                r *= 1 + 0.7 * max(0.0, 0.1 - t) / 0.1
            pts.append((q.copy(), max(r, 0.004)))
            jitter = [0.05, 0.12, 0.18, 0.22][depth]
            dv = (dv + Vector((rnd.gauss(0, jitter), rnd.gauss(0, jitter), rnd.gauss(0, jitter * 0.4)))).normalized()
            if depth > 0:
                dv = (dv + Vector((0, 0, 0.05 * (3 - depth)))).normalized()
            q = q + dv * (L / n)
        spline(pts)
        if depth >= 3:
            tips.append(pts[-1][0].copy())
            return
        if depth == 0:
            ts = [rnd.uniform(0.42, 0.62) for _ in range(rnd.randint(2, 3))] + [rnd.uniform(0.7, 0.92) for _ in range(rnd.randint(1, 3))]
        elif depth == 1:
            ts = [rnd.uniform(0.3, 0.95) for _ in range(rnd.randint(2, 4))]
        else:
            ts = [rnd.uniform(0.4, 1.0) for _ in range(rnd.randint(1, 3))]
        for t in ts:
            idx = min(int(t * n), n - 1)
            pb, rb = pts[idx]
            seg = (pts[idx + 1][0] - pb).normalized()
            axis = seg.cross(Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.2, 0.2)))).normalized()
            ang = math.radians([rnd.uniform(24, 42), rnd.uniform(30, 55), rnd.uniform(35, 60)][depth])
            cd = Quaternion(axis, ang) @ seg
            cl = L * [rnd.uniform(0.32, 0.48), rnd.uniform(0.3, 0.5), rnd.uniform(0.3, 0.55)][depth]
            grow(pb, cd, cl, rb * rnd.uniform(0.55, 0.7), depth + 1)

    grow(Vector((0, 0, -0.4)), Vector((rnd.gauss(0, 0.03), rnd.gauss(0, 0.03), 1)), H, rnd.uniform(0.22, 0.4), 0)
    ob = bpy.data.objects.new(f"hh_tree_tmp{seed}", cu)
    coll.objects.link(ob)
    dg.update()
    mesh = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    mesh.name = f"hh_tree_m{seed}"
    for p in mesh.polygons:
        p.use_smooth = True
    mesh.materials.clear()
    mesh.materials.append(BARK_M)
    mesh.materials.append(FOLIAGE_M)
    # sparse crowns: a third of the twig tips carry a small, lumpy clump of leaves
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(mesh)
    for t in tips:
        if rnd.random() > 0.62 or t.z < 6:
            continue
        r = rnd.uniform(0.16, 0.4)
        res = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r)
        sx = rnd.uniform(0.8, 1.6)
        for v in res["verts"]:
            v.co = v.co * Vector((sx, 1.0, rnd.uniform(0.35, 0.6)))
            v.co += Vector((rnd.gauss(0, r * 0.18), rnd.gauss(0, r * 0.18), rnd.gauss(0, r * 0.12)))
            v.co += t
        for f in {f for v in res["verts"] for f in v.link_faces}:
            f.material_index = 1
            f.smooth = True
    bm.to_mesh(mesh)
    bm.free()
    bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.curves.remove(cu)
    return mesh


templates = [make_tree(s) for s in range(14)]
if SHEET:
    a.trees = 0
REPORT["tree_tris_per_template"] = sum(len(t.polygons) for t in templates) // len(templates)

placed = []
attempts = 0
rnd = random.Random(11)
while len(placed) < a.trees and attempts < a.trees * 40:
    attempts += 1
    ang = rnd.uniform(0, 2 * math.pi)
    rr = (95 if STREET else 75) * math.sqrt(rnd.random())
    x, y = HC.x + math.cos(ang) * rr * 0.9, HC.y + math.sin(ang) * rr * 1.25
    d = rect_dist(x, y)
    clear = 10 + 4 * noise.noise(Vector((x * 0.08, y * 0.08, 1.0)))
    if STREET and -48 < x < 58 and -92 < y < 6:
        continue
    if d < clear:
        continue
    spacing = 2.6 + 1.4 * smooth(10, 60, d)
    if any((x - px) ** 2 + (y - py) ** 2 < spacing * spacing for px, py in placed):
        continue
    placed.append((x, y))

for k, (x, y) in enumerate(placed):
    ob = bpy.data.objects.new(f"hh_tree{k}", templates[k % len(templates)])
    ob.location = (x, y, ground_z(x, y))
    to_house = (Vector((HC.x, HC.y, 0)) - Vector((x, y, 0))).normalized()
    lean_axis = Vector((0, 0, 1)).cross(to_house)
    lean = math.radians(rnd.uniform(2.5, 7.0))
    q = Quaternion(lean_axis, lean) @ Quaternion((0, 0, 1), rnd.uniform(0, 2 * math.pi))
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = q
    s = rnd.uniform(0.8, 1.15)
    ob.scale = (s, s, s * rnd.uniform(0.95, 1.1))
    coll.objects.link(ob)
REPORT["trees"] = len(placed)

# a few fallen trunks in the clearing's edge
for k in range(0 if (SHEET or STREET or PENT) else 10):
    ang = rnd.uniform(0, 2 * math.pi)
    rr = rnd.uniform(16, 40)
    x, y = HC.x + math.cos(ang) * rr, HC.y + math.sin(ang) * rr * 1.3
    if rect_dist(x, y) < 9 or (x < 2 and y > -6):
        continue
    ob = bpy.data.objects.new(f"hh_fallen{k}", templates[(k * 5) % len(templates)])
    ob.location = (x, y, ground_z(x, y) + 0.15)
    ob.rotation_euler = (math.radians(rnd.uniform(84, 89)), 0, rnd.uniform(0, 2 * math.pi))
    ob.scale = (0.55, 0.55, 0.55)
    coll.objects.link(ob)

# ── 5. fog: thick on the ground outside, a faint haze indoors ────────────────
fogm, nt = mat("hh_fog")
N, L = nt.nodes, nt.links
out = N.new("ShaderNodeOutputMaterial")
pv = N.new("ShaderNodeVolumePrincipled")
pv.inputs["Color"].default_value = (0.70, 0.76, 0.86, 1)
pv.inputs["Anisotropy"].default_value = 0.55
geo = N.new("ShaderNodeNewGeometry")
sep = N.new("ShaderNodeSeparateXYZ")
L.new(geo.outputs["Position"], sep.inputs["Vector"])


def math_node(op, a_in=None, b=None):
    n = N.new("ShaderNodeMath")
    n.operation = op
    for i, v in enumerate((a_in, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            L.new(v, n.inputs[i])
    return n.outputs[0]


# height falloff: exp(-max(z,0)/2.2)
zc = math_node("MAXIMUM", sep.outputs["Z"], 0.0)
fall = math_node("EXPONENT", math_node("MULTIPLY", zc, -1 / 1.7))
nz = N.new("ShaderNodeTexNoise")
nz.inputs["Scale"].default_value = 0.035
nz.inputs["Detail"].default_value = 3
L.new(geo.outputs["Position"], nz.inputs["Vector"])
patch = math_node("ADD", math_node("MULTIPLY", nz.outputs["Fac"], 1.6), -0.3)
ground_fog = math_node("MULTIPLY", math_node("MULTIPLY", fall, patch), 0.045)
outside = math_node("ADD", ground_fog, 0.0062)
# inside the house's box: haze only
inx = math_node("MULTIPLY", math_node("GREATER_THAN", sep.outputs["X"], HOUSE[0]), math_node("LESS_THAN", sep.outputs["X"], HOUSE[2]))
iny = math_node("MULTIPLY", math_node("GREATER_THAN", sep.outputs["Y"], HOUSE[1]), math_node("LESS_THAN", sep.outputs["Y"], HOUSE[3]))
inz = math_node("LESS_THAN", sep.outputs["Z"], 7.0)
inside = math_node("MULTIPLY", math_node("MULTIPLY", inx, iny), inz)
haze = math_node("MULTIPLY", inside, 0.004)
dens = math_node("ADD", math_node("MULTIPLY", outside, math_node("SUBTRACT", 1.0, inside)), haze)
L.new(dens, pv.inputs["Density"])
L.new(pv.outputs[0], out.inputs["Volume"])
bpy.ops.mesh.primitive_cube_add(size=1, location=(HC.x, HC.y, 18))
fog = bpy.context.active_object
fog.name = "hh_fog"
fog.scale = (260, 300, 40)
fog.data.materials.append(fogm)
fog.visible_shadow = False

# ── 6. world + moon ──────────────────────────────────────────────────────────
world = bpy.data.worlds.new("hh_night")
sc.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.006, 0.009, 0.016, 1)
bg.inputs["Strength"].default_value = 1.0

moon_d = bpy.data.lights.new("hh_moon", "SUN")
moon_d.energy = 0.55
moon_d.color = (0.62, 0.72, 0.95)
moon_d.angle = math.radians(0.6)
moon = bpy.data.objects.new("hh_moon", moon_d)
coll.objects.link(moon)


def aim_sun(obj, azimuth_deg, elevation_deg):
    # direction the light travels FROM: azimuth measured from +Y (plan north) toward +X
    az, el = math.radians(azimuth_deg), math.radians(elevation_deg)
    src = Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = (-src).to_track_quat("-Z", "Y")


def area_light(name, loc, size, power, color, rot=(0, 0, 0)):
    d = bpy.data.lights.new(name, "AREA")
    d.energy = power
    d.size = size
    d.color = color
    o = bpy.data.objects.new(name, d)
    o.location = loc
    o.rotation_euler = rot
    coll.objects.link(o)
    return o


def point_light(name, loc, power, color, radius=0.05):
    d = bpy.data.lights.new(name, "POINT")
    d.energy = power
    d.color = color
    d.shadow_soft_size = radius
    o = bpy.data.objects.new(name, d)
    o.location = loc
    coll.objects.link(o)
    return o


WARM = (1.0, 0.62, 0.32)

# ── 7. the figure (optional): a tall, too-thin shape in the treeline ─────────


def cloth_mat(name, color, rough=0.92, sheen=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    if "Sheen Weight" in b.inputs:
        b.inputs["Sheen Weight"].default_value = sheen
    return m


CLOTHES = [cloth_mat("hh_hoodie", (0.03, 0.032, 0.036), sheen=0.3), cloth_mat("hh_pants", (0.02, 0.021, 0.024), sheen=0.2),
           cloth_mat("hh_socks", (0.30, 0.30, 0.31)), cloth_mat("hh_skin", (0.36, 0.31, 0.28), 0.6)]
CLOTHES_LIGHT = [cloth_mat("hh_hoodie_l", (0.16, 0.16, 0.17)), cloth_mat("hh_pants_l", (0.12, 0.12, 0.13)),
                 cloth_mat("hh_socks_l", (0.4, 0.4, 0.41)), cloth_mat("hh_skin_l", (0.36, 0.31, 0.28), 0.6)]


def figure(loc, face_to, height=2.15, pale=False, thick=1.0, pose="hang", light=False):
    """The Understudy: person-shaped, about 15 % too tall, too still, head tilted toward
    the glass, arms a little long. pose "phone" holds its empty hands where a phone would be."""
    me = bpy.data.meshes.new("hh_figure")
    s = height / 2.15
    P = {
        "pelvis": (0, 0, 1.10), "spine": (0, 0.01, 1.40), "chest": (0, 0.02, 1.63), "neck": (0, 0.03, 1.86),
        "head": (0.045, 0.05, 1.97), "crown": (0.11, 0.06, 2.08),
        "hipL": (-0.11, 0, 1.06), "kneeL": (-0.12, 0.02, 0.58), "footL": (-0.12, -0.02, 0.03),
        "hipR": (0.11, 0, 1.06), "kneeR": (0.12, 0.02, 0.58), "footR": (0.13, 0.0, 0.03),
        "shL": (-0.21, 0.02, 1.70), "shR": (0.21, 0.02, 1.70),
    }
    HANG_L = {"elL": (-0.24, 0.02, 1.32), "wrL": (-0.26, 0.04, 0.92), "fiL": (-0.27, 0.06, 0.74)}
    if pose == "phone":
        P.update({"elL": (-0.25, 0.05, 1.36), "wrL": (-0.08, 0.30, 1.30), "fiL": (-0.03, 0.37, 1.35),
                  "elR": (0.25, 0.05, 1.36), "wrR": (0.08, 0.30, 1.30), "fiR": (0.03, 0.37, 1.35)})
        P["head"] = (0.04, 0.09, 1.96)
        P["crown"] = (0.10, 0.13, 2.06)
    elif pose == "person":
        # the scale reference: an ordinary person, head straight, arms relaxed
        P.update(HANG_L)
        P.update({"elR": (0.24, 0.02, 1.36), "wrR": (0.25, 0.04, 1.02), "fiR": (0.25, 0.05, 0.88),
                  "wrL": (-0.25, 0.04, 1.02), "fiL": (-0.25, 0.05, 0.88),
                  "head": (0.0, 0.03, 1.97), "crown": (0.0, 0.03, 2.09)})
    elif pose == "duck":
        # too tall for the doors: bows from the upper back, head tilted, a hand on the jamb
        P.update(HANG_L)
        P.update({"chest": (0, 0.10, 1.60), "neck": (0, 0.27, 1.73), "head": (0.04, 0.37, 1.77), "crown": (0.09, 0.46, 1.80),
                  "shL": (-0.21, 0.10, 1.66), "shR": (0.21, 0.10, 1.66),
                  "elL": (-0.25, 0.16, 1.30), "wrL": (-0.27, 0.20, 0.92), "fiL": (-0.28, 0.22, 0.75),
                  "elR": (0.33, 0.24, 1.64), "wrR": (0.42, 0.40, 1.86), "fiR": (0.43, 0.46, 1.98)})
    elif pose == "glass":
        # forehead almost on the pane, head tilted, one hand flat on the glass above its head
        P.update(HANG_L)
        P.update({"neck": (0, 0.08, 1.86), "head": (0.04, 0.15, 1.96), "crown": (0.10, 0.19, 2.05),
                  "elR": (0.24, 0.12, 1.62), "wrR": (0.20, 0.25, 1.95), "fiR": (0.18, 0.27, 2.14)})
    else:
        P.update({"elL": (-0.24, 0.02, 1.32), "wrL": (-0.26, 0.04, 0.92), "fiL": (-0.27, 0.06, 0.74),
                  "elR": (0.24, 0.02, 1.32), "wrR": (0.26, 0.05, 0.92), "fiR": (0.27, 0.07, 0.74)})
    # ankles a little off the floor, feet sloping down to the toes
    P["footL"] = (P["footL"][0], P["footL"][1], 0.085)
    P["footR"] = (P["footR"][0], P["footR"][1], 0.085)
    P["toeL"] = (P["footL"][0], P["footL"][1] + 0.19, 0.02)
    P["toeR"] = (P["footR"][0] + 0.01, P["footR"][1] + 0.2, 0.02)
    names = list(P)
    verts = [tuple(c * s for c in P[n]) for n in names]
    E = [("footL", "toeL"), ("footR", "toeR"), ("pelvis", "spine"), ("spine", "chest"), ("chest", "neck"), ("neck", "head"), ("head", "crown"),
         ("pelvis", "hipL"), ("hipL", "kneeL"), ("kneeL", "footL"), ("pelvis", "hipR"), ("hipR", "kneeR"), ("kneeR", "footR"),
         ("chest", "shL"), ("shL", "elL"), ("elL", "wrL"), ("wrL", "fiL"), ("chest", "shR"), ("shR", "elR"), ("elR", "wrR"), ("wrR", "fiR")]
    me.from_pydata(verts, [(names.index(x), names.index(y)) for x, y in E], [])
    ob = bpy.data.objects.new("hh_figure", me)
    coll.objects.link(ob)
    ob.modifiers.new("skin", "SKIN")
    sub = ob.modifiers.new("sub", "SUBSURF")
    sub.levels = 2
    sub.render_levels = 2
    radii = {"pelvis": 0.13, "spine": 0.12, "chest": 0.15, "neck": 0.05, "head": 0.10, "crown": 0.08,
             "hipL": 0.08, "kneeL": 0.055, "footL": 0.045, "hipR": 0.08, "kneeR": 0.055, "footR": 0.045,
             "shL": 0.06, "elL": 0.045, "wrL": 0.035, "fiL": 0.02, "shR": 0.06, "elR": 0.045, "wrR": 0.035, "fiR": 0.02,
             "toeL": 0.026, "toeR": 0.026}
    for i, n in enumerate(names):
        r = radii[n] * s * thick
        ob.data.skin_vertices[0].data[i].radius = (r, r)
    ob.data.skin_vertices[0].data[names.index("pelvis")].use_root = True
    if pale:
        ob.data.materials.append(BARK_M)
    else:
        dg2 = bpy.context.evaluated_depsgraph_get()
        dg2.update()
        me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg2))
        ob.modifiers.clear()
        ob.data = me2
        cloth = CLOTHES_LIGHT if light else CLOTHES
        for m in cloth:
            ob.data.materials.append(m)
        part = {"footL": 2, "footR": 2, "toeL": 2, "toeR": 2,
                "kneeL": 1, "kneeR": 1, "hipL": 1, "hipR": 1, "pelvis": 1,
                "wrL": 3, "wrR": 3, "fiL": 3, "fiR": 3, "neck": 3, "head": 3, "crown": 0}
        jp = {n: Vector(P[n]) * s for n in P}
        for poly in ob.data.polygons:
            c = poly.center
            near = min(jp, key=lambda n: (jp[n] - c).length)
            idx = part.get(near, 0)
            if near in ("wrL", "wrR") and c.z > jp[near].z + 0.04 * s:
                idx = 0  # the cuff
            poly.material_index = idx
    ob.location = loc
    d = Vector(face_to) - Vector(loc)
    ob.rotation_euler = (0, 0, math.atan2(d.x, -d.y) + math.pi)
    return ob


# ── 8. shots ─────────────────────────────────────────────────────────────────


def camera(loc, look, lens, name="hh_cam"):
    cd = bpy.data.cameras.new(name)
    cd.lens = lens
    cd.sensor_fit = "HORIZONTAL"
    cd.sensor_width = 36
    cd.clip_start = 0.05
    cd.clip_end = 600
    co = bpy.data.objects.new(name, cd)
    co.location = loc
    co.rotation_mode = "QUATERNION"
    co.rotation_quaternion = (Vector(look) - Vector(loc)).to_track_quat("-Z", "Y")
    coll.objects.link(co)
    sc.camera = co
    return co


def clear_view(cam_loc, target, half_deg, keep_near=0.0):
    """Remove trees that stand inside the view cone between the camera and the target."""
    c = Vector(cam_loc)
    axis = (Vector(target) - c)
    far = axis.length
    axis.normalize()
    n = 0
    for ob in [o for o in bpy.data.objects if o.name.startswith("hh_tree") and o.type == "MESH"]:
        v = Vector((ob.location.x, ob.location.y, c.z)) - Vector((c.x, c.y, c.z))
        d = v.length
        if d < 0.5 or d > far + 6 or d < keep_near:
            continue
        flat_axis = Vector((axis.x, axis.y, 0)).normalized()
        ang = math.degrees(flat_axis.angle(v.normalized()))
        if ang < half_deg or (d < 9 and ang < 40):
            bpy.data.objects.remove(ob, do_unlink=True)
            n += 1
    REPORT["cleared"] = n


def trunk(name, loc, seed=3, scale=1.0):
    ob = bpy.data.objects.new(name, templates[seed % len(templates)])
    ob.location = loc
    ob.scale = (scale, scale, scale)
    ob.rotation_euler = (0, math.radians(2), 0)
    coll.objects.link(ob)
    return ob


exposure = 0.0
if a.shot == "key":
    # From the treeline north-west of the back of the house. The moon is behind the house.
    aim_sun(moon, azimuth_deg=212, elevation_deg=27)
    CAM, TGT = (-13.5, 15.5, 1.6), (5.0, -10.0, 3.0)
    camera(CAM, TGT, 30)
    clear_view(CAM, TGT, 21)
    trunk("hh_tree_frame", (-4.5, 10.9, ground_z(-4.5, 10.9)), seed=5, scale=0.95)
    # one lit window: the first-floor living room; everything else is dark
    area_light("hh_lit_living", (5.0, -8.5, 5.3), 1.6, 260, WARM, rot=(0, 0, 0))
    point_light("hh_lamp_living", (2.2, -6.0, 3.9), 25, WARM, 0.12)
    exposure = 0.6
    if a.figure:
        figure((-9.0, -1.0, ground_z(-9.0, -1.0)), (3, -14, 0), 2.15, thick=1.15)
elif a.shot == "inside":
    # First person in the den, lights off, torch on, looking out through the glass at the back.
    aim_sun(moon, azimuth_deg=20, elevation_deg=30)
    cam = camera((5.6, -5.35, 1.72), (4.4, 4.0, 1.25), 22)
    clear_view((5.6, -5.35, 1.72), (4.0, 6.0, 1.2), 9)
    td = bpy.data.lights.new("hh_torch", "SPOT")
    td.energy = 170
    td.color = (1.0, 0.92, 0.80)
    td.spot_size = math.radians(42)
    td.spot_blend = 0.75
    td.shadow_soft_size = 0.02
    torch = bpy.data.objects.new("hh_torch", td)
    torch.location = (5.85, -5.15, 1.50)
    torch.rotation_mode = "QUATERNION"
    torch.rotation_quaternion = (Vector((4.3, -2.4, 0.35)) - torch.location).to_track_quat("-Z", "Y")
    coll.objects.link(torch)
    exposure = 0.9
    if a.figure:
        figure((3.75, -0.30, -0.12), (8.0, -3.2, 0), 2.15, pose="phone")
elif a.shot == "landing":
    # First person on the landing, looking down over the glass rail into the foyer void.
    aim_sun(moon, azimuth_deg=188, elevation_deg=13)
    moon_d.energy = 1.6
    camera((1.0, -21.2, 4.8), (2.0, -28.6, 1.2), 20)
    area_light("hh_void_fill", (2.0, -25.0, 5.6), 2.5, 2.2, (0.55, 0.65, 0.9), rot=(0, 0, 0))
    exposure = 1.7
    if a.figure:
        figure((2.4, -29.1, 0.0), (2.0, -20, 0), 2.15)

elif a.shot == "play":
    # First person in the upstairs library hall at 3:07, torch on, the main bedroom door ajar at the end.
    aim_sun(moon, azimuth_deg=96, elevation_deg=24)
    moon_d.energy = 1.4
    camera((3.45, -14.55, 4.76), (4.55, -28.4, 4.25), 21)
    leaf = bpy.data.objects.get("wall__f-ms-door__door0_leaf")
    if leaf:
        # swing the leaf open 32 degrees about its east hinge, into the bedroom
        from mathutils import Matrix
        hinge = Vector((5.12, -28.67, 0))
        leaf.matrix_world = Matrix.Translation(hinge) @ Matrix.Rotation(math.radians(32), 4, "Z") @ Matrix.Translation(-hinge) @ leaf.matrix_world
    td = bpy.data.lights.new("hh_torch", "SPOT")
    td.energy = 240
    td.color = (0.92, 0.95, 1.0)
    td.spot_size = math.radians(40)
    td.spot_blend = 0.8
    td.shadow_soft_size = 0.02
    torch = bpy.data.objects.new("hh_torch", td)
    torch.location = (3.25, -14.75, 4.45)
    torch.rotation_mode = "QUATERNION"
    torch.rotation_quaternion = (Vector((4.0, -20.5, 3.15)) - torch.location).to_track_quat("-Z", "Y")
    coll.objects.link(torch)
    haze.node.inputs[1].default_value = 0.014
    area_light("hh_bed_moon", (4.95, -31.6, 4.4), 1.2, 9, (0.6, 0.7, 0.95), rot=(math.radians(-90), 0, 0))
    exposure = 0.0
    if a.figure:
        # far down the landing, in the bedroom doorway, unlit
        figure((4.62, -29.05, 3.1), (3.45, -14.55, 0), 2.15)
elif a.shot == "sheet":
    # The silhouette sheet: four poses and a person for scale, back-lit on a dark stage.
    ground_obj = bpy.data.objects.get("hh_ground")
    if ground_obj:
        for v in ground_obj.data.vertices:
            v.co.z = 0.0
    bpy.data.objects.remove(fog, do_unlink=True)
    moon_d.energy = 0.0
    bg.inputs["Color"].default_value = (0.004, 0.005, 0.008, 1)
    bd = bpy.data.materials.new("hh_backdrop")
    bd.use_nodes = True
    bnt = bd.node_tree
    bnt.nodes.clear()
    bout = bnt.nodes.new("ShaderNodeOutputMaterial")
    bem = bnt.nodes.new("ShaderNodeEmission")
    btc = bnt.nodes.new("ShaderNodeTexCoord")
    bsep = bnt.nodes.new("ShaderNodeSeparateXYZ")
    bramp = bnt.nodes.new("ShaderNodeValToRGB")
    bramp.color_ramp.interpolation = "EASE"
    bramp.color_ramp.elements[0].position = 0.0
    bramp.color_ramp.elements[0].color = (0.085, 0.10, 0.14, 1)
    bramp.color_ramp.elements[1].position = 0.62
    bramp.color_ramp.elements[1].color = (0.006, 0.008, 0.012, 1)
    bnt.links.new(btc.outputs["Generated"], bsep.inputs["Vector"])
    bnt.links.new(bsep.outputs["Y"], bramp.inputs["Fac"])
    bnt.links.new(bramp.outputs["Color"], bem.inputs["Color"])
    bem.inputs["Strength"].default_value = 2.2
    bnt.links.new(bem.outputs[0], bout.inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=1, location=(3.3, 7.0, 2.6), rotation=(math.radians(90), 0, 0))
    backdrop = bpy.context.active_object
    backdrop.name = "hh_backdrop"
    backdrop.scale = (30, 8, 1)
    backdrop.data.materials.append(bd)
    backdrop.visible_shadow = False
    xs = {"person": -2.2, "hang": 0.4, "phone": 3.0, "duck": 5.7, "glass": 8.6}
    person = figure((xs["person"], 3.0, 0.0), (xs["person"], -10, 0), 1.78, pose="person", light=True)
    figure((xs["hang"], 3.0, 0.0), (xs["hang"] - 3, -10, 0), 2.15, pose="hang")
    figure((xs["phone"], 3.0, 0.0), (xs["phone"] + 10, 3.0, 0), 2.15, pose="phone")
    figure((xs["duck"], 3.0, 0.0), (xs["duck"] + 5, -8, 0), 2.15, pose="duck")
    figure((xs["glass"], 3.0, 0.0), (xs["glass"] + 10, 3.0, 0), 2.15, pose="glass")
    frame_m = bpy.data.materials.new("hh_frame")
    frame_m.use_nodes = True
    frame_m.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = (0.5, 0.5, 0.48, 1)

    def box(name, c, size, mat):
        bpy.ops.mesh.primitive_cube_add(size=1, location=c)
        b = bpy.context.active_object
        b.name = name
        b.scale = size
        b.data.materials.append(mat)
        return b

    # a 2.04 m door frame for the duck, a glass pane for the last pose
    dy = 3.0
    box("hh_jamb_a", (xs["duck"] - 0.47, dy, 1.02), (0.06, 0.12, 2.04), frame_m)
    box("hh_jamb_b", (xs["duck"] + 0.47, dy, 1.02), (0.06, 0.12, 2.04), frame_m)
    box("hh_head", (xs["duck"], dy, 2.07), (1.0, 0.12, 0.06), frame_m)
    glass_m = bpy.data.materials.new("hh_glass")
    glass_m.use_nodes = True
    gb = glass_m.node_tree.nodes.get("Principled BSDF")
    gb.inputs["Base Color"].default_value = (0.75, 0.82, 0.9, 1)
    gb.inputs["Roughness"].default_value = 0.05
    gb.inputs["Transmission Weight"].default_value = 1.0
    box("hh_pane", (xs["glass"] + 0.31, 3.0, 1.25), (0.02, 1.3, 2.5), glass_m)
    # back light: a wide soft source behind the line-up, a cold rim from above
    area_light("hh_rim", (3.3, 6.0, 5.5), 14.0, 4200, (0.7, 0.78, 0.95), rot=(math.radians(-50), 0, 0))
    area_light("hh_fill", (3.3, -6.0, 3.0), 14.0, 25, (0.6, 0.66, 0.8), rot=(math.radians(80), 0, 0))
    cd = bpy.data.cameras.new("hh_sheet")
    cd.type = "ORTHO"
    cd.ortho_scale = 13.2
    cd.sensor_fit = "HORIZONTAL"
    co = bpy.data.objects.new("hh_sheet", cd)
    co.location = (3.3, -12.0, 1.73)
    co.rotation_euler = (math.radians(90), 0, 0)
    coll.objects.link(co)
    sc.camera = co
    exposure = 0.0



def simple_mat(name, color, rough=0.8, metal=0.0, noise_scale=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if noise_scale:
        nt = m.node_tree
        tc = nt.nodes.new("ShaderNodeTexCoord")
        nz = nt.nodes.new("ShaderNodeTexNoise")
        nz.inputs["Scale"].default_value = noise_scale
        nz.inputs["Detail"].default_value = 8
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["To Min"].default_value = 0.75
        mr.inputs["To Max"].default_value = 1.15
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        mix.inputs["A"].default_value = (*color, 1)
        nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
        nt.links.new(nz.outputs["Fac"], mr.inputs["Value"])
        nt.links.new(mr.outputs["Result"], mix.inputs["B"])
        nt.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    return m


def slab(name, x0, x1, y0, y1, z0, z1, mat):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    o = bpy.context.active_object
    o.name = name
    o.scale = (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0))
    o.data.materials.append(mat)
    return o


def build_street():
    """A generic suburban street at night: road, kerbs, footpaths, verges, front yards,
    dark neighbour houses (simple massing, no real neighbours) and streetlights."""
    M = {
        "road": simple_mat("hh_asphalt", (0.035, 0.036, 0.04), 0.85, noise_scale=40),
        "kerb": simple_mat("hh_kerb", (0.32, 0.31, 0.29), 0.8, noise_scale=20),
        "path": simple_mat("hh_path", (0.28, 0.27, 0.25), 0.85, noise_scale=12),
        "grass": simple_mat("hh_grass", (0.035, 0.045, 0.03), 0.95, noise_scale=6),
        "drive": simple_mat("hh_drive", (0.26, 0.25, 0.23), 0.8, noise_scale=10),
        "wallA": simple_mat("hh_wall_a", (0.30, 0.29, 0.28), 0.85, noise_scale=3),
        "wallB": simple_mat("hh_wall_b", (0.30, 0.29, 0.28), 0.85, noise_scale=3),
        "wallC": simple_mat("hh_wall_c", (0.36, 0.35, 0.33), 0.85, noise_scale=3),
        "roof": simple_mat("hh_roof", (0.05, 0.055, 0.06), 0.5, 0.6),
        "glass": simple_mat("hh_dark_glass", (0.01, 0.012, 0.016), 0.06),
        "garage": simple_mat("hh_garage", (0.08, 0.085, 0.09), 0.55, 0.4),
        "pole": simple_mat("hh_pole", (0.18, 0.18, 0.18), 0.5, 0.7),
        "fence": simple_mat("hh_fence", (0.06, 0.065, 0.07), 0.6, 0.5),
    }
    Z = -0.12
    X0, X1 = -60, 72
    # the road and both sides, running east-west
    slab("hh_road", X0, X1, -53.0, -45.5, Z - 0.05, Z + 0.0, M["road"])
    for y0, y1 in ((-45.5, -45.25), (-53.25, -53.0)):
        slab("hh_kerb", X0, X1, y0, y1, Z, Z + 0.12, M["kerb"])
    slab("hh_verge_n", X0, X1, -45.25, -42.9, Z, Z + 0.06, M["grass"])
    slab("hh_path_n", X0, X1, -42.9, -41.4, Z, Z + 0.08, M["path"])
    slab("hh_verge_s", X0, X1, -55.6, -53.25, Z, Z + 0.06, M["grass"])
    slab("hh_path_s", X0, X1, -57.1, -55.6, Z, Z + 0.08, M["path"])
    # our front yard: lawn, the driveway to the garage and a path to the porch
    slab("hh_lawn_ours", 0.2, 10.0, -41.4, -35.8, Z, Z + 0.05, M["grass"])
    slab("hh_drive_ours", 3.7, 9.7, -45.3, -34.3, Z, Z + 0.07, M["drive"])
    slab("hh_porch_path", 1.0, 2.6, -41.4, -30.8, Z, Z + 0.07, M["path"])
    rnd2 = random.Random(5)

    def house(x0, x1, front_y, facing, storeys, wall):
        """facing = -1: front faces the road to the south (this side); +1: faces north."""
        w = x1 - x0 - 2.4
        cx = (x0 + x1) / 2
        d = 15.5
        h = 3.0 if storeys == 1 else 6.0
        y_front = front_y
        y_back = front_y - facing * d
        ya, yb = sorted((y_front, y_back))
        body = slab("hh_nb", cx - w / 2, cx + w / 2, ya, yb, Z, Z + h, M[wall])
        slab("hh_nb_roof", cx - w / 2 - 0.45, cx + w / 2 + 0.45, ya - 0.45, yb + 0.45, Z + h, Z + h + 0.22, M["roof"])
        fy = y_front + facing * 0.02 * -1  # just proud of the facade
        fy = y_front - facing * -0.03
        # garage on one side, front door + windows on the other
        g_left = rnd2.random() < 0.5
        gx0 = cx - w / 2 + 0.6 if g_left else cx + w / 2 - 6.0
        slab("hh_nb_garage", gx0, gx0 + 5.4, fy - 0.02, fy + 0.02, Z, Z + 2.35, M["garage"])
        wx = cx + w / 2 - 3.6 if g_left else cx - w / 2 + 1.2
        slab("hh_nb_win", wx, wx + 2.2, fy - 0.025, fy + 0.025, Z + 0.9, Z + 2.3, M["glass"])
        if storeys == 2:
            for k in range(2):
                ux = cx - w / 2 + 1.2 + k * (w - 4.0)
                slab("hh_nb_win_up", ux, ux + 2.6, fy - 0.025, fy + 0.025, Z + 3.9, Z + 5.4, M["glass"])
        # driveway to the kerb
        ky = -45.4 if facing < 0 else -53.1
        slab("hh_nb_drive", gx0, gx0 + 5.4, min(fy, ky), max(fy, ky), Z, Z + 0.07, M["drive"])
        # a low front fence on the boundary line, broken by the driveway
        by = -41.4 if facing < 0 else -57.1
        slab("hh_nb_fence", x0 + 0.1, gx0 - 0.2, by - 0.03, by + 0.03, Z, Z + 0.9, M["fence"])
        return body

    lots = [(-35.2, -23.9), (-23.9, -12.6), (-12.6, -1.32), (10.01, 21.3), (21.3, 32.6), (32.6, 43.9), (43.9, 55.2)]
    walls = ["wallA", "wallB", "wallC"]
    for i, (x0, x1) in enumerate(lots):
        house(x0, x1, -35.8 - rnd2.uniform(-1.5, 1.5), -1, 2 if i % 3 != 1 else 1, walls[i % 3])
    for i, (x0, x1) in enumerate([(-35, -23.7), (-23.7, -12.4), (-12.4, -1.1), (-1.1, 10.2), (10.2, 21.5), (21.5, 32.8), (32.8, 44.1), (44.1, 55.4)]):
        house(x0, x1, -62.5 + rnd2.uniform(-1.5, 1.5), 1, 1 if i % 2 else 2, walls[(i + 1) % 3])

    lamps = []

    def streetlight(x, y, on, flip=False):
        slab("hh_pole", x - 0.07, x + 0.07, y - 0.07, y + 0.07, Z, Z + 7.2, M["pole"])
        dy = -1.4 if flip else 1.4
        slab("hh_arm", x - 0.04, x + 0.04, min(y, y + dy), max(y, y + dy), Z + 7.1, Z + 7.2, M["pole"])
        hy = y + dy
        slab("hh_lamp_head", x - 0.18, x + 0.18, hy - 0.35, hy + 0.35, Z + 7.0, Z + 7.12, M["pole"])
        if on:
            ld = bpy.data.lights.new("hh_street", "SPOT")
            ld.energy = 2600
            ld.color = (1.0, 0.72, 0.42)
            ld.spot_size = math.radians(110)
            ld.spot_blend = 0.6
            ld.shadow_soft_size = 0.15
            lo = bpy.data.objects.new("hh_street", ld)
            lo.location = (x, hy, Z + 6.95)
            lo.rotation_euler = (0, 0, 0)
            coll.objects.link(lo)
            em = simple_mat("hh_lamp_glow", (1, 0.8, 0.5), 0.4)
            em.node_tree.nodes.get("Principled BSDF").inputs["Emission Color"].default_value = (1, 0.78, 0.5, 1)
            em.node_tree.nodes.get("Principled BSDF").inputs["Emission Strength"].default_value = 25
            slab("hh_lamp_lens", x - 0.14, x + 0.14, hy - 0.28, hy + 0.28, Z + 6.96, Z + 7.0, em)
        lamps.append((x, y, on))

    # the lights died toward the house: only the one by our driveway is still on
    for x, on in ((-52, False), (-22, False), (6.5, True), (36, False), (64, False)):
        streetlight(x, -44.1, on, flip=True)
    return M


if a.shot == "street":
    build_street()
    aim_sun(moon, azimuth_deg=355, elevation_deg=24)
    moon_d.energy = 0.7
    CAM, TGT = (18.5, -57.6, 1.6), (3.0, -37.0, 3.6)
    camera(CAM, TGT, 30)
    area_light("hh_lit_master", (5.6, -33.0, 4.7), 1.4, 220, WARM, rot=(0, 0, 0))
    point_light("hh_lamp_master", (4.2, -34.8, 3.9), 18, WARM, 0.1)
    exposure = 0.8
    if a.figure:
        figure((5.05, -35.2, 3.1), (5.6, -60.0, 0), 2.15)
elif a.shot == "title":
    build_street()
    aim_sun(moon, azimuth_deg=86, elevation_deg=14)
    moon_d.energy = 0.45
    camera((-44.0, -49.2, 1.7), (12.0, -45.0, 2.4), 32)
    area_light("hh_lit_master", (5.6, -33.0, 4.7), 1.4, 260, WARM, rot=(0, 0, 0))
    exposure = 1.0
elif a.shot == "hide":
    # Under your own bed, looking out at the moonlit floor by the window. It is standing there.
    aim_sun(moon, azimuth_deg=262, elevation_deg=36)
    moon_d.energy = 3.0
    bed_m = simple_mat("hh_bed", (0.05, 0.045, 0.04), 0.7)
    duvet_m = simple_mat("hh_duvet", (0.42, 0.42, 0.44), 0.9, noise_scale=4)
    slat_m = simple_mat("hh_slat", (0.12, 0.09, 0.06), 0.7)
    floor_z = 0.1
    bx0, bx1, by0, by1 = 1.35, 2.88, -10.0, -7.95
    for lx, ly in ((bx0 + 0.04, by0 + 0.04), (bx1 - 0.04, by0 + 0.04), (bx0 + 0.04, by1 - 0.04), (bx1 - 0.04, by1 - 0.04)):
        slab("hh_bed_leg", lx - 0.035, lx + 0.035, ly - 0.035, ly + 0.035, floor_z, floor_z + 0.3, bed_m)
    slab("hh_bed_rail_w", bx0, bx0 + 0.05, by0, by1, floor_z + 0.22, floor_z + 0.36, bed_m)
    slab("hh_bed_rail_e", bx1 - 0.05, bx1, by0, by1, floor_z + 0.22, floor_z + 0.36, bed_m)
    slab("hh_bed_rail_n", bx0, bx1, by1 - 0.05, by1, floor_z + 0.22, floor_z + 0.36, bed_m)
    for k in range(13):
        sy = by0 + 0.1 + k * 0.15
        slab("hh_slat", bx0 + 0.05, bx1 - 0.05, sy, sy + 0.08, floor_z + 0.33, floor_z + 0.355, slat_m)
    slab("hh_mattress", bx0, bx1, by0, by1, floor_z + 0.36, floor_z + 0.6, duvet_m)
    duv = slab("hh_duvet_w", bx0 - 0.06, bx0, by0 + 0.05, by1 + 0.1, floor_z + 0.24, floor_z + 0.64, duvet_m)
    dm = duv.modifiers.new("sub", "SUBSURF")
    dm.levels = 3
    dm.render_levels = 3
    tex = bpy.data.textures.new("hh_folds", "CLOUDS")
    tex.noise_scale = 0.18
    disp = duv.modifiers.new("folds", "DISPLACE")
    disp.texture = tex
    disp.strength = 0.05
    camera((2.25, -9.05, floor_z + 0.17), (0.35, -7.7, floor_z + 0.24), 22)
    sc.camera.data.dof.use_dof = True
    sc.camera.data.dof.focus_distance = 1.25
    sc.camera.data.dof.aperture_fstop = 2.2
    exposure = 2.1
    if a.figure:
        figure((0.98, -7.75, floor_z), (2.2, -8.6, 0), 2.15)



def build_city():
    """Level 88: the upper floor of the house at the top of a tower, a city 320 m below.
    Towers are boxes with window grids lit in world space, so every floor is 3.5 m high
    whatever the box size. A sodium street grid glows through low smog; a cloud ceiling
    is lit from below; one magenta sign. Restraint over neon."""
    rc = random.Random(88)
    STREET_Z = -320.0

    # facade material: world-aligned window grid, a random share lit, warm or cool per tower
    m, nt = mat("hh_facade")
    N, L = nt.nodes, nt.links
    out = N.new("ShaderNodeOutputMaterial")
    bs = N.new("ShaderNodeBsdfPrincipled")
    bs.inputs["Base Color"].default_value = (0.012, 0.014, 0.018, 1)
    bs.inputs["Roughness"].default_value = 0.25
    bs.inputs["Metallic"].default_value = 0.6
    geo = N.new("ShaderNodeNewGeometry")
    sepP = N.new("ShaderNodeSeparateXYZ")
    sepN = N.new("ShaderNodeSeparateXYZ")
    L.new(geo.outputs["Position"], sepP.inputs["Vector"])
    L.new(geo.outputs["Normal"], sepN.inputs["Vector"])

    def mnode(op, a1, b1=None):
        n = N.new("ShaderNodeMath")
        n.operation = op
        for i, v in enumerate((a1, b1)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L.new(v, n.inputs[i])
        return n.outputs[0]

    ax = mnode("ABSOLUTE", sepN.outputs["X"])
    ay = mnode("ABSOLUTE", sepN.outputs["Y"])
    az = mnode("ABSOLUTE", sepN.outputs["Z"])
    horiz = mnode("ADD", mnode("MULTIPLY", sepP.outputs["X"], ay), mnode("MULTIPLY", sepP.outputs["Y"], ax))
    # one cell per window: 3 m wide, 3.5 m floors; a window inset in each cell; ~30 % lit at random
    cu = mnode("DIVIDE", horiz, 3.0)
    cv = mnode("DIVIDE", sepP.outputs["Z"], 3.5)
    fu = mnode("FRACT", cu)
    fv = mnode("FRACT", cv)
    inset = mnode("MULTIPLY", mnode("MULTIPLY", mnode("GREATER_THAN", fu, 0.14), mnode("LESS_THAN", fu, 0.86)),
                  mnode("MULTIPLY", mnode("GREATER_THAN", fv, 0.22), mnode("LESS_THAN", fv, 0.82)))
    cell = N.new("ShaderNodeCombineXYZ")
    L.new(mnode("FLOOR", cu), cell.inputs["X"])
    L.new(mnode("FLOOR", cv), cell.inputs["Y"])
    rnd_attr = N.new("ShaderNodeAttribute")
    rnd_attr.attribute_name = "tower_rnd"
    L.new(mnode("MULTIPLY", rnd_attr.outputs["Fac"], 977.0), cell.inputs["Z"])
    wn = N.new("ShaderNodeTexWhiteNoise")
    wn.noise_dimensions = "3D"
    L.new(cell.outputs["Vector"], wn.inputs["Vector"])
    lit = mnode("GREATER_THAN", wn.outputs["Value"], 0.885)
    # uneven brightness: some windows a dim lamp, some a bright office panel
    level = mnode("ADD", 0.25, mnode("MULTIPLY", mnode("FRACT", mnode("MULTIPLY", wn.outputs["Value"], 37.0)), 1.6))
    notmortar = inset
    walls = mnode("SUBTRACT", 1.0, mnode("GREATER_THAN", az, 0.5))
    mask = mnode("MULTIPLY", mnode("MULTIPLY", lit, notmortar), walls)
    oi = N.new("ShaderNodeAttribute")
    oi.attribute_name = "tower_rnd"
    ramp = N.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (1.0, 0.72, 0.42, 1)
    ramp.color_ramp.elements[1].position = 1.0
    ramp.color_ramp.elements[0].position = 0.45
    ramp.color_ramp.elements[1].position = 0.55
    ramp.color_ramp.elements[1].color = (0.62, 0.8, 1.0, 1)
    L.new(oi.outputs["Fac"], ramp.inputs["Fac"])
    L.new(ramp.outputs["Color"], bs.inputs["Emission Color"])
    strength = mnode("MULTIPLY", mnode("MULTIPLY", mask, level), 3.4)
    L.new(strength, bs.inputs["Emission Strength"])
    L.new(bs.outputs[0], out.inputs[0])
    facade = m

    red = simple_mat("hh_warning", (1, 0.1, 0.05), 0.4)
    red.node_tree.nodes.get("Principled BSDF").inputs["Emission Color"].default_value = (1, 0.08, 0.04, 1)
    red.node_tree.nodes.get("Principled BSDF").inputs["Emission Strength"].default_value = 60

    verts, faces, rnds, lamps = [], [], [], []
    cube = [(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)]
    quads = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    n_towers = 0
    for gx in range(-60, 61):
        for gy in range(1, 82):
            x = gx * 62 + rc.uniform(-18, 18) + 5
            y = gy * 62 + rc.uniform(-18, 18) + 20
            if math.hypot(x - 5, y) < 90:
                continue
            w = rc.uniform(22, 58) / 2
            d = rc.uniform(22, 58) / 2
            dist = math.hypot(x - 5, y)
            mega = rc.random() < 0.05 and dist > 420
            # most rooftops sit just below the penthouse floor, so the city spreads out under you
            h = rc.uniform(330, 560) if mega else (rc.uniform(200, 312) if rc.random() < 0.7 else rc.uniform(70, 200))
            k = len(verts)
            for cx, cy, cz in cube:
                verts.append((x + cx * w, y + cy * d, STREET_Z + (cz + 1) * h / 2))
            for q in quads:
                faces.append(tuple(k + i for i in q))
            r = rc.random()
            rnds.extend([r] * 6)
            n_towers += 1
            if mega:
                lamps.append((x, y, STREET_Z + h + 1.5))
    tm = bpy.data.meshes.new("hh_city")
    tm.from_pydata(verts, [], faces)
    tm.update()
    attr = tm.attributes.new("tower_rnd", "FLOAT", "FACE")
    attr.data.foreach_set("value", rnds)
    city = bpy.data.objects.new("hh_city", tm)
    city.data.materials.append(facade)
    coll.objects.link(city)
    lm = bpy.data.meshes.new("hh_warning_lamps")
    lv, lf = [], []
    for (x, y, z) in lamps:
        k = len(lv)
        for cx, cy, cz in cube:
            lv.append((x + cx * 1.2, y + cy * 1.2, z + cz * 1.2))
        for q in quads:
            lf.append(tuple(k + i for i in q))
    lm.from_pydata(lv, [], lf)
    lamp_o = bpy.data.objects.new("hh_warning_lamps", lm)
    lamp_o.data.materials.append(red)
    coll.objects.link(lamp_o)
    REPORT["towers"] = n_towers

    # the street grid far below, sodium-lit
    sg, nt2 = mat("hh_streets")
    N2, L2 = nt2.nodes, nt2.links
    o2 = N2.new("ShaderNodeOutputMaterial")
    em = N2.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (1.0, 0.52, 0.18, 1)
    g2 = N2.new("ShaderNodeNewGeometry")
    sp2 = N2.new("ShaderNodeSeparateXYZ")
    L2.new(g2.outputs["Position"], sp2.inputs["Vector"])

    def m2(op, a1, b1=None):
        n = N2.new("ShaderNodeMath")
        n.operation = op
        for i, v in enumerate((a1, b1)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L2.new(v, n.inputs[i])
        return n.outputs[0]

    def line(coord):
        f = m2("FRACT", m2("DIVIDE", coord, 62.0))
        return m2("LESS_THAN", m2("ABSOLUTE", m2("SUBTRACT", f, 0.5)), 0.06)

    streets = m2("MAXIMUM", line(m2("ADD", sp2.outputs["X"], 26.0)), line(m2("ADD", sp2.outputs["Y"], 11.0)))
    L2.new(m2("MULTIPLY", streets, 5.0), em.inputs["Strength"])
    L2.new(em.outputs[0], o2.inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=1, location=(5, 2600, STREET_Z + 0.2))
    plane = bpy.context.active_object
    plane.scale = (9000, 5400, 1)
    plane.data.materials.append(sg)

    # one magenta sign, mid distance, on a tower face toward us
    sign = simple_mat("hh_sign", (0.9, 0.1, 0.5), 0.4)
    sign.node_tree.nodes.get("Principled BSDF").inputs["Emission Color"].default_value = (1.0, 0.12, 0.55, 1)
    sign.node_tree.nodes.get("Principled BSDF").inputs["Emission Strength"].default_value = 22
    bpy.ops.mesh.primitive_plane_add(size=1, location=(-150, 470, 26), rotation=(math.radians(90), 0, math.radians(4)))
    sg_o = bpy.context.active_object
    sg_o.scale = (6, 30, 1)
    sg_o.data.materials.append(sign)

    # smog and a cloud ceiling: one volume beyond the balcony, glowing amber low down
    vm, nt3 = mat("hh_smog")
    N3, L3 = nt3.nodes, nt3.links
    o3 = N3.new("ShaderNodeOutputMaterial")
    pv = N3.new("ShaderNodeVolumePrincipled")
    pv.inputs["Color"].default_value = (0.55, 0.5, 0.55, 1)
    pv.inputs["Emission Color"].default_value = (1.0, 0.42, 0.16, 1)
    g3 = N3.new("ShaderNodeNewGeometry")
    sp3 = N3.new("ShaderNodeSeparateXYZ")
    L3.new(g3.outputs["Position"], sp3.inputs["Vector"])

    def m3(op, a1, b1=None):
        n = N3.new("ShaderNodeMath")
        n.operation = op
        for i, v in enumerate((a1, b1)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L3.new(v, n.inputs[i])
        return n.outputs[0]

    above = m3("SUBTRACT", sp3.outputs["Z"], STREET_Z)
    low = m3("EXPONENT", m3("MULTIPLY", m3("MAXIMUM", above, 0.0), -1 / 110.0))
    nz = N3.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 0.004
    nz.inputs["Detail"].default_value = 4
    L3.new(g3.outputs["Position"], nz.inputs["Vector"])
    cloud = m3("MULTIPLY", m3("MULTIPLY", m3("GREATER_THAN", sp3.outputs["Z"], 140.0), m3("LESS_THAN", sp3.outputs["Z"], 260.0)), m3("MAXIMUM", m3("SUBTRACT", nz.outputs["Fac"], 0.42), 0.0))
    dens = m3("ADD", m3("ADD", m3("MULTIPLY", low, 0.0018), 0.00006), m3("MULTIPLY", cloud, 0.02))
    L3.new(dens, pv.inputs["Density"])
    low_e = m3("EXPONENT", m3("MULTIPLY", m3("MAXIMUM", above, 0.0), -1 / 60.0))
    glow = m3("ADD", m3("MULTIPLY", low_e, 0.0012), m3("MULTIPLY", cloud, 0.005))
    L3.new(glow, pv.inputs["Emission Strength"])
    # sodium amber down in the streets, a cooler violet on the cloud underside
    mixc = N3.new("ShaderNodeMix")
    mixc.data_type = "RGBA"
    mixc.inputs["A"].default_value = (1.0, 0.42, 0.16, 1)
    mixc.inputs["B"].default_value = (0.42, 0.3, 0.75, 1)
    L3.new(m3("GREATER_THAN", sp3.outputs["Z"], 100.0), mixc.inputs["Factor"])
    L3.new(mixc.outputs["Result"], pv.inputs["Emission Color"])
    L3.new(pv.outputs[0], o3.inputs["Volume"])
    bpy.ops.mesh.primitive_cube_add(size=1, location=(5, 2760, -35))
    vol = bpy.context.active_object
    vol.name = "hh_smog"
    vol.scale = (9400, 5500, 590)
    vol.data.materials.append(vm)
    vol.visible_shadow = False

    # rain on the glass: droplets as a bump on a clean glass
    gm, nt4 = mat("hh_rain_glass")
    N4, L4 = nt4.nodes, nt4.links
    o4 = N4.new("ShaderNodeOutputMaterial")
    gb = N4.new("ShaderNodeBsdfPrincipled")
    gb.inputs["Base Color"].default_value = (0.92, 0.95, 0.97, 1)
    gb.inputs["Roughness"].default_value = 0.02
    gb.inputs["Transmission Weight"].default_value = 1.0
    gb.inputs["IOR"].default_value = 1.45
    tc4 = N4.new("ShaderNodeTexCoord")
    mp4 = N4.new("ShaderNodeMapping")
    mp4.inputs["Scale"].default_value = (1.0, 1.0, 0.55)
    vo = N4.new("ShaderNodeTexVoronoi")
    vo.inputs["Scale"].default_value = 34
    vo.inputs["Randomness"].default_value = 1.0
    mr = N4.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = 0.0
    mr.inputs["From Max"].default_value = 0.16
    mr.inputs["To Min"].default_value = 1.0
    mr.inputs["To Max"].default_value = 0.0
    bump = N4.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.35
    L4.new(tc4.outputs["Object"], mp4.inputs["Vector"])
    L4.new(mp4.outputs["Vector"], vo.inputs["Vector"])
    L4.new(vo.outputs["Distance"], mr.inputs["Value"])
    L4.new(mr.outputs["Result"], bump.inputs["Height"])
    L4.new(bump.outputs["Normal"], gb.inputs["Normal"])
    L4.new(gb.outputs[0], o4.inputs[0])
    for o in bpy.data.objects:
        if o.name.startswith("wall__f-n2__window") and o.name.endswith("_glass"):
            o.data.materials.clear()
            o.data.materials.append(gm)
        if o.name.startswith("floor__balcony"):
            for slot in o.material_slots:
                if slot.material:
                    wet = slot.material.copy()
                    b = wet.node_tree.nodes.get("Principled BSDF") if wet.use_nodes else None
                    if b:
                        b.inputs["Roughness"].default_value = 0.06
                    slot.material = wet


if a.shot == "penthouse":
    for nm in ("hh_ground", "hh_fog"):
        o = bpy.data.objects.get(nm)
        if o:
            bpy.data.objects.remove(o, do_unlink=True)
    moon_d.energy = 0.0
    bg.inputs["Color"].default_value = (0.006, 0.007, 0.016, 1)
    build_city()
    # the room at 1 a.m.: warm, low, a few lamps
    area_light("hh_island", (3.1, -8.6, 5.65), 1.6, 40, WARM, rot=(0, 0, 0))
    point_light("hh_floor_lamp", (4.75, -13.35, 4.55), 30, WARM, 0.15)
    point_light("hh_shelf", (8.2, -12.2, 3.8), 6, WARM, 0.05)
    camera((4.85, -10.9, 4.8), (5.0, 20.0, 4.15), 20)
    exposure = 0.55

# ── 9. render ────────────────────────────────────────────────────────────────
sc.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
used = []
for backend in ("OPTIX", "CUDA"):
    try:
        prefs.compute_device_type = backend
    except TypeError:
        continue
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == backend
    used = [d.name for d in prefs.devices if d.type == backend]
    if used:
        break
sc.cycles.device = "GPU" if used else "CPU"
REPORT["device"] = used or ["CPU"]
sc.cycles.samples = a.samples
sc.cycles.use_adaptive_sampling = True
sc.cycles.use_denoising = True
try:
    sc.cycles.denoiser = "OPTIX"
except TypeError:
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
sc.cycles.max_bounces = 6
sc.cycles.volume_bounces = 1
sc.cycles.volume_step_rate = 2.0
sc.cycles.volume_max_steps = 256
sc.cycles.caustics_reflective = False
sc.cycles.caustics_refractive = False
sc.view_settings.view_transform = "AgX"
for look in ("AgX - Medium High Contrast", "AgX - Base Contrast"):
    try:
        sc.view_settings.look = look
        break
    except TypeError:
        continue
sc.view_settings.exposure = exposure
sc.render.resolution_x = a.w
sc.render.resolution_y = int(round(a.w / a.aspect))
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_depth = "8"
sc.render.filepath = a.out
REPORT["build_s"] = round(time.time() - T0, 1)
if a.save:
    bpy.ops.wm.save_as_mainfile(filepath=a.save, copy=True)
t1 = time.time()
bpy.ops.render.render(write_still=True)
REPORT["render_s"] = round(time.time() - t1, 1)
REPORT["res"] = [sc.render.resolution_x, sc.render.resolution_y]
REPORT["samples"] = a.samples
print("REPORT " + json.dumps(REPORT))
