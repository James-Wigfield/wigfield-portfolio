"""viz_check.py: a visual check of the export (headless Workbench renders, outside the project).

    blender.exe -b --factory-startup --python viz_check.py -- <SourceArt/House> <render dir> <open deg> <views> [shards]

Imports the FBX files, places every joinery mesh from house-objects.json (UE -> Blender: x/100, -y/100, z/100,
rot z = -yaw), opens hinges / tracks / awnings / bi-folds by their motion blocks (so the motion conventions are
exercised), and renders views: g-n g-s f-n f-s ext-sw ext-ne, zoom:x:z:h:size:level, persp:x:z:h:rx:rz:lens:level."""
import sys, json, math
from pathlib import Path
import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
SRC, TMP, OPEN = Path(argv[0]), Path(argv[1]), float(argv[2]) if len(argv) > 2 else 0.0
TMP.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
objs = json.loads((SRC / "house-objects.json").read_text())["objects"]
by = {o["name"]: o for o in objs}
SHARDS = "shards" in (argv[4] if len(argv) > 4 else "")
for f in ("house_static.fbx", "house_joinery.fbx") + (("house_shards.fbx",) if SHARDS else ()):
    bpy.ops.import_scene.fbx(filepath=str(SRC / f))
for ob in list(bpy.data.objects):
    if ob.name.startswith("UCX_"):
        ob.hide_render = True
        ob.name = "x" + ob.name
for ob in bpy.data.objects:
    e = by.get(ob.name)
    if not e or e["fbx"] == "house_static.fbx":
        continue
    # the imported object should be at identity: bake whatever the importer did into the mesh first
    ob.data.transform(ob.matrix_world)
    ob.matrix_world = __import__("mathutils").Matrix.Identity(4)
    loc = e["ue"]["location"]
    yaw = e["ue"]["yaw"]
    m = e.get("motion") or {}
    dx = dy = 0.0
    if OPEN and m.get("type") == "hinge" and m.get("axisZ"):
        yaw += m["openSign"] * min(OPEN, m["maxAngle"])
    if OPEN and m.get("type") == "track":
        s = m["travelCm"]
        dx, dy = m["dir"][0] * s, m["dir"][1] * s
    ob.location = Vector(((loc[0] + dx) / 100, -(loc[1] + dy) / 100, loc[2] / 100))
    ob.rotation_euler = (0, 0, -math.radians(yaw))
    if OPEN and m.get("type") == "hinge" and m.get("axis") == "localX":
        ob.rotation_euler = (math.radians(m["openSign"] * 30), 0, -math.radians(yaw))   # UE roll R == Blender local X +R
    if OPEN and m.get("type") == "bifold-follower":
        L = by[m["leader"]]
        lm = L["motion"]
        th = min(OPEN, lm["maxAngle"])
        ly = L["ue"]["yaw"] + lm["openSign"] * th
        px = L["ue"]["location"][0] + m["leaderLengthCm"] * math.cos(math.radians(ly))
        py = L["ue"]["location"][1] + m["leaderLengthCm"] * math.sin(math.radians(ly))
        fy = e["ue"]["yaw"] - lm["openSign"] * th
        ob.location = Vector((px / 100, -py / 100, loc[2] / 100))
        ob.rotation_euler = (0, 0, -math.radians(fy))
    if SHARDS and (ob.name.startswith("glass__") and "__p" in ob.name):
        ob.hide_render = True

for m in bpy.data.materials:
    if m.name.startswith("glass"):
        m.diffuse_color = (0.5, 0.8, 0.9, 1.0)
sc = bpy.context.scene
sc.render.engine = "BLENDER_WORKBENCH"
sc.display.shading.light = "STUDIO"
sc.display.shading.color_type = "RANDOM"
sc.display.shading.show_cavity = True
sc.display.shading.show_object_outline = True
sc.render.film_transparent = False


def cam(name, loc, rot, ortho=None, lens=35):
    cd = bpy.data.cameras.new(name)
    if ortho:
        cd.type = "ORTHO"
        cd.ortho_scale = ortho
    else:
        cd.lens = lens
    cd.clip_end = 500
    co = bpy.data.objects.new(name, cd)
    sc.collection.objects.link(co)
    co.location = loc
    co.rotation_euler = rot
    return co


def hide_where(pred):
    for ob in bpy.data.objects:
        if ob.type == "MESH" and not ob.name.startswith("xUCX_"):
            ob.hide_render = bool(pred(ob)) or (SHARDS and ob.name.startswith("glass__") and "__p" in ob.name)


def level_of(ob):
    e = by.get(ob.name)
    return e.get("level") if e else None


def render(c, path, rx, ry):
    sc.camera = c
    sc.render.resolution_x, sc.render.resolution_y = rx, ry
    sc.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


views = argv[3].split(",") if len(argv) > 3 else ["g-n", "g-s", "f-n", "f-s", "ext-sw", "ext-ne"]
for v in views:
    if v.startswith("g-") or v.startswith("f-"):
        lid = "ground" if v[0] == "g" else "first"
        def pred(ob, lid=lid):
            e = by.get(ob.name)
            if not e:
                return True
            if e["kind"] in ("roof", "ceiling", "site"):
                return True
            if lid == "ground":
                return e.get("level") not in ("ground",)
            return e.get("level") not in ("first",) or e["kind"] in ("roof", "ceiling")
        hide_where(pred)
        zc = 0.0 if v.endswith("n") else -18.0
        c = cam("c_" + v, (5.0, zc - 9.0, 40), (0, 0, 0), ortho=19.0)
        render(c, TMP / f"{v}.png", 620, 1140)
    elif v == "ext-sw":
        hide_where(lambda ob: False)
        c = cam("c_sw", (-14, -52, 14), (math.radians(68), 0, math.radians(-25)), lens=28)
        render(c, TMP / f"{v}.png", 1200, 900)
    elif v == "ext-ne":
        hide_where(lambda ob: False)
        c = cam("c_ne", (24, 14, 16), (math.radians(65), 0, math.radians(135)), lens=24)
        render(c, TMP / f"{v}.png", 1200, 900)
    elif v.startswith("zoom:"):
        _, x, z, h, sz, lvl = v.split(":")
        def pred2(ob, lvl=lvl):
            e = by.get(ob.name)
            if not e or e["kind"] in ("roof", "ceiling", "site"):
                return True
            return lvl != "all" and e.get("level") != lvl
        hide_where(pred2)
        c = cam("c_" + v, (float(x), -float(z), float(h)), (0, 0, 0), ortho=float(sz))
        render(c, TMP / f"zoom_{x}_{z}.png", 900, 900)
    elif v.startswith("persp:"):
        _, x, z, h, rx_, rz_, lens, lvl = v.split(":")
        def pred3(ob, lvl=lvl):
            e = by.get(ob.name)
            if not e or e["kind"] in ("roof",):
                return True
            if lvl == "all":
                return False
            return e.get("level") != lvl or e["kind"] == "ceiling"
        hide_where(pred3)
        c = cam("c_" + v, (float(x), -float(z), float(h)), (math.radians(float(rx_)), 0, math.radians(float(rz_))), lens=float(lens))
        render(c, TMP / f"persp_{x}_{z}_{rz_}.png", 1100, 800)
print("viz done")
