r"""build_street.py: the night street around the QuietHours house (headless Blender 5.2, procedural geometry only).

    "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" -b --factory-startup --python "C:\Users\james\Documents\personal-projects\wigfield-portfolio\tools\house-horror\street\build_street.py" -- --out "C:\Users\james\Documents\Unreal Projects\QuietHours\SourceArt\Street"

Options after "--":
  --out <dir>          output folder (required)
  --house-fbx <file>   our house, imported for the preview renders only (default <out>\..\House\house_static.fbx)
  --no-preview         skip the preview renders
  --views <list>       preview views (default kerb_view,overview,road_west; also topdown, backyard, far_side, e1_side,
                       road_end, props, props_low, scrub_close for checking)

Writes into --out:
  street_static.fbx    world space, identity transforms: ground tiles, lot lawns, road + kerbs, road end, footpaths,
                       crossovers, lot drives / paths / beds, fences and low walls, the 6 houses, 2 probes, UCX_ hulls
  street_props.fbx     prop variants at the origin (pivot = base centre, front = +X), with UCX_ hulls
  street_layout.json   probes, prop placements (UE cm / deg), houses, counts, triangles
  street-report.json   triangles per object / variant, bounds checks, path check, run time
  preview\*.webp       Workbench check renders (1280 px)

Frames: everything is laid out in UE cm (X east, Y "south", Z up). Blender world (m) = (X/100, -Y/100, Z/100), the same
frame as house_game/build_game.py, and the FBX export call is the same as there. Deterministic (fixed seeds).
"""

from __future__ import annotations

import argparse
import json
import math
import random
import sys
import time
from pathlib import Path

import numpy as np

import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

T0 = time.perf_counter()


def log(*a):
    print(f"[street {time.perf_counter() - T0:6.1f}s]", *a, flush=True)


def parse():
    p = argparse.ArgumentParser(prog="build_street.py")
    p.add_argument("--out", required=True)
    p.add_argument("--house-fbx", default=None)
    p.add_argument("--no-preview", action="store_true")
    p.add_argument("--views", default="kerb_view,overview,road_west", help="comma list of preview views (also: props, topdown, backyard)")
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    return p.parse_args(argv)


ARGS = parse()
OUT = Path(ARGS.out).resolve()
OUT.mkdir(parents=True, exist_ok=True)
SEED = 4750

# ── the brief (UE cm) ─────────────────────────────────────────────────────────────────────────────────────────
OUR_LOT = (-132.0, -688.0, 1001.0, 4136.0)                       # x0, y0, x1, y1: nothing inside
POLES = [(float(x), 4380.0) for x in (-4500, -3000, -1500, -60, 1500, 3000)]
PATH = [(-4950.0, 4750.0), (-400.0, 4750.0), (250.0, 4650.0), (250.0, 4180.0)]
DOMAIN = (-6500.0, -4500.0, 7500.0, 9500.0)
ROAD_X0, ROAD_X1 = -5800.0, 7000.0
HB_X0, HB_X1 = -5300.0, 7000.0          # the kerbed ("hard") band
HB_Y0, HB_Y1 = 4415.0, 5085.0           # back of near kerb .. back of far kerb
ASPH_Y0, ASPH_Y1 = 4490.0, 5010.0       # gutter lips
ROAD_RECT = (ROAD_X0, 4430.0, ROAD_X1, 5070.0)
CORE = (-5550.0, ASPH_Y0, HB_X0, ASPH_Y1)  # road-end asphalt that always exists (no ground under it)
Z_ROAD, Z_GROUND = -22.0, -13.0
NEAR_FRONT, FAR_FRONT = 4136.0, 5400.0
CORRIDOR = (HB_X0, NEAR_FRONT, HB_X1, FAR_FRONT)
FOOT_N, FOOT_F = (4150.0, 4290.0), (5210.0, 5350.0)
FOOT_X_N, FOOT_X_F = (HB_X0, HB_X1), (HB_X0, HB_X1)
VERGE_X = (HB_X0, HB_X1)                # mown nature strip along the whole kerbed street
OUR_CROSS = (360.0, 1001.0)
PROBES = {"probe_street_A": (-4000.0, 4750.0, 50.0), "probe_street_B": (2000.0, 7000.0, 50.0)}
TILE = 3200.0

# rolled kerb + gutter, near side: (dy from the kerb top line toward the road, z)
KP = [(-15, -13.0), (-8, -11.0), (0, -10.0), (7, -10.6), (14, -12.6), (21, -16.0), (28, -20.0), (35, -23.0), (40, -24.0),
      (52, -24.2), (60, -22.0)]
ROLL_N = 7  # KP[0..6] is the roll (convex), KP[6..] the gutter


def _profile_pts():
    near = [(4430.0 + dy, z) for dy, z in KP]
    far = [(5070.0 - dy, z) for dy, z in KP][::-1]
    return near + far


PROF = _profile_pts()
PROF_Y = np.array([p[0] for p in PROF])
PROF_Z = np.array([p[1] for p in PROF])


def profile(y):
    return np.interp(np.asarray(y, float), PROF_Y, PROF_Z, left=Z_GROUND, right=Z_GROUND)


# ── materials ─────────────────────────────────────────────────────────────────────────────────────────────────
BASE = {
    "qh_asphalt": ("2b2b2d", 0.92, 0.0), "qh_concrete": ("8e8b85", 0.85, 0.0), "qh_grass": ("4c5a32", 0.95, 0.0),
    "qh_soil_mulch": ("3d3127", 0.95, 0.0), "qh_brick": ("6b4a3a", 0.9, 0.0), "qh_render": ("9a958c", 0.9, 0.0),
    "qh_roof_metal": ("3c3f42", 0.5, 0.6), "qh_timber_fence": ("3a2e25", 0.8, 0.0), "qh_bark_pale": ("c9c2b3", 0.7, 0.0),
    "qh_leaf": ("55634a", 0.7, 0.0), "qh_plastic": ("303030", 0.6, 0.0), "qh_metal_painted": ("2e2f31", 0.5, 0.3),
    "qh_glass_dark": ("0f1214", 0.05, 0.0), "qh_car_paint": ("2a3138", 0.3, 0.4), "qh_rubber": ("151515", 0.9, 0.0),
    "qh_curtain": ("3a3631", 0.95, 0.0),
}


# near-identical tints folded into a few canonical ones (fewer material instances for the importer)
ALIAS = {}
for _a, _b in (("1d1e1f 222324 1e1f20 151617 242526 1b1c1d 19191a", "1c1d1e"),
               ("2a2b2c 252627 303234 2d2e2f 2c2e2f 262829", "2b2c2d"), ("2f2a26 262422", "2a2622"), ("3e3f40", "3c3d3e")):
    for _h in _a.split():
        ALIAS[f"qh_metal_painted__{_h}"] = f"qh_metal_painted__{_b}"
for _a, _b in (("7f7b74 8a857c 8e8a82", "7d7a73"), ("8d897f 8f8b84", "8a867e")):
    for _h in _a.split():
        ALIAS[f"qh_concrete__{_h}"] = f"qh_concrete__{_b}"


def srgb2lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgb(h):
    return tuple(srgb2lin(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4))


def get_mat(name):
    m = bpy.data.materials.get(name)
    if m is not None:
        return m
    base, _, hx = name.partition("__")
    if base not in BASE:
        raise ValueError(f"unknown material {name}")
    col, rough, metal = BASE[base]
    rgb = hex_rgb(hx or col)
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    nt = m.node_tree
    if nt is not None:
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if bsdf is not None:
            bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
            bsdf.inputs["Roughness"].default_value = rough
            bsdf.inputs["Metallic"].default_value = metal
    m.diffuse_color = (*rgb, 1.0)
    m.roughness = rough
    m.metallic = metal
    return m


# ── mesh builder ──────────────────────────────────────────────────────────────────────────────────────────────
def newell(pts):
    nx = ny = nz = 0.0
    k = len(pts)
    for i in range(k):
        x0, y0, z0 = pts[i]
        x1, y1, z1 = pts[(i + 1) % k]
        nx += (y0 - y1) * (z0 + z1)
        ny += (z0 - z1) * (x0 + x1)
        nz += (x0 - x1) * (y0 + y1)
    return nx, ny, nz


class MB:
    """Faces with outward-hint orientation. ue=True: coordinates in UE cm (converted to Blender m at build);
    ue=False: Blender metres (props)."""

    def __init__(self, name, ue=True, merge=True):
        self.name, self.ue, self.merge = name, ue, merge
        self.V, self.F, self.FM, self.FS = [], [], [], []
        self.mats, self.mi = [], {}

    def m(self, mat):
        mat = ALIAS.get(mat, mat)
        if mat not in self.mi:
            self.mi[mat] = len(self.mats)
            self.mats.append(mat)
        return self.mi[mat]

    def face(self, pts, mat, n=None, smooth=False):
        pts = [(float(p[0]), float(p[1]), float(p[2])) for p in pts]
        if n is not None:
            nn = newell(pts)
            if nn[0] * n[0] + nn[1] * n[1] + nn[2] * n[2] < 0:
                pts = pts[::-1]
        i0 = len(self.V)
        self.V.extend(pts)
        self.F.append(tuple(range(i0, i0 + len(pts))))
        self.FM.append(self.m(mat))
        self.FS.append(smooth)

    def indexed(self, verts, faces, mats, smooth):
        """verts: (n,3); faces: list of index tuples (local); mats: name or list per face."""
        i0 = len(self.V)
        self.V.extend((float(a), float(b), float(c)) for a, b, c in verts)
        single = isinstance(mats, str)
        mid = self.m(mats) if single else None
        for k, f in enumerate(faces):
            self.F.append(tuple(i0 + int(q) for q in f))
            self.FM.append(mid if single else self.m(mats[k]))
            self.FS.append(smooth)

    def box(self, x0, y0, z0, x1, y1, z1, mat, top=None, bottom=None, skip=(), side=None):
        x0, x1 = min(x0, x1), max(x0, x1)
        y0, y1 = min(y0, y1), max(y0, y1)
        z0, z1 = min(z0, z1), max(z0, z1)
        sm = side or mat
        if "-x" not in skip:
            self.face([(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], sm, (-1, 0, 0))
        if "+x" not in skip:
            self.face([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], sm, (1, 0, 0))
        if "-y" not in skip:
            self.face([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], sm, (0, -1, 0))
        if "+y" not in skip:
            self.face([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], sm, (0, 1, 0))
        if "-z" not in skip:
            self.face([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], bottom or mat, (0, 0, -1))
        if "+z" not in skip:
            self.face([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], top or mat, (0, 0, 1))

    def tris(self):
        return sum(len(f) - 2 for f in self.F)

    def np_verts(self):
        return np.array(self.V, dtype=np.float64).reshape(-1, 3)


def box_uv(me, offset=True):
    """Box-projected UVs, 1 UV = 1 m, minus a per-object offset in whole multiples of 16 m (keeps half-float UVs tight)."""
    npoly = len(me.polygons)
    if npoly == 0:
        return
    nl = len(me.loops)
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    if offset:
        c = (co.min(0) + co.max(0)) / 2.0
        co = co - np.round(c / 16.0) * 16.0
    nrm = np.empty(npoly * 3)
    me.polygons.foreach_get("normal", nrm)
    nrm = np.abs(nrm.reshape(-1, 3))
    ls = np.empty(npoly, dtype=np.int64)
    lt = np.empty(npoly, dtype=np.int64)
    me.polygons.foreach_get("loop_start", ls)
    me.polygons.foreach_get("loop_total", lt)
    if np.array_equal(ls, np.concatenate([[0], np.cumsum(lt)[:-1]])):
        pol = np.repeat(np.arange(npoly), lt)
    else:
        pol = np.empty(nl, dtype=np.int64)
        for i in range(npoly):
            pol[ls[i]:ls[i] + lt[i]] = i
    vi = np.empty(nl, dtype=np.int64)
    me.loops.foreach_get("vertex_index", vi)
    p = co[vi]
    n = nrm[pol]
    top = (n[:, 2] >= n[:, 0]) & (n[:, 2] >= n[:, 1])
    xax = (~top) & (n[:, 0] >= n[:, 1])
    u = np.where(top, p[:, 0], np.where(xax, p[:, 1], p[:, 0]))
    v = np.where(top, p[:, 1], p[:, 2])
    uv = me.uv_layers.new(name="UVMap")
    uv.data.foreach_set("uv", np.stack([u, v], 1).ravel().astype(np.float32))


COLL = {}


def coll(name):
    if name not in COLL:
        c = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
        COLL[name] = c
    return COLL[name]


def build(mb, cname, uv_offset=True):
    V = mb.np_verts()
    if mb.ue:
        V = V / 100.0
        V[:, 1] *= -1.0
        F = [f[::-1] for f in mb.F]
    else:
        F = list(mb.F)
    me = bpy.data.meshes.new(mb.name)
    me.from_pydata(V.tolist(), [], F)
    for mt in mb.mats:
        me.materials.append(get_mat(mt))
    me.polygons.foreach_set("material_index", np.array(mb.FM, dtype=np.int32))
    me.polygons.foreach_set("use_smooth", np.array(mb.FS, dtype=bool))
    if mb.merge:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4)
        bm.to_mesh(me)
        bm.free()
    me.validate(clean_customdata=False)
    me.update()
    box_uv(me, offset=uv_offset)
    ob = bpy.data.objects.new(mb.name, me)
    coll(cname).objects.link(ob)
    return ob


HULLS = {}   # render mesh name -> list of point lists (UE cm for static, Blender m for props)


def hull_add(name, pts):
    HULLS.setdefault(name, []).append([tuple(map(float, p)) for p in pts])


def hull_box(name, x0, y0, z0, x1, y1, z1):
    hull_add(name, [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)])


def make_hull(name, pts, cname, ue=True):
    bm = bmesh.new()
    for p in pts:
        q = (p[0] / 100.0, -p[1] / 100.0, p[2] / 100.0) if ue else p
        bm.verts.new(q)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    res = bmesh.ops.convex_hull(bm, input=bm.verts[:], use_existing_faces=False)
    junk = list({v for v in res["geom_interior"] + res["geom_unused"] if isinstance(v, bmesh.types.BMVert)})
    if junk:
        bmesh.ops.delete(bm, geom=junk, context="VERTS")
    if len(bm.faces) < 4:
        bm.free()
        return None
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    coll(cname).objects.link(ob)
    return ob


# ── small maths ───────────────────────────────────────────────────────────────────────────────────────────────
def smoothstep(e0, e1, x):
    t = np.clip((np.asarray(x, float) - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def d_rect(x, y, r):
    dx = np.maximum(np.maximum(r[0] - x, 0.0), x - r[2])
    dy = np.maximum(np.maximum(r[1] - y, 0.0), y - r[3])
    return np.hypot(dx, dy)


def in_rect(x, y, r, tol=0.0):
    return (x > r[0] + tol) & (x < r[2] - tol) & (y > r[1] + tol) & (y < r[3] - tol)


def seg_dist(px, py, a, b):
    ax, ay = a
    bx, by = b
    vx, vy = bx - ax, by - ay
    L2 = vx * vx + vy * vy
    t = np.clip(((px - ax) * vx + (py - ay) * vy) / L2, 0, 1)
    return np.hypot(px - (ax + t * vx), py - (ay + t * vy))


def path_dist(px, py):
    return np.min([seg_dist(px, py, PATH[i], PATH[i + 1]) for i in range(len(PATH) - 1)], axis=0)


def pole_dist(px, py):
    return np.min([np.hypot(px - x, py - y) for x, y in POLES], axis=0)


# ── lots ──────────────────────────────────────────────────────────────────────────────────────────────────────
# rect = the surface rect (the brief's lot, closed up to our lot line where they share it); brief = the brief's lot
LOTS = {
    "W1": dict(rect=(-1480.0, -700.0, -132.0, 4136.0), brief=[-1480, -700, -140, 4136], side="near", design="A", mirror=False,
               hu_off=1.0, setback=5.5, lawn="qh_grass__56633a", fence="timber", front_wall="render"),
    "E1": dict(rect=(1001.0, -700.0, 2350.0, 4136.0), brief=[1010, -700, 2350, 4136], side="near", design="B", mirror=False,
               hu_off=0.75, setback=5.6, lawn="qh_grass__5f6a3e", fence="timber", front_wall=None),
    "R1": dict(rect=(-132.0, -4200.0, 1001.0, -688.0), brief=[-132, -4200, 1001, -700], side="back", design="C", mirror=False,
               hu_off=0.65, setback=5.5, lawn="qh_grass__5a6439", fence="metal", front_wall=None),
    "A1": dict(rect=(-1500.0, 5400.0, -100.0, 8400.0), brief=[-1500, 5400, -100, 8400], side="far", design="C", mirror=True,
               hu_off=2.5, setback=5.5, lawn="qh_grass__646a42", fence="metal", front_wall=None),
    "A2": dict(rect=(-100.0, 5400.0, 1300.0, 8400.0), brief=[-100, 5400, 1300, 8400], side="far", design="A", mirror=True,
               hu_off=1.5, setback=5.5, lawn="qh_grass__525e37", fence="timber", front_wall="brick"),
    "A3": dict(rect=(1300.0, 5400.0, 2700.0, 8400.0), brief=[1300, 5400, 2700, 8400], side="far", design="B", mirror=True,
               hu_off=1.0, setback=5.5, lawn="qh_grass__6b6b45", fence="metal", front_wall=None),
}
HOUSE_MATS = {
    "W1": dict(wall="qh_render__8c877e", wall2="qh_render__3b3936", roof="qh_roof_metal__35383b", fascia="qh_metal_painted__2a2b2c",
               soffit="qh_render__9d988e", frame="qh_metal_painted__1d1e1f", door="qh_timber_fence__4a3727",
               garage="qh_metal_painted__3c3d3e", curtain="qh_curtain__3d3934", sill="qh_concrete__7f7b74"),
    "E1": dict(wall="qh_brick__6b4a3a", wall2="qh_render__57534d", roof="qh_roof_metal__3c3f42", fascia="qh_metal_painted__252627",
               soffit="qh_render__8f8a80", frame="qh_metal_painted__222324", door="qh_metal_painted__2f2a26",
               garage="qh_metal_painted__4a4846", curtain="qh_curtain__2e2b28", sill="qh_render__57534d"),
    "R1": dict(wall="qh_brick__7d6b5c", wall2="qh_render__aaa498", roof="qh_roof_metal__55585b", fascia="qh_metal_painted__303234",
               soffit="qh_render__b3ada2", frame="qh_metal_painted__1e1f20", door="qh_timber_fence__5a4331",
               garage="qh_metal_painted__6a6865", curtain="qh_curtain__4a4540", sill="qh_concrete__8a857c"),
    "A1": dict(wall="qh_brick__4c3b33", wall2="qh_render__2f2e2d", roof="qh_roof_metal__2c2e30", fascia="qh_metal_painted__1c1d1e",
               soffit="qh_render__6d6860", frame="qh_metal_painted__151617", door="qh_timber_fence__3a2a1e",
               garage="qh_metal_painted__2e2f30", curtain="qh_curtain__26282b", sill="qh_render__2f2e2d"),
    "A2": dict(wall="qh_render__a29c90", wall2="qh_timber_fence__5b4636", roof="qh_roof_metal__46494c", fascia="qh_metal_painted__2b2c2d",
               soffit="qh_render__a8a296", frame="qh_metal_painted__242526", door="qh_metal_painted__262422",
               garage="qh_timber_fence__4d3b2c", curtain="qh_curtain__3a3631", sill="qh_concrete__8e8a82"),
    "A3": dict(wall="qh_render__4a4744", wall2="qh_render__6e6a62", roof="qh_roof_metal__6c6f72", fascia="qh_metal_painted__2d2e2f",
               soffit="qh_render__7d786f", frame="qh_metal_painted__1b1c1d", door="qh_timber_fence__44352a",
               garage="qh_metal_painted__3e3f40", curtain="qh_curtain__332f2b", sill="qh_render__6e6a62"),
}


def lot_frame(L):
    x0, y0, x1, y1 = L["rect"]
    if L["side"] == "near":
        return dict(ax=x0, ay=y1, sx=1.0, sy=-1.0, W=(x1 - x0) / 100.0, D=(y1 - y0) / 100.0)
    return dict(ax=x1, ay=y0, sx=-1.0, sy=1.0, W=(x1 - x0) / 100.0, D=(y1 - y0) / 100.0)


def lot_xy(fr, u, v):
    return fr["ax"] + fr["sx"] * u * 100.0, fr["ay"] + fr["sy"] * v * 100.0


# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
# GROUND: one height field for every soft surface
# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
_nr = random.Random(SEED + 11)
NOISE = []
for _k in range(7):
    wl = _nr.uniform(900.0, 3200.0)
    th = _nr.uniform(0, math.pi)
    NOISE.append((_nr.uniform(0.6, 1.0), 2 * math.pi / wl * math.cos(th), 2 * math.pi / wl * math.sin(th), _nr.uniform(0, 2 * math.pi)))
_ns = sum(a for a, *_ in NOISE)
NOISE = [(a / _ns * 6.0, kx, ky, ph) for a, kx, ky, ph in NOISE]   # |noise| <= 6 cm
NOISE2 = [(_nr.uniform(0.5, 1.0), 2 * math.pi / w * math.cos(t), 2 * math.pi / w * math.sin(t), _nr.uniform(0, 6.3))
          for w, t in [(_nr.uniform(1500, 4000), _nr.uniform(0, math.pi)) for _ in range(5)]]

BUILT = [L["rect"] for L in LOTS.values()] + [OUR_LOT, CORRIDOR]


def noise(x, y, tbl=None):
    s = 0.0
    for a, kx, ky, ph in (tbl or NOISE):
        s = s + a * np.sin(kx * x + ky * y + ph)
    return s


def H(x, y):
    """Soft ground height (UE cm)."""
    x = np.asarray(x, float)
    y = np.asarray(y, float)
    dB = np.min([d_rect(x, y, r) for r in BUILT], axis=0)
    h = Z_GROUND + noise(x, y) * smoothstep(0.0, 400.0, dB)
    P = profile(y)
    q = 1.0 - smoothstep(0.0, 300.0, np.maximum(np.maximum(HB_Y0 - y, 0.0), y - HB_Y1))
    tW = smoothstep(0.0, 500.0, HB_X0 - x)
    tE = smoothstep(0.0, 400.0, x - HB_X1)
    h = np.where(x <= HB_X0, h + (P - h) * (1.0 - tW) * q, h)
    h = np.where(x >= HB_X1, h + (P - h) * (1.0 - tE) * q, h)
    return h


def breakpoints():
    fx = {DOMAIN[0], DOMAIN[2], HB_X0, HB_X1, VERGE_X[0], VERGE_X[1], OUR_LOT[0], OUR_LOT[2]}
    fy = {DOMAIN[1], DOMAIN[3], HB_Y0, HB_Y1, NEAR_FRONT, FAR_FRONT, OUR_LOT[1], OUR_LOT[3], FOOT_N[0], FOOT_N[1], FOOT_F[0], FOOT_F[1]}
    for L in LOTS.values():
        x0, y0, x1, y1 = L["rect"]
        fx |= {x0, x1}
        fy |= {y0, y1}
    fx |= {HB_X0 - 50.0 * k for k in range(1, 11)} | {-5900.0, -6000.0, -6150.0}
    fx |= {HB_X1 + 100.0 * k for k in range(1, 5)}
    fy |= set(PROF_Y.tolist())
    fy |= {ASPH_Y0 + 52.0 * k for k in range(1, 10)}

    def merge(feat, lo, hi):
        feat = sorted(feat)
        reg = [lo + 200.0 * k for k in range(int((hi - lo) / 200.0) + 1)]
        out = list(feat)
        fa = np.array(feat)
        for r in reg:
            if np.min(np.abs(fa - r)) > 60.0:
                out.append(r)
        return np.array(sorted(set(round(v, 3) for v in out)))
    return merge(fx, DOMAIN[0], DOMAIN[2]), merge(fy, DOMAIN[1], DOMAIN[3])


GROUNDISH = []    # MBs that are walkable surfaces (for the BVH)
BLOCKING = []     # MBs that block (houses, fences, walls)
STATIC_MBS = []   # every static MB, in build order


def add_static(mb, kind):
    STATIC_MBS.append((mb, kind))
    if kind in ("ground", "lawn", "road", "path", "lotsurf"):
        GROUNDISH.append(mb)
    elif kind in ("house", "fence"):
        BLOCKING.append(mb)


def chunk_hulls(name, cells_xyz, block=800.0, tol=2.0, depth=30.0):
    """cells_xyz: list of (4,3) arrays (cell corners, UE cm). Convex pieces per block, split while the plane fit is off by > tol."""
    if not cells_xyz:
        return
    C = np.array(cells_xyz)                         # (n,4,3)
    cen = C[:, :, :2].mean(1)

    def emit(idx, x0, y0, size):
        pts = C[idx].reshape(-1, 3)
        A = np.c_[np.ones(len(pts)), pts[:, 0], pts[:, 1]]
        coef, *_ = np.linalg.lstsq(A, pts[:, 2], rcond=None)
        res = np.max(np.abs(A @ coef - pts[:, 2]))
        if res > tol and size > 210.0 and len(idx) > 1:
            h = size / 2.0
            for ox in (0.0, h):
                for oy in (0.0, h):
                    sub = idx[(cen[idx, 0] >= x0 + ox) & (cen[idx, 0] < x0 + ox + h) & (cen[idx, 1] >= y0 + oy) & (cen[idx, 1] < y0 + oy + h)]
                    if len(sub):
                        emit(sub, x0 + ox, y0 + oy, h)
            return
        if res > tol and len(idx) > 1:
            for i in idx:
                emit(np.array([i]), x0, y0, 0.0)
            return
        zmin = pts[:, 2].min() - depth
        u = np.unique(np.round(pts, 2), axis=0)
        hull_add(name, list(map(tuple, u)) + [(p[0], p[1], zmin) for p in u])

    bx = np.floor((cen[:, 0] - DOMAIN[0]) / block)
    by = np.floor((cen[:, 1] - DOMAIN[1]) / block)
    for key in sorted(set(zip(bx.tolist(), by.tolist()))):
        idx = np.where((bx == key[0]) & (by == key[1]))[0]
        emit(idx, DOMAIN[0] + key[0] * block, DOMAIN[1] + key[1] * block, block)


def build_soft_ground():
    xs, ys = breakpoints()
    X, Y = np.meshgrid(xs, ys, indexing="ij")
    Z = H(X, Y)
    nx, ny = len(xs), len(ys)
    cx = (X[:-1, :-1] + X[1:, 1:]) / 2.0
    cy = (Y[:-1, :-1] + Y[1:, 1:]) / 2.0
    excl = in_rect(cx, cy, OUR_LOT) | in_rect(cx, cy, (HB_X0, HB_Y0, HB_X1, HB_Y1)) | in_rect(cx, cy, CORE)
    group = np.full(cx.shape, "", dtype=object)
    mat = np.full(cx.shape, "", dtype=object)
    for lid, L in LOTS.items():
        m = in_rect(cx, cy, L["rect"]) & ~excl
        group[m] = "lawn_" + lid
        mat[m] = L["lawn"]
    free = (group == "") & ~excl
    tx = np.floor((cx - DOMAIN[0]) / TILE).astype(int)
    ty = np.floor((cy - DOMAIN[1]) / TILE).astype(int)
    verge = (cx > HB_X0) & (cx < HB_X1) & (((cy > NEAR_FRONT) & (cy < HB_Y0)) | ((cy > HB_Y1) & (cy < FAR_FRONT))) & \
            (cx > VERGE_X[0]) & (cx < VERGE_X[1])
    for i in range(nx - 1):
        for j in range(ny - 1):
            if free[i, j]:
                group[i, j] = f"ground_{tx[i, j]:02d}_{ty[i, j]:02d}"
                mat[i, j] = "qh_grass__55603a" if verge[i, j] else "qh_grass__6b6646"
    groups = sorted(set(group[group != ""].tolist()))
    stats = {}
    for g in groups:
        ii, jj = np.where(group == g)
        mb = MB(g, merge=False)
        vid = {}
        verts = []
        faces, fm = [], []
        cells = []

        def vix(a, b):
            k = (a, b)
            if k not in vid:
                vid[k] = len(verts)
                verts.append((X[a, b], Y[a, b], Z[a, b]))
            return vid[k]
        for a, b in zip(ii.tolist(), jj.tolist()):
            q = [vix(a, b), vix(a + 1, b), vix(a + 1, b + 1), vix(a, b + 1)]
            # two triangles, fixed diagonal (a,b)-(a+1,b+1): same split as the road-end drape
            faces.append((q[0], q[1], q[2]))
            faces.append((q[0], q[2], q[3]))
            fm += [mat[a, b]] * 2
            cells.append([verts[q[0]], verts[q[1]], verts[q[2]], verts[q[3]]])
        mb.indexed(verts, faces, fm, smooth=True)
        # domain-edge skirt
        for a, b in zip(ii.tolist(), jj.tolist()):
            edges = []
            if a == 0:
                edges.append(((a, b), (a, b + 1), (-1, 0, 0)))
            if a == nx - 2:
                edges.append(((a + 1, b), (a + 1, b + 1), (1, 0, 0)))
            if b == 0:
                edges.append(((a, b), (a + 1, b), (0, -1, 0)))
            if b == ny - 2:
                edges.append(((a, b + 1), (a + 1, b + 1), (0, 1, 0)))
            for p0, p1, n in edges:
                A = (X[p0], Y[p0], Z[p0])
                B = (X[p1], Y[p1], Z[p1])
                mb.face([A, B, (B[0], B[1], -150.0), (A[0], A[1], -150.0)], mat[a, b], n)
        if g.startswith("lawn_"):
            r = LOTS[g[5:]]["rect"]
            hull_box(g, r[0], r[1], Z_GROUND - 30.0, r[2], r[3], Z_GROUND)
            add_static(mb, "lawn")
        else:
            chunk_hulls(g, cells)
            add_static(mb, "ground")
        stats[g] = mb.tris()
    log("soft ground", len(groups), "objects", sum(stats.values()), "tris", f"grid {nx}x{ny}")
    return xs, ys, X, Y, Z


# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
# ROAD
# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
def build_road():
    segs = [HB_X0] + [x for x in np.arange(-3700.0, HB_X1, 1600.0).tolist()] + [HB_X1]
    for k in range(len(segs) - 1):
        a, b = segs[k], segs[k + 1]
        name = f"road_{k:02d}"
        mb = MB(name)
        xs = np.linspace(a, b, int(math.ceil((b - a) / 400.0)) + 1)
        for i in range(len(xs) - 1):
            x0, x1 = xs[i], xs[i + 1]
            mb.face([(x0, ASPH_Y0, Z_ROAD), (x1, ASPH_Y0, Z_ROAD), (x1, ASPH_Y1, Z_ROAD), (x0, ASPH_Y1, Z_ROAD)], "qh_asphalt", (0, 0, 1))
            for side in (1, -1):
                pts = [((4430.0 + dy) if side == 1 else (5070.0 - dy), z) for dy, z in KP]
                for j in range(len(pts) - 1):
                    (ya, za), (yb, zb) = pts[j], pts[j + 1]
                    mb.face([(x0, ya, za), (x1, ya, za), (x1, yb, zb), (x0, yb, zb)], "qh_concrete__9a968e", (0, 0, 1))
        # end caps (hide any hairline against the transition ground)
        for xe, n in ((a, -1), (b, 1)):
            if xe in (HB_X0, HB_X1):
                for j in range(len(PROF) - 1):
                    (ya, za), (yb, zb) = PROF[j], PROF[j + 1]
                    if yb - ya < 1e-6:
                        continue
                    mb.face([(xe, ya, za), (xe, yb, zb), (xe, yb, min(za, zb) - 6.0), (xe, ya, min(za, zb) - 6.0)],
                            "qh_concrete__9a968e" if (ya < ASPH_Y0 or yb > ASPH_Y1) else "qh_asphalt", (n, 0, 0))
        add_static(mb, "road")
        hull_box(name, a, ASPH_Y0, Z_ROAD - 30.0, b, ASPH_Y1, Z_ROAD)
        for side in (1, -1):
            ys_ = [((4430.0 + dy) if side == 1 else (5070.0 - dy), z) for dy, z in KP]
            for part in (ys_[:ROLL_N], ys_[ROLL_N - 1:]):
                zmin = min(z for _, z in part) - 25.0
                hull_add(name, [(x, y, z) for x in (a, b) for y, z in part] + [(x, y, zmin) for x in (a, b) for y, _ in part])


def build_road_end(xs, ys, X, Y, Z):
    """Asphalt draped 1.5 cm over the transition ground west of the kerbs (flush with the road at X -5300), ending in a
    broken edge between X -5800 and -5560: random row ends, diagonal end cells, a few holes and loose fragments."""
    rng = random.Random(SEED + 21)
    mb = MB("road_end", merge=False)
    ix = [i for i, x in enumerate(xs) if ROAD_X0 - 1 <= x <= HB_X0 + 1]
    jy = [j for j, y in enumerate(ys) if ASPH_Y0 - 1 <= y <= ASPH_Y1 + 1]

    def zf(i, j):
        s_ = min(1.0, max(0.0, (HB_X0 - xs[i]) / 250.0))
        return float(Z[i, j]) + 1.5 * s_
    ends = [x for x in xs[ix] if x <= -5560.0]
    tris = []            # (i,j) corner triples
    rows = []
    e = rng.randrange(len(ends))
    for jj in range(len(jy) - 1):
        j = jy[jj]
        e = max(0, min(len(ends) - 1, e + rng.choice([-2, -1, -1, 0, 1, 1, 2])))
        xend = ends[e]
        rows.append(xend)
        cols = [i for i in ix[:-1] if xs[i] >= xend - 1]
        for n_, i in enumerate(cols):
            q0, q1, q2, q3 = (i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)
            if n_ == 0:
                kind = rng.choice(["full", "A", "B", "B"])
            elif xs[i] < -5560.0 and rng.random() < 0.08:
                kind = rng.choice(["hole", "A", "B"])
            else:
                kind = "full"
            if kind == "full":
                tris += [(q0, q1, q2), (q0, q2, q3)]
            elif kind == "A":
                tris.append((q0, q1, q2))
            elif kind == "B":
                tris.append((q1, q2, q3))
        # loose fragments west of the row end
        if rng.random() < 0.45:
            i0 = cols[0]
            k = i0 - rng.randint(2, 3)
            if k >= ix[0]:
                q0, q1, q2, q3 = (k, j), (k + 1, j), (k + 1, j + 1), (k, j + 1)
                tris.append(rng.choice([(q0, q1, q2), (q1, q2, q3), (q0, q2, q3)]))
    vid, verts, faces = {}, [], []
    for t in tris:
        f = []
        for (i, j) in t:
            if (i, j) not in vid:
                vid[(i, j)] = len(verts)
                verts.append((float(xs[i]), float(ys[j]), zf(i, j)))
            f.append(vid[(i, j)])
        faces.append(tuple(f))
    mb.indexed(verts, faces, "qh_asphalt", smooth=True)
    # a 3.5 cm lip on every boundary edge (except the east edge, flush with the road)
    ecount = {}
    for f in faces:
        for a, b in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0])):
            k = (min(a, b), max(a, b))
            ecount.setdefault(k, []).append(f)
    lips = 0
    for (a, b), fs in ecount.items():
        if len(fs) != 1:
            continue
        A, B = verts[a], verts[b]
        if abs(A[0] - HB_X0) < 1 and abs(B[0] - HB_X0) < 1:
            continue
        f = fs[0]
        cx = sum(verts[v][0] for v in f) / 3.0
        cy = sum(verts[v][1] for v in f) / 3.0
        n = ((A[0] + B[0]) / 2 - cx, (A[1] + B[1]) / 2 - cy, 0.0)
        mb.face([A, B, (B[0], B[1], B[2] - 3.5), (A[0], A[1], A[2] - 3.5)], "qh_asphalt", n)
        lips += 1
    add_static(mb, "road")
    cells = [[verts[f[0]], verts[f[1]], verts[f[2]], verts[f[2]]] for f in faces]
    chunk_hulls("road_end", cells, block=200.0, tol=1.5)
    return rows


# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
# SLABS: footpaths, crossovers, lot drives / paths / beds
# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
def slab(mb, x0, y0, x1, y1, ztop, zbot, mat, side=None, ztop_fn=None):
    """Axis-aligned slab with a top (optionally sloped: ztop_fn(x, y)) and 4 side skirts down to zbot."""
    x0, x1 = min(x0, x1), max(x0, x1)
    y0, y1 = min(y0, y1), max(y0, y1)
    zt = ztop_fn or (lambda x, y: ztop)
    c = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    mb.face([(x, y, zt(x, y)) for x, y in c], mat, (0, 0, 1))
    sm = side or mat
    for (xa, ya), (xb, yb), n in ((c[0], c[1], (0, -1, 0)), (c[1], c[2], (1, 0, 0)), (c[2], c[3], (0, 1, 0)), (c[3], c[0], (-1, 0, 0))):
        mb.face([(xa, ya, zt(xa, ya)), (xb, yb, zt(xb, yb)), (xb, yb, zbot), (xa, ya, zbot)], sm, n)


def subtract_ranges(lo, hi, cuts):
    out = [(lo, hi)]
    for a, b in sorted(cuts):
        nxt = []
        for p, q in out:
            if b <= p or a >= q:
                nxt.append((p, q))
            else:
                if a > p:
                    nxt.append((p, a))
                if b < q:
                    nxt.append((b, q))
        out = nxt
    return [(p, q) for p, q in out if q - p > 1.0]


def build_footpaths(cross):
    for side, (y0, y1), (xa, xb) in (("near", FOOT_N, FOOT_X_N), ("far", FOOT_F, FOOT_X_F)):
        cuts = [(c["x0"], c["x1"]) for c in cross if c["side"] == side]
        name = f"footpath_{side}"
        mb = MB(name)
        for p, q in subtract_ranges(xa, xb, cuts):
            n = max(1, int(math.ceil((q - p) / 1600.0)))
            xs = np.linspace(p, q, n + 1)
            for i in range(n):
                slab(mb, xs[i], y0, xs[i + 1], y1, -12.0, -14.5, "qh_concrete__8f8b84")
                hull_box(name, xs[i], y0, -42.0, xs[i + 1], y1, -12.0)
        add_static(mb, "path")


def build_crossovers(cross):
    for c in cross:
        name = f"crossover_{c['id']}"
        mb = MB(name)
        if c["side"] == "near":
            y0, y1, za, zb = NEAR_FRONT, 4430.0, c["zlot"], -10.0
        else:
            y0, y1, za, zb = 5070.0, FAR_FRONT, -10.0, c["zlot"]

        def zt(x, y, y0=y0, y1=y1, za=za, zb=zb):
            return za + (zb - za) * (y - y0) / (y1 - y0)
        slab(mb, c["x0"], y0, c["x1"], y1, None, -16.0, "qh_concrete__8a867e", ztop_fn=zt)
        pts = []
        for x in (c["x0"], c["x1"]):
            for y in (y0, y1):
                pts += [(x, y, zt(x, y)), (x, y, -45.0)]
        hull_add(name, pts)
        add_static(mb, "path")


# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
# HOUSES (house-local metres: u across the front, left->right seen from the street; v back from the front; z up from
# the lot ground at Z -13 cm)
# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
class HFrame:
    def __init__(self, lf, hu_off, setback, W, mirror):
        self.lf, self.hu_off, self.setback, self.W, self.mirror = lf, hu_off, setback, W, mirror

    def lot_uv(self, hu, hv):
        u = (self.W - hu) if self.mirror else hu
        return u + self.hu_off, hv + self.setback

    def p(self, hu, hv, hz):
        u, v = self.lot_uv(hu, hv)
        x, y = lot_xy(self.lf, u, v)
        return (x, y, Z_GROUND + hz * 100.0)

    def n(self, du, dv, dz):
        if self.mirror:
            du = -du
        return (self.lf["sx"] * du, self.lf["sy"] * dv, dz)


def lface(F, mb, pts, mat, nrm):
    mb.face([F.p(*q) for q in pts], mat, F.n(*nrm))


def lbox(F, mb, u0, u1, v0, v1, z0, z1, mat, top=None, bottom=None, side=None):
    a = F.p(u0, v0, z0)
    b = F.p(u1, v1, z1)
    mb.box(a[0], a[1], a[2], b[0], b[1], b[2], mat, top=top, bottom=bottom, side=side)


def Win(a, w, c=0.9, d=2.4, nm=1, fw=0.05, sill=True):
    return dict(k="win", a=a, w=w, c=c, d=d, nm=nm, fw=fw, sill=sill)


def Door(a, w=1.0, c=0.10, d=2.45):
    return dict(k="door", a=a, w=w, c=c, d=d)


def Side(a, w=0.4, c=0.10, d=2.45):
    return dict(k="win", a=a, w=w, c=c, d=d, nm=1, fw=0.04, sill=False)


def Gar(a, w=4.8, c=0.10, d=2.35):
    return dict(k="garage", a=a, w=w, c=c, d=d)


def Sld(a, w, d=2.45, nm=2):
    return dict(k="win", a=a, w=w, c=0.10, d=d, nm=nm, fw=0.05, sill=False)


class Mass:
    def __init__(self, u0, u1, v0, v1, z0, z1, wall, holes=None, skip=(), spans=None, top=None, bottom=False, wedge=None,
                 roof=None, parapets=None, para_h=0.35, plinth=None):
        self.u0, self.u1, self.v0, self.v1, self.z0, self.z1 = u0, u1, v0, v1, z0, z1
        self.wall, self.holes, self.skip, self.spans = wall, holes or {}, set(skip), spans or {}
        self.top, self.bottom, self.wedge, self.roof = top, bottom, wedge, roof
        self.parapets, self.para_h = parapets or [], para_h
        self.plinth = (z0 < 0) if plinth is None else plinth


class Face:
    def __init__(self, m, side):
        u0, u1, v0, v1 = m.u0, m.u1, m.v0, m.v1
        if side == "front":
            self.o, self.sd, self.nn, self.L = (u0, v0), (1, 0), (0, -1), u1 - u0
        elif side == "back":
            self.o, self.sd, self.nn, self.L = (u1, v1), (-1, 0), (0, 1), u1 - u0
        elif side == "left":
            self.o, self.sd, self.nn, self.L = (u0, v1), (0, -1), (-1, 0), v1 - v0
        else:
            self.o, self.sd, self.nn, self.L = (u1, v0), (0, 1), (1, 0), v1 - v0
        self.n3 = (self.nn[0], self.nn[1], 0)
        self.s3 = (self.sd[0], self.sd[1], 0)

    def P(self, s, t, d=0.0):
        return (self.o[0] + s * self.sd[0] - d * self.nn[0], self.o[1] + s * self.sd[1] - d * self.nn[1], t)


def fbox(F, mb, fr, s0, s1, t0, t1, d0, d1, mat):
    a = fr.P(s0, t0, d0)
    b = fr.P(s1, t1, d1)
    lbox(F, mb, min(a[0], b[0]), max(a[0], b[0]), min(a[1], b[1]), max(a[1], b[1]), t0, t1, mat)


def wall(F, mb, fr, z0, z1, holes, mat, tset=(), sset=(), span=None):
    s0, s1 = span if span else (0.0, fr.L)
    S = {round(s0, 6), round(s1, 6)} | {round(x, 6) for o in holes for x in (o["a"], o["a"] + o["w"])} | {round(x, 6) for x in sset}
    S = sorted(s for s in S if s0 - 1e-6 <= s <= s1 + 1e-6)
    T = {round(z0, 6), round(z1, 6)} | {round(x, 6) for o in holes for x in (o["c"], o["d"])} | {round(x, 6) for x in tset}
    T = sorted(t for t in T if z0 - 1e-6 <= t <= z1 + 1e-6)
    for i in range(len(S) - 1):
        for j in range(len(T) - 1):
            sc, tc = (S[i] + S[i + 1]) / 2, (T[j] + T[j + 1]) / 2
            if any(o["a"] < sc < o["a"] + o["w"] and o["c"] < tc < o["d"] for o in holes):
                continue
            lface(F, mb, [fr.P(S[i], T[j]), fr.P(S[i + 1], T[j]), fr.P(S[i + 1], T[j + 1]), fr.P(S[i], T[j + 1])], mat, fr.n3)


def opening(F, mb, fr, o, wallmat, M):
    a, b, c, d = o["a"], o["a"] + o["w"], o["c"], o["d"]
    k = o["k"]
    D = {"win": 0.18, "door": 0.10, "garage": 0.16}[k]
    neg = (-fr.s3[0], -fr.s3[1], 0)
    lface(F, mb, [fr.P(a, d, 0), fr.P(b, d, 0), fr.P(b, d, D), fr.P(a, d, D)], wallmat, (0, 0, -1))
    lface(F, mb, [fr.P(a, c, 0), fr.P(b, c, 0), fr.P(b, c, D), fr.P(a, c, D)], wallmat, (0, 0, 1))
    lface(F, mb, [fr.P(a, c, 0), fr.P(a, d, 0), fr.P(a, d, D), fr.P(a, c, D)], wallmat, fr.s3)
    lface(F, mb, [fr.P(b, c, 0), fr.P(b, d, 0), fr.P(b, d, D), fr.P(b, c, D)], wallmat, neg)

    def back(dd, mat):
        lface(F, mb, [fr.P(a, c, dd), fr.P(b, c, dd), fr.P(b, d, dd), fr.P(a, d, dd)], mat, fr.n3)
    if k == "win":
        back(0.18, M["curtain"])                       # curtain 8 cm behind the pane
        back(0.10, "qh_glass_dark")
        fw = o.get("fw", 0.05)
        fbox(F, mb, fr, a, a + fw, c, d, 0.07, 0.13, M["frame"])
        fbox(F, mb, fr, b - fw, b, c, d, 0.07, 0.13, M["frame"])
        fbox(F, mb, fr, a + fw, b - fw, c, c + fw, 0.07, 0.13, M["frame"])
        fbox(F, mb, fr, a + fw, b - fw, d - fw, d, 0.07, 0.13, M["frame"])
        for i in range(1, o.get("nm", 1)):
            s = a + i * (b - a) / o["nm"]
            fbox(F, mb, fr, s - fw / 2, s + fw / 2, c + fw, d - fw, 0.08, 0.12, M["frame"])
        if o.get("sill", True) and c > 0.3:
            fbox(F, mb, fr, a - 0.04, b + 0.04, c - 0.05, c + 0.01, -0.05, 0.09, M["sill"])
    elif k == "door":
        back(0.10, M["door"])
        fw = 0.04
        fbox(F, mb, fr, a, a + fw, c, d, 0.05, 0.11, M["frame"])
        fbox(F, mb, fr, b - fw, b, c, d, 0.05, 0.11, M["frame"])
        fbox(F, mb, fr, a + fw, b - fw, d - fw, d, 0.05, 0.11, M["frame"])
        fbox(F, mb, fr, b - 0.17, b - 0.14, c + 0.80, c + 1.70, 0.04, 0.10, M["frame"])  # pull handle
    else:
        back(0.16, "qh_metal_painted__19191a")
        n = 4
        hs = (d - c - 0.02) / n
        for i in range(n):
            t0 = c + 0.01 + i * hs + 0.008
            fbox(F, mb, fr, a + 0.03, b - 0.03, t0, t0 + hs - 0.016, 0.11, 0.155, M["garage"])


def plane_of(m):
    if not m.wedge:
        return lambda u, v: m.z1
    hi, r = m.wedge["high"], m.wedge["rise"]
    if hi == "front":
        return lambda u, v: m.z1 + r * (m.v1 - v) / (m.v1 - m.v0)
    if hi == "back":
        return lambda u, v: m.z1 + r * (v - m.v0) / (m.v1 - m.v0)
    if hi == "left":
        return lambda u, v: m.z1 + r * (m.u1 - u) / (m.u1 - m.u0)
    return lambda u, v: m.z1 + r * (u - m.u0) / (m.u1 - m.u0)


def build_mass(F, mb, m, M, hulls):
    sides = ["front", "back", "left", "right"]
    whi = m.wedge["high"] if m.wedge else None
    wholes = m.wedge.get("holes", []) if m.wedge else []
    tset = {m.z0, m.z1} | {x for s in sides for o in m.holes.get(s, []) for x in (o["c"], o["d"])}
    for side in sides:
        fr = Face(m, side)
        holes = m.holes.get(side, [])
        sset = {x for o in (wholes if side == whi else []) for x in (o["a"], o["a"] + o["w"])}
        if side not in m.skip:
            wall(F, mb, fr, m.z0, m.z1, holes, m.wall, tset=tset, sset=sset, span=m.spans.get(side))
            for o in holes:
                opening(F, mb, fr, o, m.wall, M)
    if m.wedge:
        r = m.wedge["rise"]
        z1 = m.z1
        if whi in ("front", "back"):
            vh = m.v0 if whi == "front" else m.v1
            for u, n in ((m.u0, (-1, 0, 0)), (m.u1, (1, 0, 0))):
                if (n[0] < 0 and "left" in m.skip) or (n[0] > 0 and "right" in m.skip and m.wedge.get("skip_tri")):
                    continue
                lface(F, mb, [(u, m.v0, z1), (u, m.v1, z1), (u, vh, z1 + r)], m.wall, n)
        else:
            uh = m.u0 if whi == "left" else m.u1
            for v, n in ((m.v0, (0, -1, 0)), (m.v1, (0, 1, 0))):
                lface(F, mb, [(m.u0, v, z1), (m.u1, v, z1), (uh, v, z1 + r)], m.wall, n)
        fr = Face(m, whi)
        hs = {x for o in m.holes.get(whi, []) for x in (o["a"], o["a"] + o["w"])}
        wall(F, mb, fr, z1, z1 + r, wholes, m.wall, sset=hs)
        for o in wholes:
            opening(F, mb, fr, o, m.wall, M)
    if m.top == "deck":
        lface(F, mb, [(m.u0, m.v0, m.z1), (m.u1, m.v0, m.z1), (m.u1, m.v1, m.z1), (m.u0, m.v1, m.z1)], M["roof"], (0, 0, 1))
    if m.bottom:
        lface(F, mb, [(m.u0, m.v0, m.z0), (m.u1, m.v0, m.z0), (m.u1, m.v1, m.z0), (m.u0, m.v1, m.z0)], M["soffit"], (0, 0, -1))
    if m.plinth:
        lbox(F, mb, m.u0 - 0.02, m.u1 + 0.02, m.v0 - 0.02, m.v1 + 0.02, -0.06, 0.10, "qh_concrete__75726c")
    # parapets
    h, t = m.para_h, 0.15
    for edge, a0, a1 in m.parapets:
        if edge == "front":
            ub, vb = (a0, a1), (m.v0, m.v0 + t)
        elif edge == "back":
            ub, vb = (a0, a1), (m.v1 - t, m.v1)
        elif edge == "left":
            ub, vb = (m.u0, m.u0 + t), (a0, a1)
        else:
            ub, vb = (m.u1 - t, m.u1), (a0, a1)
        lbox(F, mb, ub[0], ub[1], vb[0], vb[1], m.z1, m.z1 + h, m.wall)
        e = 0.02
        cu = (ub[0] - (e if edge in ("left", "right") else 0), ub[1] + (e if edge in ("left", "right") else 0))
        cv = (vb[0] - (e if edge in ("front", "back") else 0), vb[1] + (e if edge in ("front", "back") else 0))
        lbox(F, mb, cu[0], cu[1], cv[0], cv[1], m.z1 + h, m.z1 + h + 0.03, M["fascia"])
    # roof slab (skillion / flat with eaves)
    zp = plane_of(m)
    if m.roof:
        ovL, ovR, ovF, ovB = m.roof["ov"]
        th = m.roof["th"]
        U0, U1, V0, V1 = m.u0 - ovL, m.u1 + ovR, m.v0 - ovF, m.v1 + ovB
        c = [(U0, V0), (U1, V0), (U1, V1), (U0, V1)]
        bot = [(u, v, zp(u, v)) for u, v in c]
        top = [(u, v, zp(u, v) + th) for u, v in c]
        lface(F, mb, top, M["roof"], (0, 0, 1))
        lface(F, mb, bot, M["soffit"], (0, 0, -1))
        for i, n in ((0, (0, -1, 0)), (1, (1, 0, 0)), (2, (0, 1, 0)), (3, (-1, 0, 0))):
            j = (i + 1) % 4
            lface(F, mb, [bot[i], bot[j], top[j], top[i]], M["fascia"], n)
        hulls.append([F.p(*q) for q in bot + top])
        # gutter on the low edge + 2 downpipes
        if m.wedge:
            low = {"front": "back", "back": "front", "left": "right", "right": "left"}[m.wedge["high"]]
            zb = m.z0 if m.z0 > 0.5 else -0.05
            if low in ("back", "front"):
                vv = V1 if low == "back" else V0
                zl = zp(m.u0, vv)
                g0, g1 = (vv, vv + 0.12) if low == "back" else (vv - 0.12, vv)
                lbox(F, mb, U0, U1, g0, g1, zl - 0.10, zl + 0.06, M["fascia"])
                wv = m.v1 if low == "back" else m.v0
                for uu in (m.u0 + 0.25, m.u1 - 0.25):
                    pv = (wv, wv + 0.08) if low == "back" else (wv - 0.08, wv)
                    lbox(F, mb, uu - 0.04, uu + 0.04, pv[0], pv[1], zb, zl - 0.08, M["fascia"])
                    cv = (wv, g1 - 0.02) if low == "back" else (g0 + 0.02, wv)
                    lbox(F, mb, uu - 0.04, uu + 0.04, cv[0], cv[1], zl - 0.16, zl - 0.08, M["fascia"])
            else:
                uu_ = U1 if low == "right" else U0
                zl = zp(uu_, m.v0)
                g0, g1 = (uu_, uu_ + 0.12) if low == "right" else (uu_ - 0.12, uu_)
                lbox(F, mb, g0, g1, V0, V1, zl - 0.10, zl + 0.06, M["fascia"])
                wu = m.u1 if low == "right" else m.u0
                for vv in (m.v0 + 0.25, m.v1 - 0.25):
                    pu = (wu, wu + 0.08) if low == "right" else (wu - 0.08, wu)
                    lbox(F, mb, pu[0], pu[1], vv - 0.04, vv + 0.04, zb, zl - 0.08, M["fascia"])
                    cu = (wu, g1 - 0.02) if low == "right" else (g0 + 0.02, wu)
                    lbox(F, mb, cu[0], cu[1], vv - 0.04, vv + 0.04, zl - 0.16, zl - 0.08, M["fascia"])
    # collision: the mass (with its wedge / parapet)
    pad = 0.02 if m.plinth else 0.0
    ztop = m.z1 + (m.para_h + 0.03 if m.parapets else 0.0)
    pts = []
    for u in (m.u0 - pad, m.u1 + pad):
        for v in (m.v0 - pad, m.v1 + pad):
            pts += [F.p(u, v, max(m.z0, -0.06)), F.p(u, v, max(ztop, zp(u, v)))]
    hulls.append(pts)


def canopy(F, mb, M, u0, u1, v0, v1, z0, z1, hulls):
    lbox(F, mb, u0, u1, v0, v1, z0, z1, M["fascia"], bottom=M["soffit"])
    hulls.append([F.p(u, v, z) for u in (u0, u1) for v in (v0, v1) for z in (z0, z1)])


def step(F, mb, u0, u1, v0, v1, hulls, h=0.08):
    lbox(F, mb, u0, u1, v0, v1, -0.05, h, "qh_concrete__8d897f")
    hulls.append([F.p(u, v, z) for u in (u0, u1) for v in (v0, v1) for z in (-0.3, h)])


def design(kind, M):
    """Returns (W, masses, extras) in house-local metres."""
    if kind == "A":
        G = Mass(0.0, 11.0, 1.2, 15.0, -0.05, 3.1, M["wall"],
                 holes={"front": [Win(0.6, 2.2, 0.95, 2.55, nm=2), Door(4.0), Side(5.05), Gar(5.7)],
                        "left": [Win(2.0, 1.6), Win(6.5, 1.0), Win(9.0, 1.6)],
                        "right": [Win(2.5, 1.2), Win(8.5, 0.9, 1.3, 2.2)],
                        "back": [Sld(1.0, 3.0), Win(5.0, 1.6, 0.95, 2.25), Sld(7.6, 2.4)]},
                 top="deck", parapets=[("left", 1.2, 15.0), ("front", 0.0, 3.4), ("back", 0.0, 11.0), ("right", 11.5, 15.0)])
        U = Mass(3.4, 11.0, 0.0, 11.5, 3.1, 6.1, M["wall2"],
                 holes={"front": [Win(1.2, 5.2, 3.75, 5.6, nm=4, sill=False)],
                        "left": [Win(2.0, 1.4, 3.9, 5.4), Win(7.5, 1.0, 3.9, 5.4)],
                        "right": [Win(3.0, 1.2, 3.9, 5.4), Win(7.0, 1.8, 3.9, 5.4)],
                        "back": [Win(1.0, 2.0, 3.9, 5.4), Win(4.6, 1.2, 3.9, 5.4)]},
                 bottom=True, wedge=dict(high="front", rise=0.5), roof=dict(ov=(0.45, 0.45, 0.7, 0.45), th=0.18))
        ex = dict(steps=[(3.8, 5.6, 0.0, 1.2)], canopies=[], door=("front", 1.2, 4.0, 1.0), garage=(5.7, 4.8, 1.2),
                  path=(3.9, 5.1, 0.0), beds=[(0.0, 3.4, -1.3, 1.2)], wing=3.0)
        return 11.0, [G, U], ex
    if kind == "B":
        Mm = Mass(0.0, 6.8, 1.5, 16.0, -0.05, 3.0, M["wall"],
                  holes={"front": [Win(0.7, 2.6, 0.9, 2.55, nm=2), Door(4.6), Side(5.7, 0.45)],
                         "left": [Win(1.5, 2.0), Win(6.0, 1.2), Win(10.0, 1.6)],
                         "back": [Sld(0.8, 3.0), Win(4.5, 1.4)]},
                  skip={"right"}, wedge=dict(high="front", rise=1.8, holes=[Win(0.5, 5.8, 3.3, 4.45, nm=4, sill=False)]),
                  roof=dict(ov=(0.5, 0.35, 0.7, 0.4), th=0.18))
        R = Mass(6.8, 12.0, 0.0, 16.0, -0.05, 3.0, M["wall2"],
                 holes={"front": [Gar(0.2, 4.8)],
                        "right": [Win(8.0, 1.2), Win(12.0, 1.6)],
                        "back": [Win(1.2, 1.6), Win(3.6, 0.8, 1.3, 2.2)]},
                 spans={"left": (14.5, 16.0)}, top="deck",
                 parapets=[("front", 6.8, 12.0), ("right", 0.0, 16.0), ("back", 6.8, 12.0), ("left", 0.0, 1.5)])
        ex = dict(steps=[(4.2, 6.8, 0.2, 1.5)], canopies=[(4.2, 6.8, 0.2, 1.5, 2.72, 2.88)], door=("front", 1.5, 4.6, 1.0),
                  garage=(7.0, 4.8, 0.0), path=(4.5, 5.7, 0.2), beds=[(0.0, 4.2, -1.2, 1.5)], wing=3.0)
        return 12.0, [Mm, R], ex
    G = Mass(0.0, 10.0, 0.0, 13.5, -0.05, 3.0, M["wall"],
             holes={"front": [Gar(0.6, 4.8), Door(6.6), Side(7.65, 0.4), Win(8.4, 1.1, 0.9, 2.4)],
                    "left": [Win(2.0, 1.8), Win(8.0, 0.9, 1.2, 2.2)],
                    "right": [Win(6.0, 1.2), Win(9.5, 1.8)],
                    "back": [Sld(1.0, 3.6), Win(6.0, 2.4, 0.9, 2.3, nm=2)]},
             top="deck", para_h=0.25,
             parapets=[("front", 0.0, 10.0), ("left", 0.0, 1.0), ("left", 10.5, 13.5), ("right", 0.0, 1.0), ("right", 10.5, 13.5),
                       ("back", 0.0, 10.0)])
    U = Mass(0.0, 10.0, 1.0, 10.5, 3.0, 5.8, M["wall2"],
             holes={"front": [Win(0.9, 2.4, 3.7, 5.3, nm=2), Win(5.2, 3.6, 3.7, 5.3, nm=3)],
                    "back": [Win(1.0, 1.8, 3.8, 5.2), Win(5.0, 1.2, 3.8, 5.2), Win(7.6, 1.6, 3.8, 5.2)],
                    "left": [Win(3.0, 1.0, 3.8, 5.2)],
                    "right": [Win(2.5, 1.4, 3.8, 5.2), Win(6.0, 1.0, 3.8, 5.2)]},
             wedge=dict(high="left", rise=1.0, holes=[Win(2.0, 3.0, 5.95, 6.6, nm=2, sill=False)]),
             roof=dict(ov=(0.5, 0.5, 0.5, 0.5), th=0.18))
    ex = dict(steps=[(6.2, 8.4, -1.3, 0.0)], canopies=[(6.2, 8.4, -1.3, 0.0, 2.72, 2.88)], door=("front", 0.0, 6.6, 1.0),
              garage=(0.6, 4.8, 0.0), path=(6.5, 7.7, -1.3), beds=[(8.3, 10.0, -1.2, 0.0)], wing=3.0)
    return 10.0, [G, U], ex


def rect_ue(F, u0, u1, v0, v1):
    a = F.p(u0, v0, 0)
    b = F.p(u1, v1, 0)
    return min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])


# ── fences ────────────────────────────────────────────────────────────────────────────────────────────────────
def fence_run(mb, name, p0, p1, style, z0=Z_GROUND, h=180.0):
    (x0, y0), (x1, y1) = p0, p1
    L = math.hypot(x1 - x0, y1 - y0)
    if L < 5:
        return 0.0
    d = ((x1 - x0) / L, (y1 - y0) / L)
    n = (-d[1], d[0])

    def P(s, t, z):
        return (x0 + d[0] * s + n[0] * t, y0 + d[1] * s + n[1] * t, z)

    def sbox(s0, s1, t0, t1, za, zb, mat):
        a = P(s0, t0, za)
        b = P(s1, t1, zb)
        mb.box(a[0], a[1], za, b[0], b[1], zb, mat)
    nposts = max(1, int(math.ceil(L / 240.0)))
    if style == "timber":
        post, slat, cap = "qh_timber_fence__241d18", "qh_timber_fence__2e2620", "qh_timber_fence__241d18"
        for k in range(nposts + 1):
            s = min(L - 4.5, max(4.5, k * L / nposts))
            sbox(s - 4.5, s + 4.5, -4.5, 4.5, z0 - 3, z0 + h + 2, post)
        zz = z0 + 3.0
        while zz + 9.0 <= z0 + h - 3.0:
            sbox(0, L, -1.0, 1.0, zz, zz + 9.0, slat)
            zz += 10.2
        sbox(0, L, -3.0, 3.0, z0 + h - 2.0, z0 + h + 2.0, cap)
    else:
        sheet, post = "qh_metal_painted__2c2e2f", "qh_metal_painted__262829"
        for k in range(nposts + 1):
            s = min(L - 2.5, max(2.5, k * L / nposts))
            sbox(s - 2.5, s + 2.5, -2.5, 2.5, z0 - 3, z0 + h + 1, post)
        ss = [0.0]
        tt = [0.0]
        base = 0.0
        while True:
            for off, t in ((5.0, 0.0), (8.0, 1.8), (13.0, 1.8), (16.0, 0.0)):
                if base + off >= L:
                    break
                ss.append(base + off)
                tt.append(t)
            base += 16.0
            if base >= L:
                break
        ss.append(L)
        tt.append(0.0)
        zb_, zt_ = z0 - 2.0, z0 + h - 4.0
        for i in range(len(ss) - 1):
            for off, nn in ((0.5, 1), (-0.5, -1)):
                A = P(ss[i], tt[i] + off - 0.9, zb_)
                B = P(ss[i + 1], tt[i + 1] + off - 0.9, zb_)
                nrm = (n[0] * nn, n[1] * nn, 0)
                mb.face([A, B, (B[0], B[1], zt_), (A[0], A[1], zt_)], sheet, nrm)
        sbox(0, L, -2.5, 2.5, z0 + h - 5.0, z0 + h, post)
        sbox(0, L, -2.5, 2.5, z0 - 2.0, z0 + 4.0, post)
    nc = max(1, int(math.ceil(L / 1000.0)))
    for k in range(nc):
        a = P(k * L / nc, -5.0, z0 - 5.0)
        b = P((k + 1) * L / nc, 5.0, z0 + h + 3.0)
        hull_box(name, a[0], a[1], z0 - 5.0, b[0], b[1], z0 + h + 3.0)
    return L


def low_wall(mb, name, p0, p1, mat, z0=Z_GROUND, h=70.0):
    (x0, y0), (x1, y1) = p0, p1
    L = math.hypot(x1 - x0, y1 - y0)
    if L < 20:
        return
    d = ((x1 - x0) / L, (y1 - y0) / L)
    n = (-d[1], d[0])
    a = (x0 + n[0] * 10, y0 + n[1] * 10)
    b = (x1 - n[0] * 10, y1 - n[1] * 10)
    mb.box(a[0], a[1], z0 - 3, b[0], b[1], z0 + h, mat)
    a2 = (x0 + n[0] * 12 - d[0] * 1, y0 + n[1] * 12 - d[1] * 1)
    b2 = (x1 - n[0] * 12 + d[0] * 1, y1 - n[1] * 12 + d[1] * 1)
    mb.box(a2[0], a2[1], z0 + h, b2[0], b2[1], z0 + h + 4, "qh_concrete__7d7a73")
    hull_box(name, min(a2[0], b2[0]), min(a2[1], b2[1]), z0 - 5, max(a2[0], b2[0]), max(a2[1], b2[1]), z0 + h + 4)


HOUSES_JSON = []
LOT_INFO = {}


def build_lots():
    cross = [dict(id="ours", side="near", x0=OUR_CROSS[0], x1=OUR_CROSS[1], zlot=-9.0)]
    for lid, L in LOTS.items():
        lf = lot_frame(L)
        M = HOUSE_MATS[lid]
        W, masses, ex = design(L["design"], M)
        F = HFrame(lf, L["hu_off"], L["setback"], W, L["mirror"])
        # ── the house ──
        hname = f"house_{lid}"
        mb = MB(hname)
        hulls = []
        for m in masses:
            build_mass(F, mb, m, M, hulls)
        for s in ex["steps"]:
            step(F, mb, *s, hulls)
        for c in ex["canopies"]:
            canopy(F, mb, M, *c, hulls)
        for pts in hulls:
            hull_add(hname, pts)
        add_static(mb, "house")
        # ── lot surfaces ──
        sname = f"lot_{lid}"
        sm = MB(sname)
        ga, gw, gv = ex["garage"]
        drive = rect_ue(F, ga - 0.3, ga + gw + 0.3, -L["setback"], gv)
        slab(sm, drive[0], drive[1], drive[2], drive[3], -11.0, -14.5, "qh_concrete__8a867e")
        hull_box(sname, drive[0], drive[1], -40.0, drive[2], drive[3], -11.0)
        pu0, pu1, pv1 = ex["path"]
        path = rect_ue(F, pu0, pu1, -L["setback"], pv1)
        slab(sm, path[0], path[1], path[2], path[3], -11.5, -14.5, "qh_concrete__a29e95")
        hull_box(sname, path[0], path[1], -40.0, path[2], path[3], -11.5)
        beds = []
        for bu0, bu1, bv0, bv1 in ex["beds"]:
            r = rect_ue(F, bu0, bu1, bv0, bv1)
            slab(sm, r[0], r[1], r[2], r[3], -11.8, -14.5, "qh_soil_mulch__3a2e24", side="qh_timber_fence__2a221b")
            hull_box(sname, r[0], r[1], -40.0, r[2], r[3], -11.8)
            beds.append(r)
        # a side bed along the left boundary of the front yard
        u_side = 0.25
        r = (*lot_xy(lf, u_side, 0.6), *lot_xy(lf, u_side + 0.9, L["setback"] - 0.3))
        r = (min(r[0], r[2]), min(r[1], r[3]), max(r[0], r[2]), max(r[1], r[3]))
        if not (r[0] < drive[2] and r[2] > drive[0] and r[1] < drive[3] and r[3] > drive[1]) and \
           not (r[0] < path[2] and r[2] > path[0] and r[1] < path[3] and r[3] > path[1]):
            slab(sm, r[0], r[1], r[2], r[3], -11.8, -14.5, "qh_soil_mulch__3a2e24", side="qh_timber_fence__2a221b")
            hull_box(sname, r[0], r[1], -40.0, r[2], r[3], -11.8)
            beds.append(r)
        add_static(sm, "lotsurf")
        # ── fences / walls ──
        fname = f"fence_{lid}"
        fm = MB(fname)
        Wl, Dl = lf["W"], lf["D"]
        uL = {"W1": 0.03, "E1": 0.10, "R1": 0.03, "A1": 0.0, "A2": 0.0, "A3": 0.03}[lid]
        uR = {"W1": Wl - 0.10, "E1": Wl - 0.03, "R1": Wl - 0.03, "A1": Wl - 0.03, "A2": Wl, "A3": Wl}[lid]
        build_R = lid in ("W1", "E1", "R1", "A1")
        rear = Dl - (0.10 if lid == "R1" else 0.03)
        vw = L["setback"] + ex["wing"]
        style = L["fence"]
        flen = 0.0
        flen += fence_run(fm, fname, lot_xy(lf, uL, vw), lot_xy(lf, uL, rear), style)
        if build_R:
            flen += fence_run(fm, fname, lot_xy(lf, uR, vw), lot_xy(lf, uR, rear), style)
        flen += fence_run(fm, fname, lot_xy(lf, uL, rear), lot_xy(lf, uR, rear), style)
        u_lo = L["hu_off"]
        u_hi = L["hu_off"] + W
        flen += fence_run(fm, fname, lot_xy(lf, uL, vw), lot_xy(lf, u_lo, vw), style)
        flen += fence_run(fm, fname, lot_xy(lf, u_hi, vw), lot_xy(lf, uR, vw), style)
        # low front wall with gaps at the drive and the path
        if L["front_wall"]:
            gaps = [tuple(sorted([F.lot_uv(ga - 0.3, 0)[0], F.lot_uv(ga + gw + 0.3, 0)[0]])),
                    tuple(sorted([F.lot_uv(pu0 - 0.1, 0)[0], F.lot_uv(pu1 + 0.1, 0)[0]]))]
            for a, b in subtract_ranges(0.15, Wl - 0.15, gaps):
                low_wall(fm, fname, lot_xy(lf, a, 0.15), lot_xy(lf, b, 0.15),
                         "qh_render__8a857c" if L["front_wall"] == "render" else "qh_brick__5e4134")
        add_static(fm, "fence")
        # ── crossover (not R1: its front is bush) ──
        if L["side"] in ("near", "far"):
            cross.append(dict(id=lid, side=L["side"], x0=drive[0], x1=drive[2], zlot=-11.0))
        # ── json ──
        dside, dv, da, dw = ex["door"]
        door = F.p(da + dw / 2, dv, 0)
        gdoor = F.p(ga + gw / 2, gv, 0)
        rects = [rect_ue(F, m.u0, m.u1, m.v0, m.v1) for m in masses]
        bb = (min(r[0] for r in rects), min(r[1] for r in rects), max(r[2] for r in rects), max(r[3] for r in rects))
        HOUSES_JSON.append(dict(id=lid, lot=L["brief"], design=L["design"], mirrored=L["mirror"],
                                front_facing="+Y" if L["side"] == "near" else "-Y",
                                footprint=[[bb[0], bb[1]], [bb[2], bb[1]], [bb[2], bb[3]], [bb[0], bb[3]]],
                                masses=[[round(v, 1) for v in r] for r in rects],
                                front_door=[round(door[0], 1), round(door[1], 1)], garage_door=[round(gdoor[0], 1), round(gdoor[1], 1)],
                                height_cm=round(100 * max(plane_of(m)(u, v) + (m.roof["th"] if m.roof else m.para_h + 0.03)
                                                          for m in masses for u in (m.u0, m.u1) for v in (m.v0, m.v1)), 1)))
        LOT_INFO[lid] = dict(F=F, lf=lf, W=W, ex=ex, drive=drive, path=path, beds=beds, fence_len=round(flen, 1))
    return cross


def build_probes():
    for name, (x, y, z) in PROBES.items():
        mb = MB(name)
        mb.box(x - 5, y - 5, z - 5, x + 5, y + 5, z + 5, "qh_plastic__ff00ff")
        add_static(mb, "probe")


# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
# PROPS (Blender local metres, pivot at the base centre, front = +X)
# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
PROP_MBS = {}
PROP_INFO = {}


def cyl(mb, c, axis, r, hw, sides, mat, caps=True, cap_mat=None):
    cx, cy, cz = c
    ring0, ring1 = [], []
    for k in range(sides):
        a = 2 * math.pi * k / sides
        ca, sa = math.cos(a) * r, math.sin(a) * r
        if axis == "y":
            ring0.append((cx + ca, cy - hw, cz + sa))
            ring1.append((cx + ca, cy + hw, cz + sa))
        elif axis == "x":
            ring0.append((cx - hw, cy + ca, cz + sa))
            ring1.append((cx + hw, cy + ca, cz + sa))
        else:
            ring0.append((cx + ca, cy + sa, cz - hw))
            ring1.append((cx + ca, cy + sa, cz + hw))
    ax = {"x": (1, 0, 0), "y": (0, 1, 0), "z": (0, 0, 1)}[axis]
    for k in range(sides):
        j = (k + 1) % sides
        q = [ring0[k], ring0[j], ring1[j], ring1[k]]
        mid = [(q[0][i] + q[2][i]) / 2 for i in range(3)]
        out = [mid[i] - c[i] for i in range(3)]
        dd = sum(out[i] * ax[i] for i in range(3))
        out = [out[i] - dd * ax[i] for i in range(3)]
        mb.face(q, mat, out, smooth=True)
    if caps:
        mb.face(ring0, cap_mat or mat, tuple(-a for a in ax))
        mb.face(ring1, cap_mat or mat, ax)


def hexa(mb, bot, top, mat, mats=None):
    """8-corner solid: bot/top = 4 corners each (same order, counter-clockwise from above)."""
    c = [sum(p[i] for p in bot + top) / 8 for i in range(3)]

    def f(q, m):
        cen = [sum(p[i] for p in q) / len(q) for i in range(3)]
        mb.face(q, m, [cen[i] - c[i] for i in range(3)])
    f(bot, (mats or {}).get("bottom", mat))
    f(top, (mats or {}).get("top", mat))
    for i in range(4):
        j = (i + 1) % 4
        f([bot[i], bot[j], top[j], top[i]], (mats or {}).get(i, mat))


def make_bin(name, lid):
    mb = MB(name, ue=False)
    body = "qh_plastic__1f3a24"
    bot = [(-0.29, -0.245, 0.05), (0.23, -0.245, 0.05), (0.23, 0.245, 0.05), (-0.29, 0.245, 0.05)]
    top = [(-0.33, -0.29, 1.00), (0.36, -0.29, 1.00), (0.36, 0.29, 1.00), (-0.33, 0.29, 1.00)]
    hexa(mb, bot, top, body)
    mb.box(-0.345, -0.30, 0.97, 0.375, 0.30, 1.02, body)                        # rim
    mb.box(-0.36, -0.305, 1.02, 0.39, 0.305, 1.06, lid)                         # lid
    mb.box(0.365, -0.25, 0.985, 0.395, 0.25, 1.06, lid)                         # front lip
    mb.box(-0.44, -0.24, 0.975, -0.40, 0.24, 1.015, body)                       # handle bar
    for y in (-0.22, 0.20):
        mb.box(-0.42, y, 0.96, -0.33, y + 0.02, 1.02, body)
    mb.box(-0.34, -0.23, 0.04, -0.26, 0.23, 0.22, body)                         # wheel housing
    for y in (-0.275, 0.275):
        cyl(mb, (-0.30, y, 0.10), "y", 0.10, 0.025, 14, "qh_rubber", cap_mat="qh_metal_painted__3a3b3c")
    cyl(mb, (-0.30, 0.0, 0.10), "y", 0.012, 0.25, 6, "qh_metal_painted__3a3b3c")
    mb.box(0.15, -0.17, 0.0, 0.24, 0.17, 0.06, body)                            # front foot
    mb.box(0.355, -0.08, 0.55, 0.375, 0.08, 0.62, body)                         # front grip
    PROP_MBS[name] = mb
    hull_add(name, [(x, y, z) for x in (-0.44, 0.40) for y in (-0.31, 0.31) for z in (0.0, 1.07)])


def make_letterbox_a(name):
    mb = MB(name, ue=False)
    post, boxm = "qh_metal_painted__3a3b3c", "qh_metal_painted__2b2c2d"
    mb.box(-0.03, -0.03, 0.0, 0.03, 0.03, 0.92, post)
    mb.box(-0.10, -0.10, 0.0, 0.10, 0.10, 0.03, "qh_concrete__7d7a73")
    mb.box(-0.18, -0.13, 0.90, 0.18, 0.13, 1.15, boxm)
    # rounded-ish lid: a prism on top
    top0 = [(-0.19, -0.14, 1.15), (0.19, -0.14, 1.15), (0.19, 0.14, 1.15), (-0.19, 0.14, 1.15)]
    top1 = [(-0.19, -0.08, 1.22), (0.19, -0.08, 1.22), (0.19, 0.08, 1.22), (-0.19, 0.08, 1.22)]
    hexa(mb, top0, top1, boxm)
    mb.box(0.18, -0.09, 1.05, 0.19, 0.09, 1.08, "qh_plastic__0c0c0c")           # slot (front)
    mb.box(-0.19, -0.10, 0.93, -0.18, 0.10, 1.11, "qh_metal_painted__242526")   # rear door
    PROP_MBS[name] = mb
    hull_add(name, [(x, y, z) for x in (-0.19, 0.19) for y in (-0.14, 0.14) for z in (0.0, 1.22)])


def make_letterbox_b(name):
    mb = MB(name, ue=False)
    pier = "qh_render__6b675f"
    mb.box(-0.20, -0.20, 0.0, 0.20, 0.20, 1.10, pier)
    mb.box(-0.23, -0.23, 1.10, 0.23, 0.23, 1.15, "qh_concrete__7d7a73")
    mb.box(0.20, -0.15, 0.62, 0.215, 0.15, 0.90, "qh_metal_painted__1e1f20")   # door plate
    mb.box(0.215, -0.10, 0.82, 0.22, 0.10, 0.84, "qh_plastic__0a0a0a")         # slot
    mb.box(-0.215, -0.15, 0.55, -0.20, 0.15, 0.85, "qh_metal_painted__1e1f20")  # rear access door
    PROP_MBS[name] = mb
    hull_add(name, [(x, y, z) for x in (-0.23, 0.23) for y in (-0.23, 0.23) for z in (0.0, 1.15)])


def make_car(name):
    mb = MB(name, ue=False)
    paint, trim = "qh_car_paint__2a3138", "qh_plastic__1b1c1d"
    st = [(2.00, 0.70, 0.30, 0.60), (1.94, 0.80, 0.24, 0.70), (1.75, 0.85, 0.20, 0.80), (1.25, 0.87, 0.18, 0.88),
          (0.65, 0.87, 0.18, 0.95), (-0.40, 0.87, 0.18, 0.97), (-1.25, 0.87, 0.18, 0.98), (-1.72, 0.86, 0.20, 0.98),
          (-1.93, 0.80, 0.26, 0.95), (-2.00, 0.74, 0.32, 0.88)]

    def ring(x, hw, zb, zt):
        zm = zb + 0.55 * (zt - zb)
        half = [(0.80, zb), (1.0, zb + 0.10), (1.0, zm), (0.97, zt - 0.05), (0.80, zt)]
        return [(x, -hw * f, z) for f, z in half] + [(x, hw * f, z) for f, z in half[::-1]]
    rings = [ring(*s) for s in st]
    for i in range(len(rings) - 1):
        for j in range(10):
            k = (j + 1) % 10
            q = [rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]]
            cen = [sum(p[a] for p in q) / 4 for a in range(3)]
            zc = (st[i][2] + st[i][3]) / 2
            mb.face(q, paint, (0, cen[1], cen[2] - zc), smooth=True)
    mb.face(rings[0], paint, (1, 0, 0))
    mb.face(rings[-1], paint, (-1, 0, 0))
    # cabin
    b = [(0.62, -0.80, 0.94), (-1.80, -0.80, 0.96), (-1.80, 0.80, 0.96), (0.62, 0.80, 0.94)]
    t = [(-0.12, -0.64, 1.47), (-1.55, -0.66, 1.45), (-1.55, 0.66, 1.45), (-0.12, 0.64, 1.47)]
    cc = (-0.7, 0.0, 1.2)

    def cf(q, m):
        cen = [sum(p[a] for p in q) / len(q) for a in range(3)]
        mb.face(q, m, [cen[a] - cc[a] for a in range(3)])
    cf([b[0], b[3], t[3], t[0]], "qh_glass_dark")        # windscreen
    cf([t[0], t[1], t[2], t[3]], paint)                  # roof
    cf([b[1], b[2], t[2], t[1]], "qh_glass_dark")        # hatch glass

    def lerp(p, q, f):
        return tuple(p[a] + (q[a] - p[a]) * f for a in range(3))
    cuts = [0.0, 0.06, 0.42, 0.47, 0.76, 1.0]
    mats = [paint, "qh_glass_dark", paint, "qh_glass_dark", paint]
    for side in (0, 1):
        bf, bb_, tf, tb = (b[0], b[1], t[0], t[1]) if side == 0 else (b[3], b[2], t[3], t[2])
        for i in range(5):
            q = [lerp(bf, bb_, cuts[i]), lerp(bf, bb_, cuts[i + 1]), lerp(tf, tb, cuts[i + 1]), lerp(tf, tb, cuts[i])]
            cf(q, mats[i])
    # wheels, bumpers, lights, mirrors
    for x in (1.25, -1.25):
        for y in (-0.76, 0.76):
            cyl(mb, (x, y, 0.31), "y", 0.31, 0.10, 18, "qh_rubber", cap_mat="qh_metal_painted__4a4b4c")
    mb.box(1.90, -0.80, 0.24, 2.04, 0.80, 0.44, trim)
    mb.box(-2.04, -0.80, 0.26, -1.90, 0.80, 0.46, trim)
    mb.box(1.93, -0.45, 0.47, 2.01, 0.45, 0.60, trim)                        # grille
    for y0, y1 in ((-0.80, -0.50), (0.50, 0.80)):
        mb.box(1.86, y0, 0.64, 1.97, y1, 0.74, "qh_plastic__b8b6ae")            # headlights
        mb.box(-2.01, y0, 0.74, -1.88, y1, 0.90, "qh_plastic__5a1410")          # tail lights
    for y in (-1.0, 0.86):
        mb.box(0.50, y, 0.98, 0.62, y + 0.14, 1.10, paint)                       # mirrors
    PROP_MBS[name] = mb
    hull_add(name, [(x, y, z) for x in (-2.04, 2.04) for y in (-0.88, 0.88) for z in (0.0, 0.98)])
    hull_add(name, b + t)


# ── gums ──────────────────────────────────────────────────────────────────────────────────────────────────────
def _norm(v):
    n = np.linalg.norm(v)
    return v / n if n > 1e-9 else np.array([0.0, 0.0, 1.0])


def _perp(d):
    a = np.array([1.0, 0.0, 0.0]) if abs(d[0]) < 0.9 else np.array([0.0, 1.0, 0.0])
    return _norm(np.cross(d, a))


def _tilt(d, ang, az):
    e1 = _perp(d)
    e2 = np.cross(d, e1)
    return _norm(d * math.cos(ang) + (e1 * math.cos(az) + e2 * math.sin(az)) * math.sin(ang))


def tube(mb, pts, rs, sides, mat):
    pts = np.array(pts, float)
    n = len(pts)
    T = np.zeros_like(pts)
    for i in range(n):
        a = pts[max(0, i - 1)]
        b = pts[min(n - 1, i + 1)]
        T[i] = _norm(b - a)
    N = _perp(T[0])
    rings = []
    for i in range(n):
        if i > 0:
            N = N - T[i] * np.dot(N, T[i])
            N = _norm(N)
        B = np.cross(T[i], N)
        rings.append([pts[i] + rs[i] * (math.cos(2 * math.pi * k / sides) * N + math.sin(2 * math.pi * k / sides) * B)
                      for k in range(sides)])
    verts = [tuple(p) for r in rings for p in r]
    faces = []
    for i in range(n - 1):
        for k in range(sides):
            j = (k + 1) % sides
            faces.append((i * sides + k, i * sides + j, (i + 1) * sides + j, (i + 1) * sides + k))
    # orient: outward = away from the axis
    v = np.array(verts)
    f0 = faces[0]
    nn = np.cross(v[f0[1]] - v[f0[0]], v[f0[3]] - v[f0[0]])
    out = v[f0[0]] - pts[0]
    if np.dot(nn, out) < 0:
        faces = [f[::-1] for f in faces]
    mb.indexed(verts, faces, mat, smooth=True)
    # tip cap
    tip = len(mb.V)
    mb.V.append(tuple(pts[-1] + T[-1] * rs[-1] * 0.5))
    base = len(mb.V) - 1 - n * sides + (n - 1) * sides
    for k in range(sides):
        j = (k + 1) % sides
        q = [mb.V[base + k], mb.V[base + j], mb.V[tip]]
        nn_ = newell(q)
        if np.dot(nn_, T[-1]) < 0:
            mb.F.append((base + j, base + k, tip))
        else:
            mb.F.append((base + k, base + j, tip))
        mb.FM.append(mb.m(mat))
        mb.FS.append(True)
    return rings


def leaf_clump(mb, rng, c, rad, n, mat, L=(0.13, 0.22), Wd=(0.022, 0.038), hang=0.75, flat=0.65):
    """n narrow leaf blades (one triangle each, two-sided with the back face 1 mm behind) hanging in a flattened ball."""
    c = np.array(c, float)
    for _ in range(n):
        off = np.array([rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1)])
        off = off / max(1e-6, np.linalg.norm(off)) * rad * rng.random() ** 0.45
        off[2] *= flat
        b = c + off
        out = _norm(np.array([off[0], off[1], 0.0]) + np.array([rng.gauss(0, .3), rng.gauss(0, .3), 0]))
        d = _norm(out * (1 - hang) + np.array([0, 0, -1.0]) * hang + np.array([rng.gauss(0, .35), rng.gauss(0, .35), rng.gauss(0, .2)]))
        s = _norm(np.cross(d, np.array([rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1)])))
        ll = rng.uniform(*L)
        ww = rng.uniform(*Wd)
        q = [b + s * ww / 2, b + d * ll, b - s * ww / 2]
        nrm = _norm(np.cross(q[1] - q[0], q[2] - q[0]))
        mb.face([tuple(p) for p in q], mat)
        mb.face([tuple(p - nrm * 0.001) for p in q[::-1]], mat)


def make_gum(name, P, seed):
    rng = random.Random(seed)
    mb = MB(name, ue=False, merge=False)
    bark, leaf = P["bark"], P["leaf"]
    H_ = P["H"]
    limbs = []
    clumps = []

    def walk(p, d, length, r0, r1, seg, wob, up, sides, level):
        n = max(2, int(math.ceil(length / seg)))
        stp = length / n
        pts, rs = [np.array(p, float)], [r0]
        bend = np.zeros(3)
        d = _norm(np.array(d, float))
        for i in range(n):
            bend = bend * 0.7 + np.array([rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 0.4)]) * wob
            d = _norm(d + bend * stp + np.array([0, 0, up]) * stp)
            pts.append(pts[-1] + d * stp)
            rs.append(r0 + (r1 - r0) * ((i + 1) / n) ** 0.85)
        lb = dict(pts=pts, rs=rs, sides=sides, level=level)
        limbs.append(lb)
        return lb
    lean = math.radians(P["lean"])
    az0 = rng.uniform(0, 2 * math.pi)
    d0 = np.array([math.sin(lean) * math.cos(az0), math.sin(lean) * math.sin(az0), math.cos(lean)])
    trunk = walk((0, 0, -0.25), d0, P["fork"] * H_ + 0.25, P["r0"], P["r0"] * 0.66, 1.0, 0.012, 0.006, 12, 0)
    for i, p in enumerate(trunk["pts"]):
        trunk["rs"][i] *= 1.0 + 0.55 * math.exp(-max(0.0, p[2] + 0.25) / 0.45)
    tip = trunk["pts"][-1]
    tdir = _norm(trunk["pts"][-1] - trunk["pts"][-2])
    leaders = []
    nL = P["leaders"]
    azs = rng.uniform(0, 2 * math.pi)
    for k in range(nL):
        a = math.radians(rng.uniform(*P["fork_ang"]))
        dk = _tilt(tdir, a, azs + 2 * math.pi * k / nL + rng.uniform(-0.4, 0.4))
        Ll = max(3.0, (H_ - tip[2]) / max(0.55, dk[2]) * rng.uniform(0.86, 1.0) * (1.0 if k == 0 else rng.uniform(0.8, 0.95)))
        lb = walk(tip - tdir * 0.3, dk, Ll, trunk["rs"][-1] * (0.74 if nL > 1 else 0.95), 0.035, 0.8, 0.03, 0.012, 8, 1)
        leaders.append(lb)
        if P.get("refork") and rng.random() < P["refork"]:
            j = int(len(lb["pts"]) * rng.uniform(0.45, 0.65))
            dd = _norm(lb["pts"][j] - lb["pts"][j - 1])
            leaders.append(walk(lb["pts"][j], _tilt(dd, math.radians(rng.uniform(20, 35)), rng.uniform(0, 6.3)),
                                Ll * rng.uniform(0.35, 0.5), lb["rs"][j] * 0.62, 0.03, 0.7, 0.04, 0.015, 7, 1))

    def branches_on(lb, f0, f1, spacing, lenr, rad_f, droop):
        pts = lb["pts"]
        seglen = [np.linalg.norm(pts[i + 1] - pts[i]) for i in range(len(pts) - 1)]
        tot = sum(seglen)
        s = tot * f0 + rng.uniform(0, spacing[1])
        az = rng.uniform(0, 2 * math.pi)
        out = []
        while s < tot * f1:
            acc = 0.0
            for i, sl in enumerate(seglen):
                if acc + sl >= s:
                    t = (s - acc) / sl
                    break
                acc += sl
            p = pts[i] + (pts[i + 1] - pts[i]) * t
            dp = _norm(pts[i + 1] - pts[i])
            rp = lb["rs"][i] + (lb["rs"][i + 1] - lb["rs"][i]) * t
            az += math.radians(137.5) + rng.uniform(-0.5, 0.5)
            db = _tilt(dp, math.radians(rng.uniform(*P["br_ang"])), az)
            frac = s / tot
            Lb = rng.uniform(*lenr) * (1.0 - 0.45 * frac)
            br = walk(p - db * rp * 0.5, db, Lb, max(0.018, rp * rad_f), 0.012, 0.5, 0.07, droop, 5 if rp > 0.05 else 4,
                      lb["level"] + 1)
            out.append(br)
            s += rng.uniform(*spacing)
        return out
    brs = []
    for lb in leaders:
        brs += branches_on(lb, 0.18, 0.97, P["br_space"], P["br_len"], 0.36, 0.03)
    brs += branches_on(trunk, 0.78, 0.98, (2.5, 4.0), (1.5, 3.0), 0.25, 0.03)
    twigs = []
    for br in brs:
        n_tw = rng.randint(*P["twigs"])
        for _ in range(n_tw):
            j = max(1, int(len(br["pts"]) * rng.uniform(0.35, 0.85)))
            j = min(j, len(br["pts"]) - 1)
            dd = _norm(br["pts"][j] - br["pts"][j - 1])
            tw = walk(br["pts"][j], _tilt(dd, math.radians(rng.uniform(25, 50)), rng.uniform(0, 6.3)), rng.uniform(0.6, 1.4),
                      max(0.01, br["rs"][j] * 0.6), 0.006, 0.45, 0.10, -0.01, 4, 3)
            twigs.append(tw)
    for lb in limbs:
        tube(mb, lb["pts"], lb["rs"], lb["sides"], bark)
    # clumps: limb tips + along the outer part of branches
    for lb in leaders + brs + twigs:
        clumps.append((lb["pts"][-1], rng.uniform(0.75, 1.0) if lb["level"] >= 2 else 1.1, 1.0))
        if lb["level"] == 2 and len(lb["pts"]) > 3:
            for _ in range(rng.randint(1, 2)):
                j = int(len(lb["pts"]) * rng.uniform(0.5, 0.85))
                clumps.append((lb["pts"][j], rng.uniform(0.55, 0.75), 0.6))
    for c, r, f in clumps:
        leaf_clump(mb, rng, c, r, int(rng.randint(*P["leaves"]) * f), leaf, L=(0.2, 0.32), Wd=(0.04, 0.065))
    PROP_MBS[name] = mb
    # collision: trunk rings up to 3 m, ~1.2 m pieces
    pts = trunk["pts"]
    rings = []
    for i, p in enumerate(pts):
        if p[2] <= 3.05:
            rings.append((p, trunk["rs"][i]))
    k = 0
    while k < len(rings) - 1:
        grp = rings[k:k + 3]
        hp = []
        for p, r in grp:
            for a in range(8):
                ang = 2 * math.pi * a / 8
                hp.append((p[0] + r * math.cos(ang), p[1] + r * math.sin(ang), max(0.0, p[2])))
        hull_add(name, hp)
        k += 2
    crown = max(math.hypot(c[0], c[1]) + r for c, r, _ in clumps)
    PROP_INFO[name] = dict(height=round(max(c[2] for c, _, _ in clumps) + 0.3, 2), crown_r=round(crown, 2), trunk_r=round(P["r0"] * 1.55, 2))


GUMS = {
    "gum_01": dict(H=28.0, lean=4, fork=0.55, r0=0.36, leaders=2, fork_ang=(12, 22), refork=0.5, br_space=(1.1, 1.9), br_len=(2.2, 4.6),
                   br_ang=(32, 55), twigs=(2, 3), leaves=(52, 72), bark="qh_bark_pale", leaf="qh_leaf__5b6a50"),
    "gum_02": dict(H=22.0, lean=10, fork=0.45, r0=0.32, leaders=3, fork_ang=(16, 30), refork=0.3, br_space=(1.2, 2.0), br_len=(2.0, 4.2),
                   br_ang=(35, 60), twigs=(2, 3), leaves=(52, 72), bark="qh_bark_pale__d6d0c2", leaf="qh_leaf__4f5d48"),
    "gum_03": dict(H=30.0, lean=3, fork=0.62, r0=0.40, leaders=2, fork_ang=(10, 20), refork=0.6, br_space=(1.1, 1.9), br_len=(2.2, 4.8),
                   br_ang=(30, 52), twigs=(2, 3), leaves=(52, 72), bark="qh_bark_pale__ddd7ca", leaf="qh_leaf__66705a"),
    "gum_04": dict(H=18.0, lean=7, fork=0.38, r0=0.28, leaders=2, fork_ang=(20, 34), refork=0.5, br_space=(1.0, 1.7), br_len=(1.8, 3.8),
                   br_ang=(35, 62), twigs=(2, 3), leaves=(52, 72), bark="qh_bark_pale__c2b9a6", leaf="qh_leaf__5b6a50"),
    "gum_05": dict(H=25.0, lean=8, fork=0.50, r0=0.34, leaders=2, fork_ang=(14, 26), refork=0.4, br_space=(1.1, 1.9), br_len=(2.0, 4.4),
                   br_ang=(32, 58), twigs=(2, 3), leaves=(52, 72), bark="qh_bark_pale", leaf="qh_leaf__4f5d48"),
    "gum_06": dict(H=15.0, lean=5, fork=0.50, r0=0.22, leaders=2, fork_ang=(10, 22), refork=0.3, br_space=(0.8, 1.4), br_len=(1.6, 3.2),
                   br_ang=(35, 62), twigs=(2, 3), leaves=(52, 72), bark="qh_bark_pale__d6d0c2", leaf="qh_leaf__66705a"),
}

SCRUBS = {
    "scrub_01": dict(h=0.9, w=1.0, stems=8, leaves=(20, 28), fill=10, leaf="qh_leaf__4a5240"),
    "scrub_02": dict(h=1.45, w=0.95, stems=9, leaves=(26, 34), fill=18, leaf="qh_leaf__3f4a35"),
    "scrub_03": dict(h=0.6, w=1.3, stems=8, leaves=(20, 28), fill=10, leaf="qh_leaf__55604a"),
}


def make_scrub(name, P, seed):
    """Low twiggy bush: stems from the base with side twigs, small blade leaves in clumps along them and through the crown."""
    rng = random.Random(seed)
    mb = MB(name, ue=False, merge=False)
    stem = "qh_bark_pale__5e5446"
    h, w = P["h"], P["w"]
    LL, WW = (0.06, 0.11), (0.016, 0.026)
    for k in range(P["stems"]):
        az = 2 * math.pi * k / P["stems"] + rng.uniform(-0.3, 0.3)
        el = math.radians(rng.uniform(35, 78))
        L = h * rng.uniform(0.8, 1.05) / math.sin(el)
        d = _norm(np.array([math.cos(az) * math.cos(el) * (w / h) * 0.9, math.sin(az) * math.cos(el) * (w / h) * 0.9, math.sin(el)]))
        pts = [np.array([rng.uniform(-0.05, 0.05), rng.uniform(-0.05, 0.05), -0.03])]
        for i in range(4):
            d = _norm(d + np.array([rng.gauss(0, .12), rng.gauss(0, .12), 0.04]))
            pts.append(pts[-1] + d * L / 4)
        tube(mb, pts, [0.016, 0.013, 0.010, 0.007, 0.004], 4, stem)
        for j, rr in ((2, 0.16), (3, 0.2), (4, 0.24)):
            leaf_clump(mb, rng, pts[j], rr, rng.randint(*P["leaves"]), P["leaf"], L=LL, Wd=WW, hang=0.3, flat=0.8)
        for _ in range(2):
            j = rng.randint(2, 3)
            dd = _tilt(_norm(pts[j] - pts[j - 1]), math.radians(rng.uniform(30, 55)), rng.uniform(0, 6.3))
            tw = [pts[j], pts[j] + dd * L * 0.18, pts[j] + dd * L * 0.33 + np.array([0, 0, 0.03])]
            tube(mb, tw, [0.007, 0.005, 0.003], 3, stem)
            leaf_clump(mb, rng, tw[-1], 0.15, rng.randint(*P["leaves"]) * 2 // 3, P["leaf"], L=LL, Wd=WW, hang=0.3, flat=0.8)
    for k in range(P["fill"]):
        a = rng.uniform(0, 2 * math.pi)
        r_ = rng.uniform(0.0, 0.34) * w
        c = (math.cos(a) * r_, math.sin(a) * r_, h * rng.uniform(0.3, 0.85))
        leaf_clump(mb, rng, c, 0.2, rng.randint(*P["leaves"]), P["leaf"], L=LL, Wd=WW, hang=0.3, flat=0.8)
    zmax = max(v[2] for v in mb.V)
    k = h / zmax
    mb.V = [(v[0] * k, v[1] * k, v[2] * k) for v in mb.V]
    PROP_MBS[name] = mb
    PROP_INFO[name] = dict(height=h, crown_r=round(max(math.hypot(v[0], v[1]) for v in mb.V), 2))


def build_props():
    make_bin("bin_red", "qh_plastic__8a1a14")
    make_bin("bin_yellow", "qh_plastic__b8a21c")
    make_letterbox_a("letterbox_a")
    make_letterbox_b("letterbox_b")
    make_car("car_hatch")
    for i, (nm, P) in enumerate(GUMS.items()):
        make_gum(nm, P, SEED + 100 + i)
    for i, (nm, P) in enumerate(SCRUBS.items()):
        make_scrub(nm, P, SEED + 200 + i)
    for nm in ("bin_red", "bin_yellow"):
        PROP_INFO[nm] = dict(height=1.07, crown_r=0.47)
    PROP_INFO["letterbox_a"] = dict(height=1.22, crown_r=0.24)
    PROP_INFO["letterbox_b"] = dict(height=1.15, crown_r=0.33)
    PROP_INFO["car_hatch"] = dict(height=1.47, crown_r=2.2)
    for nm, mb in PROP_MBS.items():
        PROP_INFO[nm]["tris"] = mb.tris()
    log("props", {k: v["tris"] for k, v in PROP_INFO.items()})


# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
# LAYOUT
# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
PLACE = []


def place(variant, x, y, z, yaw, scale=1.0, note=None):
    e = dict(variant=variant, x=round(float(x), 1), y=round(float(y), 1), z=round(float(z), 1), yaw=round(float(yaw) % 360.0, 1),
             scale=round(float(scale), 3))
    if note:
        e["note"] = note
    PLACE.append(e)
    return e


TREE_REGIONS = [
    (-6500.0, -4500.0, -1550.0, 4100.0), (-6500.0, 5400.0, -1550.0, 9500.0), (-6500.0, 4100.0, -5800.0, 5400.0),
    (2450.0, -4500.0, 7500.0, 4100.0), (2450.0, 5400.0, 7500.0, 9500.0), (-1550.0, -4500.0, 2450.0, -750.0),
    (-1550.0, 8500.0, 2450.0, 9500.0),
]
ASPH_END_RECT = (ROAD_X0, 4430.0, HB_X0, 5070.0)


def tree_ok(x, y, margin_lot=150.0):
    if not any(r[0] <= x <= r[2] and r[1] <= y <= r[3] for r in TREE_REGIONS):
        return False
    for L in LOTS.values():
        if d_rect(x, y, L["rect"]) < margin_lot:
            return False
    if d_rect(x, y, (ROAD_X0, 4100.0, 7600.0, 5450.0)) <= 0.0:
        return False
    if d_rect(x, y, ASPH_END_RECT) < 250.0:
        return False
    if pole_dist(x, y) < 300.0 or path_dist(x, y) < 250.0:
        return False
    return True


def layout_trees(zfun):
    rng = random.Random(SEED + 300)
    areas = [(r[2] - r[0]) * (r[3] - r[1]) for r in TREE_REGIONS]
    tot = sum(areas)
    pts, rad = [], []
    tries = 0
    names = list(GUMS)
    weights = [1.0, 1.0, 0.8, 0.9, 1.0, 0.7]
    while tries < 60000 and len(pts) < 285:
        tries += 1
        a = rng.random() * tot
        k = 0
        while a > areas[k]:
            a -= areas[k]
            k += 1
        r = TREE_REGIONS[k]
        x, y = rng.uniform(r[0], r[2]), rng.uniform(r[1], r[3])
        if not tree_ok(x, y):
            continue
        rr = rng.uniform(250.0, 420.0)
        if pts:
            P = np.array(pts)
            dd = np.hypot(P[:, 0] - x, P[:, 1] - y)
            if np.any(dd < np.array(rad) + rr):
                continue
        var = rng.choices(names, weights)[0]
        sc = rng.uniform(0.86, 1.14)
        crown = PROP_INFO[var]["crown_r"] * 100.0 * sc
        if d_rect(x, y, OUR_LOT) < crown + 50.0:
            continue
        pts.append((x, y))
        rad.append(rr)
        place(var, x, y, float(zfun(x, y)) - 8.0, rng.uniform(0, 360), sc)
    return len(pts), tries


def layout_scrub(zfun):
    rng = random.Random(SEED + 400)
    trees = np.array([(p["x"], p["y"]) for p in PLACE if p["variant"].startswith("gum")])
    names = list(SCRUBS)
    n = 0
    centres = 0
    tries = 0
    while centres < 70 and tries < 20000:
        tries += 1
        r = rng.choice(TREE_REGIONS)
        cx, cy = rng.uniform(r[0], r[2]), rng.uniform(r[1], r[3])
        if not tree_ok(cx, cy, 120.0):
            continue
        centres += 1
        for _ in range(rng.randint(1, 4)):
            x, y = cx + rng.uniform(-180, 180), cy + rng.uniform(-180, 180)
            if not tree_ok(x, y, 100.0):
                continue
            if len(trees) and np.min(np.hypot(trees[:, 0] - x, trees[:, 1] - y)) < 110.0:
                continue
            place(rng.choice(names), x, y, float(zfun(x, y)) - 3.0, rng.uniform(0, 360), rng.uniform(0.75, 1.25))
            n += 1
    # the road end: bush beyond the ragged asphalt
    for _ in range(14):
        for _t in range(50):
            x = rng.uniform(-6450.0, -5350.0)
            y = rng.uniform(4250.0, 5250.0)
            if float(d_rect(x, y, ROAD_RECT)) < 110.0:
                continue
            if HB_X0 - 50 < x and NEAR_FRONT - 50 < y < FAR_FRONT + 50:
                continue
            if pole_dist(x, y) < 150 or path_dist(x, y) < 200:
                continue
            place(rng.choice(names), x, y, float(zfun(x, y)) - 3.0, rng.uniform(0, 360), rng.uniform(0.8, 1.3), note="road end")
            n += 1
            break
    return n


def layout_lot_props(zray):
    rng = random.Random(SEED + 500)
    out = {}
    for lid, L in LOTS.items():
        info = LOT_INFO[lid]
        lf, F, ex = info["lf"], info["F"], info["ex"]
        yaw_street = 90.0 if L["side"] == "near" else -90.0
        # letterbox: beside the path, lawn side, 35 cm inside the lot
        pu0, pu1, _ = ex["path"]
        ua, ub = sorted([F.lot_uv(pu0, 0)[0], F.lot_uv(pu1, 0)[0]])
        dr = info["drive"]
        du = sorted([(dr[0] - lf["ax"]) * lf["sx"] / 100.0, (dr[2] - lf["ax"]) * lf["sx"] / 100.0])
        cand = [ua - 0.45, ub + 0.45]
        u_lb = next((u for u in cand if not (du[0] - 0.4 < u < du[1] + 0.4) and 0.5 < u < lf["W"] - 0.5), cand[0])
        x, y = lot_xy(lf, u_lb, 0.40 if not L["front_wall"] else 0.24)
        var = "letterbox_b" if L["front_wall"] or lid in ("E1", "A3") else "letterbox_a"
        place(var, x, y, zray(x, y), yaw_street, 1.0, note=f"{lid} letterbox")
        # shrubs in the beds
        for r in info["beds"]:
            k = 2 if (r[2] - r[0]) * (r[3] - r[1]) < 3e4 else 3
            for i in range(k):
                fx = (i + 0.5) / k
                if (r[2] - r[0]) > (r[3] - r[1]):
                    x, y = r[0] + (r[2] - r[0]) * fx, (r[1] + r[3]) / 2
                else:
                    x, y = (r[0] + r[2]) / 2, r[1] + (r[3] - r[1]) * fx
                place(rng.choice(list(SCRUBS)), x + rng.uniform(-15, 15), y + rng.uniform(-15, 15), zray(x, y) - 1.0,
                      rng.uniform(0, 360), rng.uniform(0.5, 0.7), note=f"{lid} garden bed")
        out[lid] = dict(drive=dr)
    # bins on the nature strip near the kerb: W1, E1, A2, ours
    def strip_bins(lid, x0, x1, side, note):
        yb = 4365.0 if side == "near" else 5135.0
        yaw = 90.0 if side == "near" else -90.0
        for cand in ((x0 - 60.0, x0 - 125.0), (x1 + 60.0, x1 + 125.0)):
            if all(pole_dist(cx, yb) >= 100.0 + 47.0 for cx in cand):
                place("bin_red", cand[0], yb, zray(cand[0], yb), yaw, 1.0, note=note)
                place("bin_yellow", cand[1], yb, zray(cand[1], yb), yaw, 1.0, note=note)
                return
        raise RuntimeError(f"no bin spot for {lid}")
    for lid in ("W1", "E1", "A2"):
        d = out[lid]["drive"]
        strip_bins(lid, d[0], d[2], LOTS[lid]["side"], f"{lid} bins (strip)")
    # ours: just west of our crossover, clear of the creature's walk at X 250 (capsule r 25)
    for x, v in ((318.0, "bin_red"), (402.0, "bin_yellow")):
        place(v, x, 4365.0, zray(x, 4365.0), 90.0, 1.0, note="our bins (strip)")
    # A1 / A3: in the side yard against the side fence, in front of the wing fence
    for lid in ("A1", "A3"):
        info = LOT_INFO[lid]
        lf, F = info["lf"], info["F"]
        u_lo, u_hi = LOTS[lid]["hu_off"], LOTS[lid]["hu_off"] + info["W"]
        Wl = lf["W"]
        gap_l, gap_r = u_lo, Wl - u_hi
        vw = LOTS[lid]["setback"] + info["ex"]["wing"]
        if gap_l >= gap_r:
            u = gap_l / 2.0
        else:
            u = u_hi + gap_r / 2.0
        for k, v in enumerate(("bin_red", "bin_yellow")):
            x, y = lot_xy(lf, u, vw - 0.55 - 0.92 * k)
            place(v, x, y, zray(x, y), -90.0, 1.0, note=f"{lid} bins (side fence)")
    # the car in E1's drive, nose to the street
    info = LOT_INFO["E1"]
    dr = info["drive"]
    gy = info["F"].p(0, info["ex"]["garage"][2], 0)[1]
    cx = dr[0] + 30.0 + 90.0
    cy = gy + 60.0 + 205.0
    place("car_hatch", cx, cy, zray(cx, cy), 90.0, 1.0, note="E1 drive")


# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
# CHECKS
# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
def bvh_of(mbs):
    V, Fs = [], []
    for mb in mbs:
        o = len(V)
        V.extend(mb.V)
        Fs.extend(tuple(o + i for i in f) for f in mb.F)
    return BVHTree.FromPolygons([Vector(v) for v in V], Fs, all_triangles=False)


def run_checks(ground_bvh, block_bvh):
    rep = {}
    # 1. our lot
    bad = []
    for mb, kind in STATIC_MBS:
        V = mb.np_verts()
        m = in_rect(V[:, 0], V[:, 1], OUR_LOT, tol=0.5)
        if m.any():
            bad.append(dict(object=mb.name, vertices=int(m.sum())))
    bad_p = [dict(variant=p["variant"], x=p["x"], y=p["y"]) for p in PLACE if not p["variant"].startswith("gum")
             and float(d_rect(p["x"], p["y"], OUR_LOT)) < PROP_INFO[p["variant"]]["crown_r"] * 100 * p["scale"] * 0.7]
    crown_over = []
    for p in PLACE:
        if p["variant"].startswith("gum"):
            cr = PROP_INFO[p["variant"]]["crown_r"] * 100 * p["scale"]
            d = float(d_rect(p["x"], p["y"], OUR_LOT))
            if d < cr:
                crown_over.append(dict(variant=p["variant"], x=p["x"], y=p["y"], overhang_cm=round(cr - d, 1)))
    names_static = {mb.name for mb, _ in STATIC_MBS}
    bad_u = []
    for nm, hl in HULLS.items():
        if nm in names_static:
            for k, pts in enumerate(hl):
                P_ = np.array(pts)
                if in_rect(P_[:, 0], P_[:, 1], OUR_LOT, tol=0.5).any():
                    bad_u.append(f"UCX_{nm}_{k:02d}")
    rep["ourLot"] = dict(rect=list(OUR_LOT), staticObjectsInside=bad, ucxInside=bad_u, propsInside=bad_p, gumCrownsOverhanging=crown_over,
                         ok=not bad and not bad_u and not bad_p and not crown_over)
    # 2. road: only road surfaces on the road
    road_bad = []
    for mb, kind in STATIC_MBS:
        if mb.name.startswith(("road_", "probe_")) or kind == "ground":
            continue
        V = mb.np_verts()
        m = in_rect(V[:, 0], V[:, 1], ROAD_RECT, tol=0.5)
        if m.any():
            road_bad.append(dict(object=mb.name, vertices=int(m.sum())))
    ground_on_road = []
    for mb, kind in STATIC_MBS:
        if kind == "ground":
            V = mb.np_verts()
            m = in_rect(V[:, 0], V[:, 1], (HB_X0 + 0.5, ROAD_RECT[1], ROAD_RECT[2], ROAD_RECT[3]), tol=0.5)
            if m.any():
                ground_on_road.append(mb.name)
    props_on_road = []
    for p in PLACE:
        r = PROP_INFO[p["variant"]]["trunk_r" if p["variant"].startswith("gum") else "crown_r"] * 100 * p["scale"]
        if p["variant"].startswith("car"):
            r = 210.0
        if float(d_rect(p["x"], p["y"], ROAD_RECT)) < r:
            props_on_road.append(dict(variant=p["variant"], x=p["x"], y=p["y"]))
    rep["road"] = dict(rect=list(ROAD_RECT), nonRoadStaticOnRoad=road_bad, groundInsideKerbedRoad=ground_on_road,
                       propsOnRoad=props_on_road, note="the probes and the ground under the ragged road end (X < -5300) are exempt",
                       ok=not road_bad and not props_on_road and not ground_on_road)
    # 3. poles
    pole_rows = []
    allok = True
    for (px, py) in POLES:
        near_props = []
        for p in PLACE:
            v = p["variant"]
            d = math.hypot(p["x"] - px, p["y"] - py)
            if v.startswith("gum"):
                if d < 300.0:
                    near_props.append(dict(variant=v, d=round(d, 1), need=300))
            else:
                r = PROP_INFO[v]["crown_r"] * 100 * p["scale"]
                if d < 100.0 + r:
                    near_props.append(dict(variant=v, d=round(d, 1), need=round(100 + r, 1)))
        near_static = []
        for mb, kind in STATIC_MBS:
            if kind in ("ground", "lawn", "road", "path", "lotsurf", "probe"):
                continue
            V = mb.np_verts()
            m = (np.hypot(V[:, 0] - px, V[:, 1] - py) < 100.0) & (V[:, 2] > -9.0)
            if m.any():
                near_static.append(mb.name)
        nearest_tree = min((math.hypot(p["x"] - px, p["y"] - py) for p in PLACE if p["variant"].startswith("gum")), default=None)
        ok = not near_props and not near_static
        allok &= ok
        pole_rows.append(dict(pole=[px, py], propsInside=near_props, staticInside1m=near_static,
                              nearestGumCm=round(nearest_tree, 1) if nearest_tree else None, ok=ok))
    rep["poles"] = dict(rule="no prop footprint within 1 m of a pole base, no gum within 3 m, no raised static geometry within 1 m",
                        poles=pole_rows, ok=allok)
    # 4. the creature's walk
    samples = []
    for i in range(len(PATH) - 1):
        (ax, ay), (bx, by) = PATH[i], PATH[i + 1]
        n = int(math.ceil(math.hypot(bx - ax, by - ay) / 10.0))
        for k in range(n + (1 if i == len(PATH) - 2 else 0)):
            t = k / n
            samples.append((ax + (bx - ax) * t, ay + (by - ay) * t))
    zs = []
    miss = 0
    for x, y in samples:
        hit = ground_bvh.ray_cast(Vector((x, y, 400.0)), Vector((0, 0, -1)), 1000.0)
        if hit[0] is None:
            miss += 1
            zs.append(float("nan"))
        else:
            zs.append(hit[0].z)
    zs = np.array(zs)
    steps = np.abs(np.diff(zs))
    slope = []
    for i in range(len(zs) - 3):
        slope.append(abs(zs[i + 3] - zs[i]) / 30.0)
    min_clear = 1e9
    worst = None
    for (x, y), z in zip(samples, zs):
        for hz in (20.0, 100.0, 180.0):
            loc, nrm, idx, dist = block_bvh.find_nearest(Vector((x, y, z + hz)), 200.0)
            if loc is not None and dist < min_clear:
                min_clear, worst = dist, (round(x, 1), round(y, 1), round(z + hz, 1))
    prop_clear = 1e9
    prop_worst = None
    S = np.array(samples)
    for p in PLACE:
        v = p["variant"]
        if v.startswith("gum"):
            r = PROP_INFO[v]["trunk_r"] * 100 * p["scale"]
        elif v.startswith("scrub"):
            r = PROP_INFO[v]["crown_r"] * 100 * p["scale"]
        elif v == "car_hatch":
            r = 215.0
        elif v.startswith("bin"):
            r = 0.0
        else:
            r = PROP_INFO[v]["crown_r"] * 100 * p["scale"]
        if v.startswith("bin"):
            # oriented footprint (front faces yaw): 0.84 m deep (with handle) x 0.62 m wide
            c, s = math.cos(math.radians(p["yaw"])), math.sin(math.radians(p["yaw"]))
            lx = (S[:, 0] - p["x"]) * c + (S[:, 1] - p["y"]) * s
            ly = -(S[:, 0] - p["x"]) * s + (S[:, 1] - p["y"]) * c
            dx = np.maximum(np.maximum(-44.0 - lx, 0), lx - 40.0)
            dy = np.maximum(np.maximum(-31.0 - ly, 0), ly - 31.0)
            d = float(np.min(np.hypot(dx, dy)))
        else:
            d = float(np.min(np.hypot(S[:, 0] - p["x"], S[:, 1] - p["y"])) - r)
        if d < prop_clear:
            prop_clear, prop_worst = d, dict(variant=v, x=p["x"], y=p["y"])
    rep["creaturePath"] = dict(
        path=[list(p) for p in PATH], samples=len(samples), rayMisses=miss,
        surfaceZ=dict(min=round(float(np.nanmin(zs)), 2), max=round(float(np.nanmax(zs)), 2)),
        maxStepCmPer10cm=round(float(np.nanmax(steps)), 2), maxSlopeOver30cm=round(float(np.nanmax(slope)), 3),
        minClearanceToBlockingStaticCm=round(min_clear, 1) if min_clear < 1e8 else ">200 (nothing within the 2 m search)", at=worst,
        minClearanceToPropCm=round(prop_clear, 1), nearestProp=prop_worst,
        rule="capsule r 25 cm: clearance > 35 cm; no step > 12 cm",
        ok=(miss == 0 and float(np.nanmax(steps)) <= 12.0 and (min_clear > 35.0) and prop_clear > 35.0))
    return rep


# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
# EXPORT
# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
def export_fbx(path, obs):
    for o in bpy.context.scene.objects:
        o.select_set(False)
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0] if obs else None
    bpy.ops.export_scene.fbx(filepath=str(path), use_selection=True, object_types={"MESH"}, apply_unit_scale=True, global_scale=1.0,
                             axis_forward="-Z", axis_up="Y", use_mesh_modifiers=True, mesh_smooth_type="FACE", add_leaf_bones=False,
                             bake_space_transform=False, use_custom_props=False, path_mode="AUTO", embed_textures=False)


def tri_count(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def fbx_check():
    """Re-import both FBX files into an emptied scene: probe positions, UCX pairing / convexity, UVs, materials, transforms."""
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)
    import re
    res = {}
    for fx in ("street_static.fbx", "street_props.fbx"):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.fbx(filepath=str(OUT / fx))
        obs = [o for o in set(bpy.data.objects) - before]
        meshes = {o.name: o for o in obs if o.type == "MESH"}
        render = {n for n in meshes if not n.startswith("UCX_")}
        ucx = [n for n in meshes if n.startswith("UCX_")]
        orphan = [u for u in ucx if not (re.match(r"UCX_(.+)_\d+$", u) and re.match(r"UCX_(.+)_\d+$", u).group(1) in render)]
        nonconvex = []
        for u in ucx:
            me = meshes[u].data
            bm = bmesh.new()
            bm.from_mesh(me)
            r = bmesh.ops.convex_hull(bm, input=bm.verts[:], use_existing_faces=False)
            inner = {v for v in r["geom_interior"] + r["geom_unused"] if isinstance(v, bmesh.types.BMVert)}
            if inner:
                nonconvex.append(u)
            bm.free()
        no_uv = sorted(n for n in render if not meshes[n].data.uv_layers)
        bad_mat = sorted({m.name for n in render for m in meshes[n].data.materials if m is not None and not m.name.startswith("qh_")})
        non_id = sorted(n for n, o in meshes.items() if any(abs(o.matrix_world[i][k] - (1.0 if i == k else 0.0)) > 1e-6
                                                             for i in range(4) for k in range(4)))
        tris = sum(sum(len(p.vertices) - 2 for p in meshes[n].data.polygons) for n in render)
        e = dict(renderMeshes=len(render), ucx=len(ucx), ucxWithoutRenderMesh=orphan, ucxNotConvex=nonconvex, meshesWithoutUV=no_uv,
                 nonQhMaterials=bad_mat, nonIdentityTransforms=non_id[:20], triangles=tris,
                 nonMeshObjects=sorted(o.name for o in obs if o.type != "MESH"))
        if fx == "street_static.fbx":
            pr = {}
            for name, (x, y, z) in PROBES.items():
                o = meshes.get(name)
                if o is None:
                    pr[name] = dict(found=False)
                    continue
                vs = [o.matrix_world @ v.co for v in o.data.vertices]
                c = sum(vs, Vector()) / len(vs)
                exp = Vector((x / 100.0, -y / 100.0, z / 100.0))
                pr[name] = dict(found=True, blenderAfterImport=[round(c.x, 4), round(c.y, 4), round(c.z, 4)], expectedBlender=list(exp),
                                ue=[round(c.x * 100, 1), round(-c.y * 100, 1), round(c.z * 100, 1)], errorMm=round((c - exp).length * 1000, 3))
            e["probes"] = pr
            ok_p = all(v.get("errorMm", 1e9) < 1.0 for v in pr.values())
        else:
            piv = {}
            for n in sorted(render):
                vs = [meshes[n].matrix_world @ v.co for v in meshes[n].data.vertices]
                mn = [min(v[i] for v in vs) for i in range(3)]
                mx = [max(v[i] for v in vs) for i in range(3)]
                base = [v for v in vs if v.z < -0.005] if n.startswith(("gum", "scrub")) else vs
                bmn = [min(v[i] for v in base) for i in range(2)]
                bmx = [max(v[i] for v in base) for i in range(2)]
                piv[n] = dict(minZ=round(mn[2], 3), maxZ=round(mx[2], 3), size=[round(mx[i] - mn[i], 3) for i in range(3)],
                              baseCentreXY=[round((bmn[0] + bmx[0]) / 2, 3), round((bmn[1] + bmx[1]) / 2, 3)])
            e["props"] = piv
            e["pivotRule"] = "pivot = base centre: gums / scrub: their trunk / stem bases (the only geometry below z 0) are centred on the origin, crowns may lean off it; others: bounding box centred, min z 0"
            ok_p = all(-0.35 < v["minZ"] < 0.01 and abs(v["baseCentreXY"][0]) < 0.15 and abs(v["baseCentreXY"][1]) < 0.15 for v in piv.values())
        e["ok"] = bool(ok_p and not orphan and not nonconvex and not no_uv and not bad_mat and not non_id and not e["nonMeshObjects"])
        res[fx] = e
        log("fbx check", fx, e["ok"], dict(render=len(render), ucx=len(ucx), tris=tris))
    return res


# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
# PREVIEW
# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
def bl_of(x, y, z):
    return Vector((x / 100.0, -y / 100.0, z / 100.0))


def preview(static_obs, prop_obs, ucx_obs):
    pc = coll("QH_preview")
    for o in ucx_obs:
        o.hide_render = True
    hf = Path(ARGS.house_fbx) if ARGS.house_fbx else OUT.parent / "House" / "house_static.fbx"
    if hf.exists():
        before = set(bpy.data.objects)
        bpy.ops.import_scene.fbx(filepath=str(hf))
        for o in set(bpy.data.objects) - before:
            if o.name.startswith("UCX_"):
                o.hide_render = True
        log("preview: imported", hf.name)
    for o in prop_obs:
        o.hide_render = True
    src = {o.name: o for o in prop_obs}
    for i, p in enumerate(PLACE):
        ob = bpy.data.objects.new(f"inst_{i:04d}", src[p["variant"]].data)
        ob.location = bl_of(p["x"], p["y"], p["z"])
        ob.rotation_euler = (0.0, 0.0, math.radians(-p["yaw"]))
        ob.scale = (p["scale"],) * 3
        pc.objects.link(ob)
    # stand-ins (preview only): poles and the creature's walk
    pm = MB("pv_poles")
    for x, y in POLES:
        pm.box(x - 6, y - 6, -13, x + 6, y + 6, 750, "qh_metal_painted__8c8c8c")
        pm.box(x - 6, y - 6, 740, x + 6, y + 200, 752, "qh_metal_painted__8c8c8c")
    for i in range(len(PATH) - 1):
        (ax, ay), (bx, by) = PATH[i], PATH[i + 1]
        L = math.hypot(bx - ax, by - ay)
        nx, ny = -(by - ay) / L * 4, (bx - ax) / L * 4
        pm.face([(ax + nx, ay + ny, -6), (bx + nx, by + ny, -6), (bx - nx, by - ny, -6), (ax - nx, ay - ny, -6)], "qh_plastic__ff2020", (0, 0, 1))
    build(pm, "QH_preview")
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sh = sc.display.shading
    sh.light = "STUDIO"
    sh.color_type = "MATERIAL"
    sh.show_cavity = True
    sh.cavity_type = "WORLD"
    sh.show_shadows = True
    try:
        sc.display.light_direction = (0.35, -0.4, 0.85)
    except Exception:
        pass
    if sc.world is None:
        sc.world = bpy.data.worlds.new("w")
    sc.world.color = (0.035, 0.045, 0.065)
    sc.render.film_transparent = False
    ext = "webp"
    try:
        sc.render.image_settings.file_format = "WEBP"
        sc.render.image_settings.quality = 85
    except Exception:
        sc.render.image_settings.file_format = "PNG"
        ext = "png"
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.exposure = 0.6
    pdir = OUT / "preview"
    pdir.mkdir(exist_ok=True)
    for old_img in list(pdir.glob("*.png")) + list(pdir.glob("*.webp")):
        old_img.unlink()
    # a lineup of the prop variants, far below the street (for the "props" view)
    ZL = -50000.0
    small = [n for n in PROP_MBS if not n.startswith("gum")]
    gums = [n for n in PROP_MBS if n.startswith("gum")]
    for k, nm in enumerate(small):
        ob = bpy.data.objects.new(f"lineup_{nm}", src[nm].data)
        ob.location = bl_of(-1300.0 + 300.0 * k + (150.0 if nm == "car_hatch" else 0.0), 0.0, ZL)
        ob.rotation_euler = (0.0, 0.0, math.radians(-60.0))
        pc.objects.link(ob)
    for k, nm in enumerate(gums):
        ob = bpy.data.objects.new(f"lineup_{nm}", src[nm].data)
        ob.location = bl_of(-3000.0 + 1200.0 * k, -2500.0, ZL)
        pc.objects.link(ob)
    xcur = 0.0
    gm = MB("pv_lineup_floor")
    gm.box(-5000, -5000, ZL - 10, 5000, 1500, ZL, "qh_concrete__5a5a58")
    build(gm, "QH_preview")
    all_views = {
        "kerb_view": ((-250.0, 5050.0, 165.0), (500.0, 3100.0, 340.0), 20.7, (1280, 720)),
        "overview": ((-2200.0, 15500.0, 5200.0), (400.0, 3400.0, -200.0), 26.0, (1280, 720)),
        "road_west": ((600.0, 4750.0, 175.0), (-4800.0, 4750.0, 450.0), 24.0, (1280, 720)),
        "topdown": ((500.0, 2500.0, 25000.0), (500.0, 2501.0, 0.0), 60.0, (1280, 1280)),
        "backyard": ((450.0, 200.0, 170.0), (450.0, -3000.0, 600.0), 22.0, (1280, 720)),
        "far_side": ((700.0, 4250.0, 170.0), (700.0, 6400.0, 450.0), 16.0, (1280, 720)),
        "e1_side": ((2900.0, 4600.0, 250.0), (1700.0, 3200.0, 300.0), 22.0, (1280, 720)),
        "road_end": ((-4300.0, 4750.0, 250.0), (-5800.0, 4750.0, 0.0), 22.0, (1280, 720)),
        "scrub_close": ((500.0, 520.0, ZL + 130.0), (500.0, 0.0, ZL + 50.0), 26.0, (1280, 720)),
        "props": ((0.0, 4500.0, ZL + 600.0), (0.0, -2500.0, ZL + 1500.0), 24.0, (1280, 720)),
        "props_low": ((200.0, 1500.0, ZL + 220.0), (200.0, 0.0, ZL + 60.0), 18.0, (1280, 720)),
    }
    views = [(v, *all_views[v]) for v in ARGS.views.split(",") if v in all_views]
    out = []
    for name, eye, at, lens, (rx, ry) in views:
        cd = bpy.data.cameras.new("cam_" + name)
        cd.lens = lens
        cd.sensor_width = 36.0
        cd.clip_start = 0.1
        cd.clip_end = 2000.0
        co = bpy.data.objects.new("cam_" + name, cd)
        pc.objects.link(co)
        e, a = bl_of(*eye), bl_of(*at)
        co.location = e
        co.rotation_euler = (a - e).to_track_quat("-Z", "Y").to_euler()
        sc.camera = co
        sc.render.resolution_x, sc.render.resolution_y = rx, ry
        sc.render.resolution_percentage = 100
        fp = pdir / f"{name}.{ext}"
        sc.render.filepath = str(fp)
        bpy.ops.render.render(write_still=True)
        out.append(fp.name)
        log("preview", fp.name)
    return out


# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
def main():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    xs, ys, X, Y, Z = build_soft_ground()
    build_road()
    rows = build_road_end(xs, ys, X, Y, Z)
    cross = build_lots()
    build_footpaths(cross)
    build_crossovers(cross)
    build_probes()
    log("static MBs", len(STATIC_MBS), "tris", sum(mb.tris() for mb, _ in STATIC_MBS))
    build_props()

    ground_bvh = bvh_of(GROUNDISH)
    block_bvh = bvh_of(BLOCKING)

    def zray(x, y):
        hit = ground_bvh.ray_cast(Vector((x, y, 500.0)), Vector((0, 0, -1)), 2000.0)
        return hit[0].z if hit[0] is not None else float(H(x, y))
    layout_lot_props(zray)
    n_trees, tries = layout_trees(lambda x, y: H(x, y))
    n_scrub = layout_scrub(lambda x, y: H(x, y))
    log("layout: gums", n_trees, f"({tries} tries)", "scrub", n_scrub, "placements", len(PLACE))
    checks = run_checks(ground_bvh, block_bvh)
    log("checks", {k: v["ok"] for k, v in checks.items()})

    # ── build Blender objects ──
    static_obs = [build(mb, "QH_static") for mb, _ in STATIC_MBS]
    prop_obs = [build(PROP_MBS[n], "QH_props", uv_offset=False) for n in PROP_MBS]
    ucx_static, ucx_props = [], []
    names_static = {mb.name for mb, _ in STATIC_MBS}
    bad_hulls = 0
    for nm, hl in HULLS.items():
        is_static = nm in names_static
        for k, pts in enumerate(hl):
            ho = make_hull(f"UCX_{nm}_{k:02d}", pts, "QH_static" if is_static else "QH_props", ue=is_static)
            if ho is None:
                bad_hulls += 1
                continue
            (ucx_static if is_static else ucx_props).append(ho)
    log("ucx", len(ucx_static), "static", len(ucx_props), "props", "degenerate", bad_hulls)
    bpy.context.view_layer.update()
    export_fbx(OUT / "street_static.fbx", static_obs + ucx_static)
    export_fbx(OUT / "street_props.fbx", prop_obs + ucx_props)
    log("exported")

    # ── json ──
    tri_static = {o.name: tri_count(o) for o in static_obs}
    tri_props = {o.name: tri_count(o) for o in prop_obs}
    groups = {}
    for nm, t in tri_static.items():
        g = nm.split("_")[0]
        groups[g] = groups.get(g, 0) + t
    counts = dict(gums=n_trees, scrub=n_scrub, bins=sum(p["variant"].startswith("bin") for p in PLACE),
                  letterboxes=sum(p["variant"].startswith("letterbox") for p in PLACE), cars=sum(p["variant"] == "car_hatch" for p in PLACE),
                  placements=len(PLACE), houses=len(HOUSES_JSON), staticObjects=len(static_obs), staticUCX=len(ucx_static),
                  propVariants=len(prop_obs), propUCX=len(ucx_props),
                  byVariant={v: sum(p["variant"] == v for p in PLACE) for v in PROP_MBS})
    triangles = dict(street_static=sum(tri_static.values()), street_static_byGroup=groups,
                     houses={nm: t for nm, t in tri_static.items() if nm.startswith("house_")},
                     street_props=sum(tri_props.values()), props=tri_props,
                     placedGumsAndScrub=sum(tri_props[p["variant"]] for p in PLACE))
    layout = {
        "units": "UE cm / deg",
        "frame": "UE X east, Y south, Z up; Blender world m = (X/100, -Y/100, Z/100); yaw 0 = prop front (+X) facing +X, +90 = facing +Y",
        "probes": {k: dict(ue=list(v), blender=[v[0] / 100.0, -v[1] / 100.0, v[2] / 100.0], fbx="street_static.fbx", size_cm=10)
                   for k, v in PROBES.items()},
        "props": PLACE,
        "propVariants": {k: dict(PROP_INFO[k], ucx=len(HULLS.get(k, []))) for k in PROP_MBS},
        "houses": HOUSES_JSON,
        "counts": counts,
        "triangles": triangles,
    }
    (OUT / "street_layout.json").write_text(json.dumps(layout, indent=1), encoding="utf-8")

    pv = []
    if not ARGS.no_preview:
        pv = preview(static_obs, prop_obs, ucx_static + ucx_props)

    fbxc = fbx_check()

    files = {}
    for p in sorted(OUT.rglob("*")):
        if p.is_file():
            files[str(p.relative_to(OUT))] = p.stat().st_size
    report = {
        "meta": dict(script=str(Path(__file__).resolve()), blender=bpy.app.version_string, seed=SEED),
        "triangles": dict(street_static_total=triangles["street_static"], street_props_total=triangles["street_props"],
                          perObject=tri_static, perVariant=tri_props, byGroup=groups),
        "materials": sorted({m for mb, _ in STATIC_MBS for m in mb.mats} | {m for mb in PROP_MBS.values() for m in mb.mats}),
        "checks": checks,
        "fbxRoundTrip": fbxc,
        "roadEndRows": [round(r, 1) for r in rows],
        "fenceLengthsCm": {k: v["fence_len"] for k, v in LOT_INFO.items()},
        "ucx": dict(static=len(ucx_static), props=len(ucx_props), degenerateSkipped=bad_hulls),
        "previews": pv,
        "files": files,
        "seconds": round(time.perf_counter() - T0, 1),
    }
    (OUT / "street-report.json").write_text(json.dumps(report, indent=1), encoding="utf-8")
    report["files"]["street-report.json"] = (OUT / "street-report.json").stat().st_size
    (OUT / "street-report.json").write_text(json.dumps(report, indent=1), encoding="utf-8")
    log("done", report["seconds"], "s")


main()
