"""check_fbx.py: re-import the three house FBX files into a fresh headless Blender and check them against
house-objects.json / build-report.json.

    blender.exe -b --factory-startup --python check_fbx.py -- --out <SourceArt/House>
    -> <out>/fbx-check.json  (exit code 1 when a check fails)

Checks per FBX: render mesh names == house-objects.json's for that file; every UCX_<name>_NN has its render mesh; no
image textures or image nodes; nothing but meshes; every UCX is convex (its hull has as many verts as it does); the
probe nodes (build-report.json) land on their wall mesh in metres after import; joinery / shard meshes keep their
recorded local bounds (scale + axes). Also reads each file's FBX GlobalSettings (axes, unit scale) and the raw FBX
coordinates of one probe vertex, to document the axis mapping UE will see.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector


def parse():
    p = argparse.ArgumentParser(prog="check_fbx.py")
    p.add_argument("--out", required=True)
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    return p.parse_args(argv)


def fbx_header(path):
    """GlobalSettings (axes / units) and the Models' Lcl transforms + one mesh's first vertices, straight from the file."""
    try:
        from io_scene_fbx import parse_fbx
    except Exception as e:  # pragma: no cover
        return {"error": f"parse_fbx unavailable: {e}"}
    root, version = parse_fbx.parse(str(path))

    def find(elem, name):
        for c in elem.elems:
            if c.id == name:
                return c
        return None

    out = {"version": version}
    gs = find(root, b"GlobalSettings")
    if gs is not None:
        p70 = find(gs, b"Properties70")
        for p in p70.elems:
            key = p.props[0].decode()
            if key in ("UpAxis", "UpAxisSign", "FrontAxis", "FrontAxisSign", "CoordAxis", "CoordAxisSign", "UnitScaleFactor", "OriginalUnitScaleFactor"):
                out[key] = p.props[4]
    return out, root


def raw_probe(root, mesh_name):
    """The raw FBX Model Lcl transform and the vertex nearest the origin-free probe, for one model by name."""
    objects = next((c for c in root.elems if c.id == b"Objects"), None)
    model = geom = None
    for c in objects.elems:
        if c.id == b"Model" and c.props[1].split(b"\x00")[0].decode() == mesh_name:
            model = c
    if model is None:
        return None
    lcl = {}
    p70 = next((c for c in model.elems if c.id == b"Properties70"), None)
    for p in (p70.elems if p70 else []):
        k = p.props[0].decode()
        if k.startswith("Lcl") or k in ("PreRotation", "GeometricTranslation"):
            lcl[k] = [round(float(x), 6) for x in p.props[4:7]]
    conns = next((c for c in root.elems if c.id == b"Connections"), None)
    gid = None
    for c in conns.elems:
        if c.props[2] == model.props[0]:
            for o in objects.elems:
                if o.id == b"Geometry" and o.props[0] == c.props[1]:
                    gid = o
    verts = None
    if gid is not None:
        vv = next((c for c in gid.elems if c.id == b"Vertices"), None)
        if vv is not None:
            arr = list(vv.props[0])
            verts = [[float(arr[i + k]) for k in range(3)] for i in range(0, len(arr), 3)]
    return {"lcl": lcl, "verts": verts}


def main():
    args = parse()
    out = Path(args.out).resolve()
    objs = json.loads((out / "house-objects.json").read_text(encoding="utf-8"))["objects"]
    rep = json.loads((out / "build-report.json").read_text(encoding="utf-8"))
    by_name = {o["name"]: o for o in objs}
    result = {"files": {}, "ok": True}
    for fx in ("house_static.fbx", "house_joinery.fbx", "house_shards.fbx"):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.fbx(filepath=str(out / fx))
        bpy.context.view_layer.update()
        obs = list(bpy.data.objects)
        meshes = [o for o in obs if o.type == "MESH"]
        render = {o.name for o in meshes if not o.name.startswith("UCX_")}
        ucx = [o for o in meshes if o.name.startswith("UCX_")]
        expected = {o["name"] for o in objs if o["fbx"] == fx}
        orphan = [u.name for u in ucx if re.sub(r"_\d+$", "", u.name[4:]) not in render]
        tex_nodes = sum(1 for m in bpy.data.materials if m.node_tree for n in m.node_tree.nodes if n.type == "TEX_IMAGE")
        non_mesh = [o.name for o in obs if o.type != "MESH"]
        # convexity: a UCX's convex hull must keep every vertex
        nonconvex = []
        for u in ucx:
            bm = bmesh.new()
            bm.from_mesh(u.data)
            n = len(bm.verts)
            res = bmesh.ops.convex_hull(bm, input=bm.verts[:])
            inner = {v for v in res["geom_interior"] if isinstance(v, bmesh.types.BMVert)}
            if inner:
                nonconvex.append(u.name)
            bm.free()
            del n
        f = {"renderMeshes": len(render), "expected": len(expected), "missing": sorted(expected - render)[:20], "extra": sorted(render - expected)[:20],
             "ucx": len(ucx), "ucxWithoutRenderMesh": orphan[:20], "imageTextureNodes": tex_nodes, "images": len(bpy.data.images), "nonMeshObjects": non_mesh[:20],
             "ucxNotConvex": nonconvex[:20]}
        # where the importer put things (it converts FBX back to Blender axes and units)
        mw_set = {tuple(round(x, 4) for row in o.matrix_world for x in row) for o in meshes}
        f["distinctImportedTransforms"] = len(mw_set)
        f["importedTransformSample"] = [list(r) for r in next(iter(meshes)).matrix_world] if meshes else None
        if fx == "house_static.fbx":
            probes = []
            for p in rep["probes"]:
                ob = bpy.data.objects.get(p["mesh"])
                tgt = Vector(p["expectedBlender"])
                best = min(((ob.matrix_world @ v.co) - tgt).length for v in ob.data.vertices) if ob else None
                probes.append({"node": p["node"], "mesh": p["mesh"], "expectedBlenderM": p["expectedBlender"], "expectedUE": p["expectedUE"],
                               "nearestVertexAfterReimportM": None if best is None else round(best, 4), "ok": best is not None and best <= 0.15})
            f["probes"] = probes
            f["probesOk"] = all(x["ok"] for x in probes)
            # overall extent of the house in metres (scale sanity: the lot is ~11 x 48 m)
            pts = [o.matrix_world @ Vector(c) for o in meshes if not o.name.startswith("UCX_") for c in o.bound_box]
            f["extentM"] = [round(max(p[i] for p in pts) - min(p[i] for p in pts), 3) for i in range(3)]
        else:
            # local bounds of every mesh vs house-objects.json (UE local cm = Blender local m * (100, -100, 100))
            worst = 0.0
            bad = []
            for o in meshes:
                if o.name.startswith("UCX_") or o.name not in by_name:
                    continue
                vs = [o.matrix_world @ v.co for v in o.data.vertices]
                ue = [(100 * v.x, -100 * v.y, 100 * v.z) for v in vs]
                mn = [min(p[i] for p in ue) for i in range(3)]
                mx = [max(p[i] for p in ue) for i in range(3)]
                rec = by_name[o.name]["boundsLocalCm"]
                d = max(max(abs(a - b) for a, b in zip(mn, rec["min"])), max(abs(a - b) for a, b in zip(mx, rec["max"])))
                worst = max(worst, d)
                if d > 0.2:
                    bad.append(o.name)
            f["localBoundsWorstDiffCm"] = round(worst, 3)
            f["localBoundsMismatch"] = bad[:20]
        hdr, root = fbx_header(out / fx)
        f["fbxGlobalSettings"] = hdr
        if fx == "house_static.fbx":
            p0 = rep["probes"][0]
            raw = raw_probe(root, p0["mesh"])
            if raw and raw["verts"]:
                import math as _m
                eb = p0["expectedBlender"]
                sc = raw["lcl"].get("Lcl Scaling", [1, 1, 1])
                rx, ry, rz = [_m.radians(a) for a in raw["lcl"].get("Lcl Rotation", [0, 0, 0])]
                tr = raw["lcl"].get("Lcl Translation", [0, 0, 0])
                R = Matrix.Rotation(rz, 3, "Z") @ Matrix.Rotation(ry, 3, "Y") @ Matrix.Rotation(rx, 3, "X")   # FBX eEulerXYZ
                world = [R @ Vector((v[0] * sc[0], v[1] * sc[1], v[2] * sc[2])) + Vector(tr) for v in raw["verts"]]
                want = Vector((100 * eb[0], 100 * eb[2], -100 * eb[1]))     # FBX world, Y up, cm = 100 (x, height, plan z)
                best = min(world, key=lambda w: (w - want).length)
                ue = [best.x, best.z, best.y]                                 # Y-up RH -> UE Z-up LH: (X, Z, Y)
                f["rawProbe"] = {"mesh": p0["mesh"], "node": p0["node"], "modelLcl": raw["lcl"], "unitScaleFactor": float(hdr.get("UnitScaleFactor", 1.0)),
                                 "mapping": "geometry is stored in Blender metres; each model carries Lcl Rotation -90 X and Lcl Scaling 100, so FBX world (Y up, RH, cm) = 100 (x, height, plan z); UE (Z up, LH) = (X, Z, Y) of that = 100 (x, plan z, height)",
                                 "expectedFbxWorldCm": [round(x, 2) for x in want], "nearestFbxWorldCm": [round(x, 2) for x in best],
                                 "ueCm": [round(x, 2) for x in ue], "expectedUE": p0["expectedUE"], "matches": (best - want).length < 0.5}
        ok = (not f["missing"] and not f["extra"] and not orphan and tex_nodes == 0 and not bpy.data.images and not non_mesh and not nonconvex
              and f.get("probesOk", True) and not f.get("localBoundsMismatch"))
        f["ok"] = ok
        result["ok"] = result["ok"] and ok
        result["files"][fx] = f
        print(fx, json.dumps({k: v for k, v in f.items() if k not in ("probes", "fbxGlobalSettings", "rawProbe", "importedTransformSample")}), flush=True)
    (out / "fbx-check.json").write_text(json.dumps(result, indent=1), encoding="utf-8")
    print("CHECK", "OK" if result["ok"] else "FAILED", flush=True)
    sys.exit(0 if result["ok"] else 1)


if __name__ == "__main__":
    main()
