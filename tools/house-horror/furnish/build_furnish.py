r"""build_furnish.py: furnish the QuietHours house (headless Blender 5.2) and build its six active hide spots.

Command line (one line; PowerShell or cmd):

    "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" -b --factory-startup --python "C:\Users\james\Documents\personal-projects\wigfield-portfolio\tools\house-horror\furnish\build_furnish.py" -- --manifest "C:\Users\james\Documents\Unreal Projects\QuietHours\SourceArt\House\game-manifest.json" --house "C:\Users\james\Documents\Unreal Projects\QuietHours\SourceArt\House\house_static.fbx" --out "C:\Users\james\Documents\Unreal Projects\QuietHours\SourceArt\Furnish"

    (add --no-preview to skip the Workbench renders)

Reads (never writes) game-manifest.json and house_static.fbx (the house is imported only as context: ceiling heights by
raycast, an intersection check against walls / stairs / balustrades / frames / ceilings, and the preview renders; it is
never re-exported).

Writes into --out:
  furnish_static.fbx    every piece of furniture, clutter, fixture and hide-spot robe / bed, world space, identity
                        transforms, metres (exported exactly like build_game.py), UCX_<mesh>_NN convex boxes alongside
  furnish_layout.json   hide spots (view / exit / check / use_at), downlights, lamps, fridge, fans, AC units, power
                        points, player start, every object (bounds UE cm, tris), the clearance checks
  furnish-report.json   triangles per room / total, every clearance check and its failures, run time
  preview/              Workbench renders: each room from a doorway at 165 cm eye height (with the house), plus a
                        top-down plan of each room

Frames: plan (x east, z south, metres) -> Blender world (x, -z, height) m -> UE cm (100 x, 100 z, 100 height).
Yaw (UE degrees): 0 = +X (east), 90 = +Y (plan south), 180 = west, 270 = north. Pitch > 0 looks up.
Deterministic: every random choice comes from random.Random(crc32(<object name>)); the FBX exporter's node UIDs (normally
Python's per-process salted hash()) and header time are pinned, so two runs give byte-identical outputs (bar run times).
No image textures, no downloads, no generated 3D: every mesh is built here from boxes, lathes, tubes and icospheres.
"""

from __future__ import annotations

import argparse
import json
import math
import random
import sys
import time
import zlib
from collections import deque
from contextlib import contextmanager
from pathlib import Path

T0 = time.perf_counter()


def log(*a):
    print(f"[furnish {time.perf_counter() - T0:6.1f}s]", *a, flush=True)


def parse():
    p = argparse.ArgumentParser(prog="build_furnish.py")
    p.add_argument("--manifest", required=True)
    p.add_argument("--house", required=True, help="house_static.fbx (context only, never re-exported)")
    p.add_argument("--out", required=True)
    p.add_argument("--no-preview", action="store_true")
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    return p.parse_args(argv)


ARGS = parse()

import bmesh  # noqa: E402
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

OUT = Path(ARGS.out)
M = json.loads(Path(ARGS.manifest).read_text(encoding="utf-8"))
ROOMS = {r["id"]: r for r in M["rooms"]}
OPEN = {o["id"]: o for o in M["openings"]}
HIDES_M = {h["id"]: h for h in M["hideSpots"]}
LEVEL_FLOOR = {lv["id"]: lv["elevation"] for lv in M["meta"]["levels"]}

FURNISHED = ["james-dungeon", "james-bedroom", "foyer", "passage-ff", "library-hallway", "upstairs-living", "master-bedroom",
             "spare-bedroom", "dresser"]
ACTIVE_HIDES = ["james-bedroom__robe", "james-bedroom__bed", "spare-bedroom__robe", "master-bedroom__bed", "dresser__robe",
                "james-dungeon__cupboard"]


def r1(v):
    return round(float(v), 1)


def r3(v):
    return round(float(v), 3)


def ue(p):
    """Blender world (m) -> UE (cm)."""
    return [r1(100 * p[0]), r1(-100 * p[1]), r1(100 * p[2])]


def ue_plan(x, z, h):
    """plan (x, z) + absolute height (m) -> UE (cm)."""
    return [r1(100 * x), r1(100 * z), r1(100 * h)]


# ── materials ───────────────────────────────────────────────────────────────────────────────────────────────
BASE = {
    "qh_fabric": "6e737a", "qh_wood": "8a6a4a", "qh_linen": "e6e1d6", "qh_rug": "8c7b6a", "qh_metal_painted": "2b2d30",
    "qh_plastic": "8f9296", "qh_white_plastic": "f2f2ef", "qh_black_plastic": "18181a", "qh_mirror": "4a4d52",
    "qh_paper": "d8d2c4", "qh_leaf": "4b6a38", "qh_ceramic": "e9e6df", "qh_lampshade": "efe5cf", "qh_screen": "0c0d10",
    "qh_timber_floor": "a7774f", "qh_plaster": "f1eee8",
}
ROUGH = {"qh_metal_painted": 0.45, "qh_mirror": 0.08, "qh_screen": 0.12, "qh_ceramic": 0.3, "qh_plastic": 0.45,
         "qh_white_plastic": 0.4, "qh_black_plastic": 0.4, "qh_wood": 0.55, "qh_paper": 0.8}
MATS = {}


def _lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def MAT(base, tint=None):
    assert base in BASE, base
    name = base if tint is None else f"{base}__{tint.lower()}"
    m = MATS.get(name)
    if m is not None:
        return m
    m = bpy.data.materials.new(name)
    assert m.name == name, (m.name, name)
    hx = tint or BASE[base]
    lin = tuple(_lin(int(hx[i:i + 2], 16) / 255.0) for i in (0, 2, 4))
    m.diffuse_color = (*lin, 1.0)
    m.roughness = ROUGH.get(base, 0.65)
    if m.node_tree is None:   # Blender 5 materials come with a node tree; older ones need use_nodes
        try:
            m.use_nodes = True
        except Exception:
            pass
    if m.node_tree is not None:
        for n in m.node_tree.nodes:
            if n.type == "BSDF_PRINCIPLED":
                n.inputs["Base Color"].default_value = (*lin, 1.0)
                n.inputs["Roughness"].default_value = m.roughness
    MATS[name] = m
    return m


# ── matrices ────────────────────────────────────────────────────────────────────────────────────────────────
def T(x, y, z):
    return Matrix.Translation((x, y, z))


def RZ(d):
    return Matrix.Rotation(math.radians(d), 4, "Z")


def RX(d):
    return Matrix.Rotation(math.radians(d), 4, "X")


def RY(d):
    return Matrix.Rotation(math.radians(d), 4, "Y")


def frame(x, z, yaw, h):
    """Local furniture frame -> Blender world. Local +y = the item's FRONT, facing UE yaw `yaw` (0 east, 90 south);
    local +x = its right (as seen standing behind it, facing the front); origin at plan (x, z), height h."""
    a = math.radians(yaw)
    fx, fy = math.cos(a), -math.sin(a)          # front in Blender
    rx, ry = fy, -fx                             # right in Blender
    return Matrix(((rx, fx, 0.0, x), (ry, fy, 0.0, -z), (0.0, 0.0, 1.0, h), (0.0, 0.0, 0.0, 1.0)))


# ── mesh builder ────────────────────────────────────────────────────────────────────────────────────────────
class Geo:
    def __init__(self):
        self.v, self.f, self.fm, self.fs, self.mats = [], [], [], [], []
        self.stack = [Matrix.Identity(4)]

    @property
    def M(self):
        return self.stack[-1]

    @contextmanager
    def at(self, m):
        self.stack.append(self.stack[-1] @ m)
        try:
            yield self
        finally:
            self.stack.pop()

    def W(self, p):
        return self.M @ Vector(p)

    def _mi(self, mat):
        for i, m in enumerate(self.mats):
            if m is mat:
                return i
        self.mats.append(mat)
        return len(self.mats) - 1

    def addv(self, pts):
        b = len(self.v)
        Mx = self.M
        self.v.extend(Mx @ Vector(p) for p in pts)
        return b

    def face(self, idx, mat, smooth=False):
        self.f.append(tuple(idx))
        self.fm.append(self._mi(mat))
        self.fs.append(bool(smooth))

    def box(self, mn, mx, mat):
        x0, y0, z0 = (min(a, b) for a, b in zip(mn, mx))
        x1, y1, z1 = (max(a, b) for a, b in zip(mn, mx))
        b = self.addv([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)])
        for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (3, 0, 4, 7), (1, 2, 6, 5)):
            self.face([b + i for i in f], mat)

    def box8(self, c, mat):
        """Hexahedron from 8 local corners: x0y0z0, x1y0z0, x1y1z0, x0y1z0, then the same 4 at the top."""
        b = self.addv(c)
        for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (3, 0, 4, 7), (1, 2, 6, 5)):
            self.face([b + i for i in f], mat)

    def cbox(self, c, s, mat):
        self.box((c[0] - s[0] / 2, c[1] - s[1] / 2, c[2] - s[2] / 2), (c[0] + s[0] / 2, c[1] + s[1] / 2, c[2] + s[2] / 2), mat)

    def poly(self, pts, mat, normal):
        """One polygon (local points), flipped to agree with `normal` (local)."""
        pts = [Vector(p) for p in pts]
        n = Vector((0.0, 0.0, 0.0))
        for i in range(len(pts)):
            a, c = pts[i], pts[(i + 1) % len(pts)]
            n.x += (a.y - c.y) * (a.z + c.z)
            n.y += (a.z - c.z) * (a.x + c.x)
            n.z += (a.x - c.x) * (a.y + c.y)
        if n.dot(Vector(normal)) < 0:
            pts.reverse()
        b = self.addv(pts)
        self.face(range(b, b + len(pts)), mat)

    def lathe(self, prof, mat, n=20, closed=False, smooth=True, center=(0, 0, 0)):
        """Surface of revolution about local +z. prof = [(r, z), ...] traversed counter-clockwise in the (r, z) plane
        (so normals face out); points with r == 0 are poles."""
        cx, cy, cz = center
        rings = []
        for r, z in prof:
            if r < 1e-7:
                rings.append(("p", self.addv([(cx, cy, cz + z)])))
            else:
                rings.append(("r", self.addv([(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n), cz + z) for i in range(n)])))
        pairs = list(zip(rings[:-1], rings[1:]))
        if closed:
            pairs.append((rings[-1], rings[0]))
        for (ka, a), (kb, b) in pairs:
            for i in range(n):
                j = (i + 1) % n
                if ka == "r" and kb == "r":
                    self.face((a + i, a + j, b + j, b + i), mat, smooth)
                elif ka == "p" and kb == "r":
                    self.face((a, b + j, b + i), mat, smooth)
                elif ka == "r" and kb == "p":
                    self.face((a + i, a + j, b), mat, smooth)

    def cyl(self, base, r, h, mat, n=16, r_top=None, smooth=True):
        rt = r if r_top is None else r_top
        self.lathe([(0.0, 0.0), (r, 0.0), (rt, h), (0.0, h)], mat, n=n, smooth=smooth, center=base)

    def sphere(self, c, r, mat, n=12, rings=7):
        prof = [(r * math.sin(math.pi * k / rings), -r * math.cos(math.pi * k / rings)) for k in range(rings + 1)]
        prof[0] = (0.0, -r)
        prof[-1] = (0.0, r)
        self.lathe(prof, mat, n=n, center=c)

    def tube(self, path, r, mat, n=8, cap=True, smooth=True):
        path = [Vector(p) for p in path]
        rs = r if isinstance(r, (list, tuple)) else [r] * len(path)
        rings, prev = [], None
        for i, p in enumerate(path):
            if i == 0:
                t = (path[1] - path[0]).normalized()
            elif i == len(path) - 1:
                t = (path[-1] - path[-2]).normalized()
            else:
                t = ((path[i + 1] - path[i]).normalized() + (path[i] - path[i - 1]).normalized()).normalized()
            if prev is None:
                ref = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
                nv = t.cross(ref).normalized()
            else:
                nv = (prev - t * prev.dot(t)).normalized()
            bv = t.cross(nv).normalized()
            prev = nv
            rings.append(self.addv([p + (nv * math.cos(2 * math.pi * k / n) + bv * math.sin(2 * math.pi * k / n)) * rs[i] for k in range(n)]))
        for k in range(len(rings) - 1):
            a, b = rings[k], rings[k + 1]
            for i in range(n):
                j = (i + 1) % n
                self.face((a + i, a + j, b + j, b + i), mat, smooth)
        if cap:
            self.face([rings[0] + i for i in reversed(range(n))], mat)
            self.face([rings[-1] + i for i in range(n)], mat)

    def soft(self, c, radii, mat, ex=0.35, ez=0.55, subdiv=3, zmin=None, seed=None, wob=0.0):
        """A soft rounded box (super-ellipsoid from an icosphere): cushions, pillows, shoes, beanbags, leaves."""
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
        rng = random.Random(seed) if seed is not None else None
        pts = []
        for v in bm.verts:
            d = v.co.normalized()
            k = 1.0 + (wob * (rng.random() - 0.5) if rng else 0.0)
            x = math.copysign(abs(d.x) ** ex, d.x) * radii[0] * k
            y = math.copysign(abs(d.y) ** ex, d.y) * radii[1] * k
            z = math.copysign(abs(d.z) ** ez, d.z) * radii[2] * k
            p = (c[0] + x, c[1] + y, c[2] + z)
            if zmin is not None and p[2] < zmin:
                p = (p[0], p[1], zmin)
            pts.append(p)
        b = self.addv(pts)
        for f in bm.faces:
            self.face([b + v.index for v in f.verts], mat, True)
        bm.free()

    def prism(self, pts2d, axis, c0, c1, mat):
        """Extrude a 2D polygon. axis 'x': pts are (y, z); 'y': (x, z); 'z': (x, y)."""
        area = sum(pts2d[i][0] * pts2d[(i + 1) % len(pts2d)][1] - pts2d[(i + 1) % len(pts2d)][0] * pts2d[i][1] for i in range(len(pts2d)))
        pts = list(pts2d) if area > 0 else list(reversed(pts2d))

        def to3(p, c):
            if axis == "x":
                return (c, p[0], p[1])
            if axis == "y":
                return (p[0], c, p[1])
            return (p[0], p[1], c)

        nrm = {"x": (1, 0, 0), "y": (0, 1, 0), "z": (0, 0, 1)}[axis]
        lo = [to3(p, c0) for p in pts]
        hi = [to3(p, c1) for p in pts]
        self.poly(hi, mat, nrm)
        self.poly(lo, mat, tuple(-a for a in nrm))
        n = len(pts)
        b0 = self.addv(lo)
        b1 = self.addv(hi)
        # side quads: orientation by the polygon's winding about the axis (handedness differs for 'y')
        flip = axis == "y"
        for i in range(n):
            j = (i + 1) % n
            q = (b0 + i, b0 + j, b1 + j, b1 + i)
            self.face(tuple(reversed(q)) if flip else q, mat)


# ── items ───────────────────────────────────────────────────────────────────────────────────────────────────
ITEMS = []
NAMES = set()


class Item:
    """One exported render mesh. kind drives the clearance rules:
    furniture | bed | sofa | windowseat | hide | rug | clutter | surface | wall | fixture_wall | fixture_ceiling"""

    def __init__(self, name, room, kind="furniture", note=None, floor_standing=True):
        assert name not in NAMES, name
        NAMES.add(name)
        self.name, self.room, self.kind, self.note = name, room, kind, note
        self.level = ROOMS[room]["level"]
        self.floor = ROOMS[room]["floorZ"]
        self.g = Geo()
        self.ucx = []
        self.floor_standing = floor_standing
        self.use_ucx_fp = False
        self.rng = random.Random(zlib.crc32(name.encode()))
        self.cuts = []
        ITEMS.append(self)

    def cut(self):
        """Close a separately placed part (footprints are taken per part: fixtures, scattered clutter)."""
        self.cuts.append(len(self.g.v))

    def box_ucx(self, mn, mx):
        x0, y0, z0 = mn
        x1, y1, z1 = mx
        self.ucx.append([self.g.M @ Vector((x, y, z)) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)])


def FR(room, x, z, yaw, dz=0.0):
    return frame(x, z, yaw, ROOMS[room]["floorZ"] + dz)


# ── palettes ────────────────────────────────────────────────────────────────────────────────────────────────
BOOKS = ["6b4f3f", "3e4a5c", "7a6a4f", "5a6b5a", "8a3f3a", "c9b99a", "2f3b45", "9a8a6f", "4c3f55", "b0a48a", "6f7d86", "a35f3f",
         "d6cdb8", "394234"]
CLOTH = ["2e3440", "5b6470", "8a8f96", "6b2f2f", "3d4b3a", "c8c3b8", "1d1f24", "7a5c44", "445a73", "a39a85", "5c4a5e", "b8b2a6"]


# ══ furniture library (all in local frames: +y front, +x right, z up from the floor) ══════════════════════════
def legs4(g, x0, x1, y0, y1, h, s, mat):
    for x in (x0 + s / 2, x1 - s / 2):
        for y in (y0 + s / 2, y1 - s / 2):
            g.box((x - s / 2, y - s / 2, 0), (x + s / 2, y + s / 2, h), mat)


def cabinet(it, W, D, H, body_t, front="drawers", n=3, legs=0.0, top_t=None, handle="bar", mat_handle=None, plinth=0.0):
    """Back-centre origin (y = 0 at the wall). front: drawers | doors | tv (door, open shelf, door)."""
    g = it.g
    body = MAT("qh_wood", body_t)
    top = MAT("qh_wood", top_t or body_t)
    hm = mat_handle or MAT("qh_metal_painted", "3a3c40")
    z0 = legs if legs > 0 else plinth
    if legs > 0:
        legs4(g, -W / 2 + 0.03, W / 2 - 0.03, 0.03, D - 0.05, legs, 0.04, MAT("qh_wood", "3b2c20"))
    elif plinth > 0:
        g.box((-W / 2 + 0.03, 0.0, 0.0), (W / 2 - 0.03, D - 0.06, plinth), MAT("qh_black_plastic", "2a2a2a"))
    g.box((-W / 2, 0.0, z0), (W / 2, D - 0.02, H - 0.025), body)
    g.box((-W / 2 - 0.006, 0.0, H - 0.025), (W / 2 + 0.006, D + 0.006, H), top)
    fz0, fz1 = z0 + 0.01, H - 0.03

    def drawer_col(xa, xb, k):
        hh = (fz1 - fz0) / k
        for i in range(k):
            za, zb = fz0 + i * hh + 0.003, fz0 + (i + 1) * hh - 0.003
            g.box((xa + 0.003, D - 0.02, za), (xb - 0.003, D, zb), body)
            zc = (za + zb) / 2 if handle != "top" else zb - 0.03
            g.box(((xa + xb) / 2 - 0.06, D, zc - 0.006), ((xa + xb) / 2 + 0.06, D + 0.016, zc + 0.006), hm)

    if front == "drawers":
        drawer_col(-W / 2, W / 2, n)
    elif front == "drawers2":
        drawer_col(-W / 2, 0.0, n)
        drawer_col(0.0, W / 2, n)
    elif front == "doors":
        w = W / n
        for i in range(n):
            xa, xb = -W / 2 + i * w, -W / 2 + (i + 1) * w
            g.box((xa + 0.003, D - 0.02, fz0), (xb - 0.003, D, fz1), body)
            hx = xb - 0.05 if i % 2 == 0 else xa + 0.05
            g.box((hx - 0.007, D, fz1 - 0.22), (hx + 0.007, D + 0.016, fz1 - 0.06), hm)
    elif front == "tv":
        w = W / 3
        for i in (0, 2):
            xa, xb = -W / 2 + i * w, -W / 2 + (i + 1) * w
            g.box((xa + 0.003, D - 0.02, fz0), (xb - 0.003, D, fz1), body)
            hx = xb - 0.05 if i == 0 else xa + 0.05
            g.box((hx - 0.05, D, fz1 - 0.04), (hx + 0.05, D + 0.014, fz1 - 0.028), hm)
        # open middle bay: a dark recess panel set back
        g.box((-w / 2 + 0.006, D - 0.021, fz0 + 0.006), (w / 2 - 0.006, D - 0.017, fz1 - 0.006), MAT("qh_wood", "2a211b"))
    it.box_ucx((-W / 2, 0.0, 0.0), (W / 2, D, H))
    return H


def desk(it, W=1.5, D=0.7, H=0.74):
    g = it.g
    top = MAT("qh_wood", "c8a57a")
    met = MAT("qh_metal_painted", "1e1f22")
    g.box((-W / 2, -D / 2, H - 0.028), (W / 2, D / 2, H), top)
    for sx in (-1, 1):
        x = sx * (W / 2 - 0.07)
        for sy in (-1, 1):
            y = sy * (D / 2 - 0.06)
            g.box((x - 0.025, y - 0.025, 0.0), (x + 0.025, y + 0.025, H - 0.028), met)
        g.box((x - 0.02, -D / 2 + 0.06, H - 0.09), (x + 0.02, D / 2 - 0.06, H - 0.028), met)
        g.box((x - 0.02, -D / 2 + 0.03, 0.0), (x + 0.02, D / 2 - 0.03, 0.015), met)   # foot bar
    g.box((-W / 2 + 0.07, -D / 2 + 0.04, H - 0.09), (W / 2 - 0.07, -D / 2 + 0.08, H - 0.028), met)
    g.box((-0.55, -D / 2 + 0.08, H - 0.17), (0.55, -D / 2 + 0.22, H - 0.16), met)       # cable tray
    g.box((-0.55, -D / 2 + 0.08, H - 0.17), (0.55, -D / 2 + 0.09, H - 0.11), met)
    it.box_ucx((-W / 2, -D / 2, 0.0), (W / 2, D / 2, H))


def monitor(g, w=0.62, h=0.36, lift=0.1):
    blk = MAT("qh_black_plastic")
    g.box((-0.12, -0.1, 0.0), (0.12, 0.07, 0.012), blk)
    g.box((-0.03, -0.075, 0.012), (0.03, -0.05, lift + 0.2), blk)
    g.box((-w / 2, -0.05, lift), (w / 2, -0.022, lift + h), blk)
    g.box((-w * 0.3, -0.075, lift + 0.06), (w * 0.3, -0.05, lift + h - 0.07), blk)
    g.box((-w / 2 + 0.008, -0.022, lift + 0.014), (w / 2 - 0.008, -0.019, lift + h - 0.008), MAT("qh_screen"))
    return g.W((0, -0.1, lift + 0.12))   # cable exit (rear)


def keyboard(g):
    g.box((-0.225, -0.075, 0.0), (0.225, 0.075, 0.016), MAT("qh_black_plastic"))
    key = MAT("qh_plastic", "2e2f33")
    pitch = 0.0255
    for r in range(5):
        y = -0.052 + r * 0.0225
        if r == 4:
            xs = [(-0.205, -0.16), (-0.155, -0.12), (-0.115, -0.08), (-0.075, 0.075), (0.08, 0.115), (0.12, 0.155), (0.16, 0.205)]
        else:
            off = (0.0, 0.006, 0.012, 0.018)[r]
            xs = []
            x = -0.205 + off
            while x + pitch <= 0.206:
                xs.append((x, x + pitch - 0.003))
                x += pitch
        for xa, xb in xs:
            g.box((xa, y, 0.016), (xb, y + 0.019, 0.025), key)


def mug(g, tint):
    c = MAT("qh_ceramic", tint)
    g.lathe([(0.0, 0.0), (0.039, 0.0), (0.042, 0.005), (0.042, 0.095), (0.038, 0.095), (0.037, 0.012), (0.0, 0.012)], c, n=18)
    g.tube([(0.04, 0.0, 0.078), (0.064, 0.0, 0.074), (0.07, 0.0, 0.052), (0.064, 0.0, 0.03), (0.04, 0.0, 0.026)], 0.0065, c, n=6)


def desk_lamp(g):
    met = MAT("qh_metal_painted", "26282b")
    g.cyl((0, 0, 0), 0.075, 0.022, met, n=20)
    g.tube([(0, 0, 0.02), (0, -0.05, 0.36)], 0.009, met, n=8)
    g.tube([(0, -0.05, 0.36), (0, 0.22, 0.47)], 0.009, met, n=8)
    with g.at(T(0, 0.25, 0.46) @ RX(-35)):
        g.lathe([(0.072, -0.13), (0.03, 0.0), (0.024, 0.0), (0.066, -0.13)], met, n=20, closed=True)
        g.cyl((0, 0, -0.01), 0.026, 0.012, met, n=12)
        g.sphere((0, 0, -0.06), 0.028, MAT("qh_white_plastic"), n=12, rings=6)
        return g.W((0, 0, -0.06))


def office_chair(g):
    blk = MAT("qh_black_plastic")
    fab = MAT("qh_fabric", "2c2f35")
    met = MAT("qh_metal_painted", "3a3c40")
    for k in range(5):
        with g.at(RZ(90 + k * 72)):
            g.box((0.03, -0.018, 0.055), (0.31, 0.018, 0.085), blk)
            g.cyl((0.29, 0.0, 0.0), 0.025, 0.055, blk, n=10)
    g.cyl((0, 0, 0.05), 0.04, 0.06, blk)
    g.cyl((0, 0, 0.11), 0.022, 0.3, met)
    g.box((-0.13, -0.13, 0.4), (0.13, 0.13, 0.43), blk)
    g.soft((0, 0.0, 0.47), (0.255, 0.245, 0.045), fab, ex=0.25, ez=0.5)
    g.box((-0.03, -0.3, 0.42), (0.03, -0.24, 0.62), blk)
    with g.at(T(0, -0.28, 0.6) @ RX(10)):
        g.soft((0, 0, 0.29), (0.235, 0.04, 0.29), fab, ex=0.25, ez=0.3)
    for sx in (-1, 1):
        g.box((sx * 0.25 - 0.018, -0.06, 0.43), (sx * 0.25 + 0.018, -0.02, 0.66), blk)
        g.box((sx * 0.25 - 0.035, -0.17, 0.66), (sx * 0.25 + 0.035, 0.1, 0.69), blk)


def sofa_run(it, W, D=0.92, arm_l=True, arm_r=True, back=True, tint="5b6470", seats=3, hb=0.82, end_back_r=False, ucx=True):
    """Back-centre origin. A straight sofa run (or one module of an L)."""
    g = it.g
    fab = MAT("qh_fabric", tint)
    fab2 = MAT("qh_fabric", tint)
    leg = MAT("qh_wood", "3b2c20")
    arm = 0.17
    x0, x1 = -W / 2, W / 2
    for x in (x0 + 0.06, x1 - 0.06):
        for y in (0.06, D - 0.06):
            g.box((x - 0.022, y - 0.022, 0.0), (x + 0.022, y + 0.022, 0.08), leg)
    g.box((x0, 0.0, 0.08), (x1, D, 0.28), fab)
    if back:
        g.box((x0, 0.0, 0.28), (x1, 0.2, hb), fab)
    if end_back_r:
        g.box((x1 - 0.2, 0.0, 0.28), (x1, D, hb), fab)
    if arm_l:
        g.soft((x0 + arm / 2, D / 2, 0.45), (arm / 2, D / 2, 0.17), fab, ex=0.2, ez=0.3)
    if arm_r:
        g.soft((x1 - arm / 2, D / 2, 0.45), (arm / 2, D / 2, 0.17), fab, ex=0.2, ez=0.3)
    sx0 = x0 + (arm if arm_l else 0.0)
    sx1 = x1 - (arm if arm_r else 0.0) - (0.2 if end_back_r else 0.0)
    w = (sx1 - sx0) / seats
    y0 = 0.19 if back else 0.02
    for i in range(seats):
        g.soft((sx0 + (i + 0.5) * w, (y0 + D - 0.01) / 2, 0.36), (w / 2 - 0.004, (D - 0.01 - y0) / 2, 0.085), fab2, ex=0.22, ez=0.5)
        if back:
            with g.at(T(sx0 + (i + 0.5) * w, 0.2, 0.44) @ RX(12)):
                g.soft((0, 0.08, 0.19), (w / 2 - 0.01, 0.085, 0.19), fab2, ex=0.25, ez=0.35)
    if ucx:
        it.box_ucx((x0, 0.0, 0.0), (x1, D, 0.46))
        if back:
            it.box_ucx((x0, 0.0, 0.46), (x1, 0.24, hb))
        if end_back_r:
            it.box_ucx((x1 - 0.2, 0.0, 0.46), (x1, D, hb))
    return sx0, sx1


def scatter_cushion(g, c, yaw, tilt, size, tint):
    with g.at(T(*c) @ RZ(yaw) @ RX(tilt)):
        g.soft((0, 0, 0), (size / 2, 0.07, size / 2), MAT("qh_fabric", tint), ex=0.3, ez=0.3)


def coffee_table(it, L, Wd, H=0.42, tint="6d5440"):
    g = it.g
    wd = MAT("qh_wood", tint)
    g.box((-L / 2, -Wd / 2, H - 0.035), (L / 2, Wd / 2, H), wd)
    legs4(g, -L / 2 + 0.03, L / 2 - 0.03, -Wd / 2 + 0.03, Wd / 2 - 0.03, H - 0.035, 0.045, wd)
    g.box((-L / 2 + 0.05, -Wd / 2 + 0.05, 0.1), (L / 2 - 0.05, Wd / 2 - 0.05, 0.118), wd)
    it.box_ucx((-L / 2, -Wd / 2, 0.0), (L / 2, Wd / 2, H))


def tv(g, W=1.23, Hs=0.71):
    blk = MAT("qh_black_plastic")
    for sx in (-1, 1):
        x = sx * (W / 2 - 0.16)
        g.box((x - 0.012, -0.1, 0.0), (x + 0.012, 0.09, 0.012), blk)
        g.box((x - 0.012, -0.02, 0.0), (x + 0.012, 0.0, 0.075), blk)
    g.box((-W / 2, -0.03, 0.065), (W / 2, -0.004, 0.065 + Hs), blk)
    g.box((-W * 0.35, -0.06, 0.12), (W * 0.35, -0.03, 0.065 + Hs - 0.12), blk)
    g.box((-W / 2 + 0.008, -0.004, 0.075), (W / 2 - 0.008, -0.001, 0.065 + Hs - 0.008), MAT("qh_screen"))


def book_fill(g, rng, x0, x1, zb, gap, y_front, dmax, ornaments=True):
    x = x0 + 0.006
    while x < x1 - 0.025:
        r = rng.random()
        if r < 0.07 and x1 - x > 0.25:
            n = rng.randint(2, 5)
            w = rng.uniform(0.15, 0.23)
            d = min(dmax, rng.uniform(0.12, 0.19))
            zz = zb
            for _ in range(n):
                th = rng.uniform(0.018, 0.04)
                g.box((x, y_front - d, zz), (x + w, y_front - 0.005, zz + th), MAT("qh_paper", rng.choice(BOOKS)))
                zz += th
            x += w + 0.012
            continue
        if r < 0.12 and ornaments:
            if rng.random() < 0.5:
                g.cyl((x + 0.04, y_front - 0.1, zb), 0.035, min(gap - 0.03, rng.uniform(0.08, 0.16)), MAT("qh_ceramic", rng.choice(["b5653f", "2f4a5a", "d9d4c8", "6b6f5a"])), n=12)
                x += 0.09
            else:
                x += rng.uniform(0.04, 0.1)
            continue
        th = rng.uniform(0.018, 0.048)
        h = min(gap - 0.018, rng.uniform(0.17, 0.3))
        d = min(dmax, rng.uniform(0.13, 0.22))
        if x + th > x1 - 0.004:
            break
        g.box((x, y_front - d, zb), (x + th, y_front - rng.uniform(0.0, 0.015), zb + h), MAT("qh_paper", rng.choice(BOOKS)))
        x += th + rng.choice((0.0, 0.0, 0.001, 0.002))
    if x1 - x > 0.06:   # a leaning book at the end of the row
        h = min(gap - 0.03, 0.24)
        with g.at(T(x + 0.01, 0.0, zb) @ RY(-14)):
            g.box((0.0, y_front - 0.18, 0.0), (0.03, y_front - 0.01, h), MAT("qh_paper", rng.choice(BOOKS)))


def bookshelf(it, W, H, D, n_sh, tint="d2c3a6", fill=True):
    """Back-centre origin. Carcass + shelves full of books."""
    g = it.g
    wd = MAT("qh_wood", tint)
    t = 0.018
    g.box((-W / 2, 0.0, 0.0), (-W / 2 + t, D, H), wd)
    g.box((W / 2 - t, 0.0, 0.0), (W / 2, D, H), wd)
    g.box((-W / 2 + t, 0.0, H - t), (W / 2 - t, D, H), wd)
    g.box((-W / 2 + t, 0.0, 0.0), (W / 2 - t, D - 0.02, 0.07), wd)
    g.box((-W / 2 + t, 0.0, 0.07), (W / 2 - t, D, 0.07 + t), wd)
    g.box((-W / 2 + t, 0.0, 0.07), (W / 2 - t, 0.006, H - t), wd)
    gap = (H - t - 0.07 - t) / n_sh
    for k in range(1, n_sh):
        z = 0.07 + t + k * gap - t / 2
        g.box((-W / 2 + t, 0.006, z), (W / 2 - t, D - 0.004, z + t), wd)
    if fill:
        for k in range(n_sh):
            zb = 0.07 + t + k * gap + (t / 2 if k else 0.0)
            book_fill(g, it.rng, -W / 2 + t, W / 2 - t, zb, gap - t, D - 0.01, D - 0.02)
    it.box_ucx((-W / 2, 0.0, 0.0), (W / 2, D, H))


def rug(it, Lx, Ly, tint, border):
    g = it.g
    f, b = MAT("qh_rug", tint), MAT("qh_rug", border)
    bw = 0.07
    g.box((-Lx / 2 + bw, -Ly / 2 + bw, 0.0005), (Lx / 2 - bw, Ly / 2 - bw, 0.009), f)
    g.box((-Lx / 2, -Ly / 2, 0.0005), (Lx / 2, -Ly / 2 + bw, 0.0095), b)
    g.box((-Lx / 2, Ly / 2 - bw, 0.0005), (Lx / 2, Ly / 2, 0.0095), b)
    g.box((-Lx / 2, -Ly / 2 + bw, 0.0005), (-Lx / 2 + bw, Ly / 2 - bw, 0.0095), b)
    g.box((Lx / 2 - bw, -Ly / 2 + bw, 0.0005), (Lx / 2, Ly / 2 - bw, 0.0095), b)


def floor_lamp(it, H=1.55):
    g = it.g
    met = MAT("qh_metal_painted", "2b2b2b")
    g.lathe([(0.0, 0.0), (0.15, 0.0), (0.15, 0.012), (0.12, 0.028), (0.0, 0.03)], met, n=24)
    g.cyl((0, 0, 0.028), 0.012, H - 0.15, met, n=10)
    sh = MAT("qh_lampshade", "eadfc8")
    g.lathe([(0.21, H - 0.32), (0.16, H), (0.155, H), (0.205, H - 0.32)], sh, n=28, closed=True)
    g.tube([(0, 0, H - 0.17), (0.155, 0, H - 0.17)], 0.004, met, n=5)
    g.tube([(0, 0, H - 0.17), (-0.155, 0, H - 0.17)], 0.004, met, n=5)
    g.sphere((0, 0, H - 0.2), 0.035, MAT("qh_white_plastic"), n=12, rings=6)
    it.box_ucx((-0.15, -0.15, 0.0), (0.15, 0.15, H))
    return g.W((0, 0, H - 0.2))


def table_lamp(g, base_t="d8cfc0", shade_t="efe3cc", H=0.44):
    c = MAT("qh_ceramic", base_t)
    g.lathe([(0.0, 0.0), (0.065, 0.0), (0.075, 0.02), (0.085, 0.11), (0.07, 0.19), (0.03, 0.235), (0.018, 0.25), (0.0, 0.25)], c, n=20)
    g.cyl((0, 0, 0.25), 0.008, H - 0.25 - 0.08, MAT("qh_metal_painted", "8d8a80"), n=8)
    sh = MAT("qh_lampshade", shade_t)
    g.lathe([(0.15, H - 0.2), (0.12, H), (0.115, H), (0.145, H - 0.2)], sh, n=24, closed=True)
    g.sphere((0, 0, H - 0.11), 0.03, MAT("qh_white_plastic"), n=12, rings=6)
    return g.W((0, 0, H - 0.11))


def beanbag(it, tint):
    g = it.g
    g.soft((0, 0, 0.27), (0.46, 0.44, 0.3), MAT("qh_fabric", tint), ex=0.7, ez=0.75, subdiv=3, zmin=0.0, seed=7, wob=0.06)
    it.box_ucx((-0.4, -0.38, 0.0), (0.4, 0.38, 0.5))


def basket(it, rng):
    g = it.g
    wv = MAT("qh_wood", "a68b62")
    g.lathe([(0.0, 0.0), (0.17, 0.0), (0.2, 0.24), (0.19, 0.24), (0.16, 0.015), (0.0, 0.015)], wv, n=20)
    g.tube([(0.2, 0.0, 0.24), (0.21, 0.0, 0.3), (0.0, 0.0, 0.34), (-0.21, 0.0, 0.3), (-0.2, 0.0, 0.24)], 0.008, wv, n=6)
    blk = MAT("qh_black_plastic")
    wht = MAT("qh_white_plastic")
    for k in range(3):   # controllers
        with g.at(T(rng.uniform(-0.08, 0.08), rng.uniform(-0.08, 0.08), 0.2 + 0.03 * k) @ RZ(rng.uniform(0, 180)) @ RX(rng.uniform(-15, 15))):
            g.soft((0, 0, 0), (0.075, 0.045, 0.025), blk if k != 1 else wht, ex=0.5, ez=0.6, subdiv=2)
            g.soft((-0.05, -0.035, -0.005), (0.025, 0.035, 0.02), blk if k != 1 else wht, ex=0.6, ez=0.6, subdiv=2)
            g.soft((0.05, -0.035, -0.005), (0.025, 0.035, 0.02), blk if k != 1 else wht, ex=0.6, ez=0.6, subdiv=2)
    for k in range(3):   # coiled cables spilling over the rim
        a0 = rng.uniform(0, 6.28)
        pts = [(0.12 * math.cos(a0 + t * 0.6), 0.12 * math.sin(a0 + t * 0.6), 0.22 + 0.012 * t) for t in range(10)]
        pts += [(0.22 * math.cos(a0 + 6), 0.22 * math.sin(a0 + 6), 0.18), (0.26 * math.cos(a0 + 6.2), 0.26 * math.sin(a0 + 6.2), 0.01)]
        g.tube(pts, 0.004, blk, n=5)
    g.box((-0.06, 0.1, 0.13), (0.07, 0.115, 0.3), MAT("qh_paper", "2f5a8a"))   # a game case
    it.box_ucx((-0.2, -0.2, 0.0), (0.2, 0.2, 0.3))


def plant(it, kind="fig", pot_r=0.18, pot_h=0.34, pot_t="b5653f", H=1.4, leaf_t="4b6a38", n_leaves=28, reach=None):
    g = it.g
    rng = it.rng
    pot = MAT("qh_ceramic", pot_t)
    g.lathe([(0.0, 0.0), (pot_r * 0.78, 0.0), (pot_r, pot_h), (pot_r - 0.015, pot_h), (pot_r * 0.92, pot_h - 0.04), (0.0, pot_h - 0.04)], pot, n=20)
    leaf = MAT("qh_leaf", leaf_t)
    leaf2 = MAT("qh_leaf", "5d7d45")
    stem = MAT("qh_wood", "5a4632")
    if kind == "fig":
        trunk = [(0.0, 0.0, pot_h - 0.04), (0.02, 0.01, H * 0.45), (-0.01, 0.0, H * 0.75), (0.0, 0.02, H)]
        g.tube(trunk, 0.016, stem, n=6)
        for k in range(n_leaves):
            t = 0.35 + 0.65 * k / n_leaves
            zc = pot_h + (H - pot_h) * t
            az = k * 137.5 + rng.uniform(-20, 20)
            rr = 0.08 + 0.16 * (1 - abs(t - 0.65))
            with g.at(T(rr * math.cos(math.radians(az)), rr * math.sin(math.radians(az)), zc) @ RZ(az) @ RY(rng.uniform(-35, 10))):
                g.soft((0.06, 0, 0), (0.1, 0.075, 0.006), leaf if k % 3 else leaf2, ex=0.9, ez=1.0, subdiv=2)
        top = H + 0.05
        rad = 0.32
    else:   # spray of strap leaves (peace lily / snake-plant-ish)
        for k in range(n_leaves):
            az = k * 137.5 + rng.uniform(-15, 15)
            L = rng.uniform(0.45, 1.0) * (H - pot_h)
            tilt = rng.uniform(8, 30)
            if reach is not None:
                tilt = min(tilt, math.degrees(math.asin(max(0.05, min(0.95, (reach - 0.04 * L) / L)))))
            a, tl = math.radians(az), math.radians(tilt)
            pts = []
            for s in range(5):
                u = s / 4
                rr = L * math.sin(tl) * u + 0.04 * u * u * L
                pts.append((rr * math.cos(a), rr * math.sin(a), pot_h - 0.03 + L * math.cos(tl) * u - 0.15 * L * u * u * math.sin(tl)))
            g.tube(pts, [0.006, 0.02, 0.026, 0.02, 0.004], leaf if k % 3 else leaf2, n=4, cap=False)
        top = H
        rad = 0.35
    it.box_ucx((-pot_r, -pot_r, 0.0), (pot_r, pot_r, pot_h))
    return top, rad


def garment(g, kind, tint, rng):
    """Hangs from a rail at the local origin (rail along x): width along y, thickness along x, drapes down -z."""
    fab = MAT("qh_fabric", tint)
    hg = MAT("qh_wood", "8a6a4a") if rng.random() < 0.5 else MAT("qh_black_plastic")
    g.tube([(0.0, 0.0, 0.02), (0.0, 0.012, 0.0), (0.0, 0.0, -0.025), (0.0, 0.0, -0.05)], 0.0025, MAT("qh_metal_painted", "9a9ea3"), n=4, cap=False)
    g.tube([(0.0, -0.19, -0.105), (0.0, 0.0, -0.05), (0.0, 0.19, -0.105)], 0.006, hg, n=5)
    L = {"shirt": 0.74, "hoodie": 0.68, "jacket": 0.88, "dress": 1.05, "coat": 1.0, "tee": 0.66}[kind]
    t = {"shirt": 0.03, "hoodie": 0.07, "jacket": 0.08, "dress": 0.04, "coat": 0.09, "tee": 0.025}[kind]
    w = 0.21 if kind != "dress" else 0.17
    hem = w + (0.02 if kind in ("jacket", "coat") else 0.0) + (0.06 if kind == "dress" else 0.0)
    g.prism([(-w, -0.115), (-0.07, -0.055), (0.07, -0.055), (w, -0.115), (hem, -L), (-hem, -L)], "x", -t / 2, t / 2, fab)
    if kind in ("shirt", "hoodie", "jacket", "coat"):
        for s in (-1, 1):
            g.box((-t * 0.4, s * (w - 0.035), -0.62 if kind != "coat" else -0.66), (t * 0.4, s * (w + 0.02), -0.13), fab)
    if kind == "hoodie":
        g.soft((0.0, 0.0, -0.14), (t / 2 + 0.015, 0.1, 0.085), fab, ex=0.5, ez=0.6, subdiv=2)
    if kind in ("jacket", "coat"):
        g.box((t / 2, -0.004, -L + 0.05), (t / 2 + 0.004, 0.004, -0.08), MAT("qh_metal_painted", "5a5d62"))   # zip / placket


def folded_stack(g, x, y, z, w, d, n, rng, tints=CLOTH):
    zz = z
    for _ in range(n):
        th = rng.uniform(0.035, 0.06)
        jx, jy = rng.uniform(-0.01, 0.01), rng.uniform(-0.01, 0.01)
        g.soft((x + jx, y + jy, zz + th / 2), (w / 2, d / 2, th / 2), MAT("qh_fabric", rng.choice(tints)), ex=0.15, ez=0.4, subdiv=2)
        zz += th
    return zz


def shoe(g, tint, sole="e8e6e0", L=0.27, w=0.095):
    g.soft((0, 0, 0.014), (w / 2, L / 2, 0.016), MAT("qh_plastic", sole), ex=0.25, ez=0.5, subdiv=2, zmin=0.0)
    g.soft((0, -0.015, 0.055), (w / 2 - 0.006, L / 2 - 0.02, 0.045), MAT("qh_fabric", tint), ex=0.35, ez=0.55, subdiv=2)
    g.soft((0, -0.06, 0.1), (w / 2 - 0.012, 0.045, 0.012), MAT("qh_black_plastic", "222222"), ex=0.5, ez=0.5, subdiv=2)


def shoe_pair(g, x, y, yaw, tint, sole="e8e6e0", spread=0.13):
    with g.at(T(x, y, 0) @ RZ(yaw)):
        with g.at(T(-spread / 2, 0.0, 0.0) @ RZ(4)):
            shoe(g, tint, sole)
        with g.at(T(spread / 2, 0.02, 0.0) @ RZ(-6)):
            shoe(g, tint, sole)


def robe(it, W, D, H, hinged=False, carcass_t="f1eee8", door_t="ece8df", clothes=None, clear=0.32, shelf_stuff=True):
    """Built-in robe / cupboard. Back-centre origin, front +y, doors CLOSED with a 50 mm vertical gap at x = 0.
    Returns the plane of the doors' inner face (local y) for the hide-spot camera."""
    g = it.g
    rng = it.rng
    pl = MAT("qh_plaster", carcass_t)
    dr = MAT("qh_wood", door_t)
    met = MAT("qh_metal_painted", "9a9ea3")
    t = 0.018
    x0, x1 = -W / 2, W / 2
    g.box((x0, 0.0, 0.0), (x1, t, H), pl)                                   # back
    g.box((x0, 0.0, 0.0), (x0 + t, D, H), pl)                               # sides
    g.box((x1 - t, 0.0, 0.0), (x1, D, H), pl)
    g.box((x0 + t, t, H - t), (x1 - t, D, H), pl)                           # top
    kick = 0.06
    g.box((x0 + t, D - 0.065, 0.0), (x1 - t, D - 0.006, kick), pl)          # kickboard / bottom track
    g.box((x0 + t, D - 0.06, H - 0.1), (x1 - t, D, H - t), pl)              # fascia over the doors
    sh = 1.88
    g.box((x0 + t, t, sh), (x1 - t, D - 0.075, sh + 0.02), pl)              # shelf
    rail_h, rail_y = 1.74, t + (D - 0.075 - t) / 2
    g.tube([(x0 + t, rail_y, rail_h), (x1 - t, rail_y, rail_h)], 0.0125, met, n=10)
    for xb in (x0 + t, x1 - t):
        g.cbox((xb + (0.01 if xb < 0 else -0.01), rail_y, rail_h), (0.02, 0.05, 0.05), met)
    gap = 0.05
    if not hinged:
        g.box((x0 + t, D - 0.024, kick), (-gap / 2, D - 0.004, H - 0.1), dr)                 # outer track (left)
        g.box((gap / 2, D - 0.049, kick), (x1 - t, D - 0.029, H - 0.1), dr)                  # inner track (right)
        g.box((-gap / 2 - 0.03, D - 0.004, 0.95), (-gap / 2 - 0.012, D + 0.004, 1.35), met)  # finger pulls
        g.box((gap / 2 + 0.012, D - 0.029, 0.95), (gap / 2 + 0.03, D - 0.022, 1.35), met)
        y_in = D - 0.049
    else:
        g.box((x0 + 0.002, D - 0.022, kick), (-gap / 2, D - 0.002, H - 0.1), dr)
        g.box((gap / 2, D - 0.022, kick), (x1 - 0.002, D - 0.002, H - 0.1), dr)
        for s in (-1, 1):
            g.cyl((s * (gap / 2 + 0.05), D - 0.002, 1.05), 0.006, 0.03, met, n=8)
            with g.at(T(s * (gap / 2 + 0.05), D + 0.028, 1.05)):
                g.sphere((0, 0, 0), 0.016, met, n=10, rings=6)
        for zz in (0.25, H - 0.35):   # hinge knuckles at the outer edges
            for s in (-1, 1):
                g.cyl((s * (W / 2 - 0.004), D - 0.002, zz), 0.006, 0.08, met, n=8)
        y_in = D - 0.022
    # hanging clothes, leaving |x| < clear free behind the gap (the hidden player stands there)
    kinds = clothes or ["shirt", "hoodie", "jacket", "tee", "shirt", "hoodie"]
    for side in (-1, 1):
        x = side * (clear + 0.03)
        lim = (x1 - t - 0.05) if side > 0 else (x0 + t + 0.05)
        while (x < lim) if side > 0 else (x > lim):
            k = rng.choice(kinds)
            with g.at(T(x, rail_y, rail_h) @ RZ(rng.uniform(-6, 6))):
                garment(g, k, rng.choice(CLOTH), rng)
            x += side * rng.uniform(0.055, 0.09)
    if shelf_stuff:
        x = x0 + t + 0.03
        while x < x1 - t - 0.3:
            if rng.random() < 0.35:
                bw = rng.uniform(0.3, 0.42)
                g.box((x, t + 0.04, sh + 0.02), (x + bw, D - 0.12, sh + 0.02 + rng.uniform(0.16, 0.24)), MAT("qh_paper", rng.choice(["b08d5e", "c9b99a", "8a8f96", "e0dad0"])))
                x += bw + 0.04
            else:
                top = folded_stack(g, x + 0.15, rail_y - 0.02, sh + 0.02, 0.28, 0.3, rng.randint(2, 5), rng)
                x += 0.34
    it.box_ucx((x0, 0.0, 0.0), (x1, D, H))
    return y_in


def bed(it, size, head_t="5b5f66", frame_t="7a5c44", linen_t="ece9e2", duvet_t="8a95a3", throw_t=None, pillows_t="f2f0ea", hb_h=None):
    """Headboard-at-the-wall origin (y = 0 at the wall), the foot toward +y. Clear underside 0.34 m."""
    g = it.g
    mw, ml = {"single": (0.92, 1.88), "double": (1.38, 1.88), "queen": (1.53, 2.03)}[size]
    m = 0.03 if size == "single" else 0.05
    fw, fl = mw + 2 * m, ml + 2 * m
    hbt = 0.04 if size == "single" else 0.06
    hb_h = hb_h or (0.9 if size == "single" else 1.1)
    clear, rail_top = 0.34, 0.44
    fr = MAT("qh_wood", frame_t)
    y0 = hbt
    yf = y0 + fl
    g.box((-fw / 2 - 0.02, 0.0, 0.0), (fw / 2 + 0.02, hbt, hb_h), MAT("qh_wood", frame_t) if size == "single" else MAT("qh_fabric", head_t))
    if size != "single":
        g.soft((0, hbt + 0.015, hb_h - 0.33), (fw / 2, 0.02, 0.3), MAT("qh_fabric", head_t), ex=0.15, ez=0.2, subdiv=3)
    legs = [(sx * (fw / 2 - 0.03), y) for sx in (-1, 1) for y in (y0 + 0.03, y0 + fl / 2, yf - 0.03)]
    for lx, ly in legs:
        g.box((lx - 0.025, ly - 0.025, 0.0), (lx + 0.025, ly + 0.025, clear), fr)
    g.box((-fw / 2, y0, clear), (-fw / 2 + 0.035, yf, rail_top), fr)
    g.box((fw / 2 - 0.035, y0, clear), (fw / 2, yf, rail_top), fr)
    g.box((-fw / 2 + 0.035, yf - 0.035, clear), (fw / 2 - 0.035, yf, rail_top), fr)
    g.box((-fw / 2 + 0.035, y0, clear), (fw / 2 - 0.035, y0 + 0.035, rail_top), fr)
    g.box((-fw / 2 + 0.035, y0 + 0.035, 0.395), (fw / 2 - 0.035, yf - 0.035, 0.415), fr)        # slatted base
    g.box((-0.02, y0 + 0.035, clear), (0.02, yf - 0.035, 0.395), fr)                            # centre rail
    lin = MAT("qh_linen", linen_t)
    g.soft((0, y0 + fl / 2, 0.53), (mw / 2, ml / 2, 0.115), lin, ex=0.12, ez=0.3, subdiv=3)       # mattress
    du = MAT("qh_fabric", duvet_t)
    yd0 = y0 + 0.55
    g.soft((0, (yd0 + yf + 0.02) / 2, 0.67), (mw / 2 + 0.02, (yf + 0.02 - yd0) / 2, 0.035), du, ex=0.12, ez=0.4, subdiv=3)
    for s in (-1, 1):
        g.box((s * (mw / 2 + 0.005), yd0 + 0.03, 0.5), (s * (fw / 2 + 0.008), yf - 0.01, 0.685), du)
    g.box((-mw / 2 - 0.01, yf - 0.002, 0.5), (mw / 2 + 0.01, yf + 0.025, 0.685), du)
    g.soft((0, yd0 + 0.07, 0.7), (mw / 2 + 0.015, 0.1, 0.03), lin, ex=0.15, ez=0.5, subdiv=2)     # turned-down sheet
    pw = MAT("qh_linen", pillows_t)
    if size == "single":
        g.soft((0, y0 + 0.26, 0.7), (0.33, 0.19, 0.07), pw, ex=0.3, ez=0.5)
    else:
        for k, s in enumerate((-1, 1)):
            with g.at(T(s * mw / 4, y0 + 0.27, 0.7) @ RZ(3 * s) @ RX(-8)):
                g.soft((0, 0, 0), (mw / 4 - 0.01, 0.2, 0.075), pw, ex=0.3, ez=0.5)
        scatter_cushion(g, (0.0, y0 + 0.45, 0.8), 2, 25, 0.42, duvet_t if not throw_t else throw_t)
    if throw_t:
        tw = MAT("qh_fabric", throw_t)
        g.box((-mw / 2 - 0.03, yf - 0.5, 0.69), (mw / 2 + 0.03, yf - 0.08, 0.705), tw)
        for s in (-1, 1):
            g.box((s * (fw / 2 + 0.009), yf - 0.5, 0.55), (s * (fw / 2 + 0.019), yf - 0.08, 0.705), tw)
    hp = it.g.W((0.0, 0.0, 0.0))
    it.bed_head = (hp.x, -hp.y)
    # collision: the body above 0.30 m, the headboard, the legs (the underside stays open)
    it.box_ucx((-fw / 2 - 0.02, y0, 0.3), (fw / 2 + 0.02, yf + 0.03, 0.74))
    it.box_ucx((-fw / 2 - 0.02, 0.0, 0.0), (fw / 2 + 0.02, hbt, hb_h))
    for lx, ly in legs:
        it.box_ucx((lx - 0.03, ly - 0.03, 0.0), (lx + 0.03, ly + 0.03, 0.3))
    return {"fw": fw, "y0": y0, "yf": yf, "clear": clear, "rail_top": rail_top}


def dining_chair(it, seat_t="6d5440", pad_t=None, ucx=True):
    """Seat-centre origin, front +y (the way a sitter faces)."""
    g = it.g
    wd = MAT("qh_wood", seat_t)
    for x in (-0.19, 0.19):
        g.box((x - 0.018, 0.17, 0.0), (x + 0.018, 0.206, 0.44), wd)
        with g.at(T(x, -0.19, 0.0) @ RX(-4)):
            g.box((-0.018, -0.018, 0.0), (0.018, 0.018, 0.9), wd)
    g.box((-0.215, -0.215, 0.44), (0.215, 0.215, 0.475), wd)
    for z in (0.62, 0.8):
        g.box((-0.19, -0.236, z), (0.19, -0.214, z + 0.07), wd)
    if pad_t:
        g.soft((0, 0.0, 0.49), (0.2, 0.2, 0.018), MAT("qh_fabric", pad_t), ex=0.2, ez=0.5, subdiv=2)
    if ucx:
        it.box_ucx((-0.23, -0.24, 0.0), (0.23, 0.23, 0.9))


def stool(it):
    g = it.g
    met = MAT("qh_metal_painted", "26282b")
    for k in range(4):
        a = math.radians(45 + 90 * k)
        g.tube([(0.12 * math.cos(a), 0.12 * math.sin(a), 0.64), (0.19 * math.cos(a), 0.19 * math.sin(a), 0.0)], 0.011, met, n=6)
    g.tube([(0.165 * math.cos(math.radians(a_)), 0.165 * math.sin(math.radians(a_)), 0.22) for a_ in range(0, 361, 30)], 0.008, met, n=5, cap=False)
    g.lathe([(0.0, 0.62), (0.17, 0.62), (0.18, 0.645), (0.17, 0.67), (0.0, 0.67)], MAT("qh_wood", "b08a5e"), n=20)
    it.box_ucx((-0.19, -0.19, 0.0), (0.19, 0.19, 0.67))


def gpo(it, x, z, yaw, room):
    g = it.g
    with g.at(FR(room, x, z, yaw, 0.30) @ T(0.0, 0.002, 0.0)):
        wh = MAT("qh_white_plastic")
        g.box((-0.059, 0.0, -0.036), (0.059, 0.009, 0.036), wh)
        for s in (-1, 1):
            cx = s * 0.028
            g.box((cx + 0.008, 0.009, 0.012), (cx + 0.02, 0.014, 0.026), wh)          # rocker switch
            for px, pz, rot in ((-0.006, 0.003, 30), (0.006, 0.003, -30), (0.0, -0.012, 0)):
                with g.at(T(cx - 0.006 + px, 0.009, pz) @ RY(rot)):
                    g.box((-0.0012, -0.0004, -0.004), (0.0012, 0.0006, 0.004), MAT("qh_black_plastic"))


def downlight(g):
    g.lathe([(0.0, -0.0025), (0.034, -0.0025), (0.036, -0.0065), (0.049, -0.0065), (0.05, -0.001), (0.0, -0.001)], MAT("qh_white_plastic"), n=20, smooth=False)
    g.lathe([(0.0, -0.0028), (0.03, -0.0028), (0.03, -0.0024), (0.0, -0.0024)], MAT("qh_white_plastic", "e9e9e4"), n=16, smooth=False)


def ceiling_fan(g, drop, R=0.62, blade_t="7a5c44"):
    """Origin at the ceiling (z = 0 on the ceiling), the motor `drop` below it."""
    wh = MAT("qh_white_plastic")
    g.lathe([(0.0, -0.06), (0.03, -0.06), (0.075, -0.03), (0.075, -0.001), (0.0, -0.001)], wh, n=20)
    g.cyl((0, 0, -drop + 0.06), 0.011, drop - 0.12, MAT("qh_metal_painted", "e8e8e4"), n=8)
    g.lathe([(0.0, -drop - 0.07), (0.07, -drop - 0.06), (0.11, -drop - 0.02), (0.11, -drop + 0.02), (0.06, -drop + 0.06), (0.0, -drop + 0.065)], wh, n=24)
    g.lathe([(0.0, -drop - 0.13), (0.06, -drop - 0.12), (0.085, -drop - 0.07), (0.0, -drop - 0.07)], MAT("qh_white_plastic", "f7f6f0"), n=20)
    bl = MAT("qh_wood", blade_t)
    for k in range(3):
        with g.at(RZ(30 + 120 * k)):
            g.box((0.09, -0.015, -drop - 0.012), (0.2, 0.015, -drop - 0.002), MAT("qh_metal_painted", "e8e8e4"))
            with g.at(T((0.16 + R) / 2, 0.0, -drop - 0.012) @ RX(11)):
                g.box(((0.16 - R) / 2, -0.065, -0.004), ((R - 0.16) / 2, 0.065, 0.004), bl)
    return g.W((0, 0, -drop))


def split_ac(g):
    """Origin at the wall face, bottom-centre of the unit; front +y."""
    wh = MAT("qh_white_plastic")
    g.box((-0.42, 0.0, 0.07), (0.42, 0.2, 0.29), wh)
    g.soft((0.0, 0.135, 0.09), (0.42, 0.075, 0.09), wh, ex=0.08, ez=0.6, subdiv=3)
    g.box((-0.36, 0.17, 0.012), (0.36, 0.205, 0.04), MAT("qh_black_plastic", "2b2b2b"))
    g.box((0.26, 0.2, 0.19), (0.33, 0.203, 0.215), MAT("qh_black_plastic"))
    g.tube([(0.36, 0.05, 0.07), (0.38, 0.05, -0.15), (0.4, 0.04, -0.6)], 0.012, wh, n=6)   # condensate / pipe duct
    return g.W((0.0, 0.11, 0.16))


def garment_draped(g, y_back, z_top, tint, w=0.42, front=0.35, rear=0.3, t=0.02):
    """A hoodie / shirt thrown over a chair back rail running along x at (y_back, z_top)."""
    f = MAT("qh_fabric", tint)
    g.soft((0, y_back, z_top + 0.02), (w / 2, 0.05, 0.025), f, ex=0.2, ez=0.5, subdiv=2)
    with g.at(T(0, y_back + 0.035, z_top) @ RX(-8)):
        g.box((-w / 2, 0.0, -front), (w / 2, t, 0.0), f)
    with g.at(T(0, y_back - 0.035, z_top) @ RX(6)):
        g.box((-w / 2 + 0.02, -t, -rear), (w / 2 - 0.02, 0.0, 0.0), f)
        g.box((w / 2 - 0.02, -t, -rear - 0.12), (w / 2 + 0.06, 0.0, -0.05), f)   # a sleeve


# ══ the rooms ═══════════════════════════════════════════════════════════════════════════════════════════════
BULBS, DOWNLIGHTS, FANS, ACS, GPOS = [], [], [], [], []
HIDE_GEOM = {}
FRIDGE = {}
PLAYER = {"atUE": [509.0, 470.0, 10.0], "eyeHeightCm": 165, "yaw": 270.0, "note": "from the brief: facing the den stacker (UE -Y)"}
RAYS = None   # set in main: ceil_at(x, z, floor) -> absolute ceiling height (m)


def place_fixtures(room, downs, fan=None, ac=None, gpos=()):
    """downs: [(x, z)]; fan: (x, z, blade height above floor); ac: (x, z, yaw, bottom above floor); gpos: [(x, z, yaw)]."""
    fl = ROOMS[room]["floorZ"]
    if downs:
        it = Item(f"fix__{room}__downlights", room, "fixture_ceiling", floor_standing=False)
        for x, z in downs:
            c, n = RAYS(x, z, fl, normal=True)
            rot = Vector((0, 0, 1)).rotation_difference(-n).to_matrix().to_4x4()
            with it.g.at(T(x, -z, c) @ rot @ T(0, 0, -0.0005)):
                downlight(it.g)
                ctr = it.g.W((0, 0, -0.0065))
            it.cut()
            DOWNLIGHTS.append({"room": room, "at": ue(ctr), "tiltDeg": r1(math.degrees(n.angle(Vector((0, 0, -1)))))})
    if fan:
        x, z, bh = fan
        c, n = RAYS(x, z, fl, normal=True)
        c -= 0.0015 + 0.08 * math.tan(n.angle(Vector((0, 0, -1))))   # a sloped ceiling: the canopy's high side shows a gap
        drop = max(0.25, c - (fl + bh))
        it = Item(f"fix__{room}__ceiling_fan", room, "fixture_ceiling", floor_standing=False)
        with it.g.at(frame(x, z, 0, c)):
            hub = ceiling_fan(it.g, drop)
        FANS.append({"room": room, "at": ue(hub), "bladeRadiusCm": 62, "bladeHeightAboveFloorCm": r1(100 * (c - drop - fl)), "ceilingCm": r1(100 * c)})
    if ac:
        x, z, yaw, bz = ac
        c = RAYS(x, z, fl)
        bz = min(bz, c - fl - 0.36)
        it = Item(f"fix__{room}__split_ac", room, "fixture_wall", floor_standing=False)
        with it.g.at(FR(room, x, z, yaw, bz) @ T(0, 0.002, 0)):
            cen = split_ac(it.g)
        ACS.append({"room": room, "at": ue(cen), "yaw": float(yaw), "size_cm": [84, 20, 29], "ceilingCm": r1(100 * c)})
    if gpos:
        it = Item(f"fix__{room}__power_points", room, "fixture_wall", floor_standing=False)
        for x, z, yaw in gpos:
            gpo(it, x, z, yaw, room)
            it.cut()
            GPOS.append({"room": room, "at": ue_plan(x, z, fl + 0.30), "yaw": float(yaw)})


def hide_robe_record(hid, room, it, fr, D, y_in, hinged):
    """fr: the robe's frame (back-centre at the wall, front +y). Records the camera behind the 50 mm door gap."""
    fl = ROOMS[room]["floorZ"]
    view = fr @ Vector((0.0, y_in - 0.15, 1.60))
    use = fr @ Vector((0.0, D, 1.20))
    check = fr @ Vector((0.0, D + 0.70, 0.0))
    front = fr @ Vector((0.0, D, 0.0))
    fwd = (fr.to_3x3() @ Vector((0, 1, 0))).normalized()
    HIDE_GEOM[hid] = {"room": room, "kind": "cupboard" if hinged else "robe", "mesh": it.name, "view": view, "use": use, "check": check,
                      "front": front, "fwd": fwd, "pitch": -4.0, "at_floor": Vector((view.x, view.y, fl)), "inside_depth": r3(y_in - 0.018),
                      "frame": fr}


def hide_bed_record(hid, room, it, fr, info, side, y_view, target):
    """side: +1 = the bed's local +x long side is the open one facing the door, -1 = local -x. target: plan (x, z, h)."""
    fl = ROOMS[room]["floorZ"]
    fw = info["fw"]
    view = fr @ Vector((side * (fw / 2 - 0.30), y_view, 0.20))
    use = fr @ Vector((side * fw / 2, y_view, info["rail_top"]))
    check = fr @ Vector((side * (fw / 2 + 0.45), y_view, 0.0))
    tx, tz, th = target
    dx, dy = tx - view.x, -tz - view.y
    yaw = math.degrees(math.atan2(-dy, dx)) % 360.0     # UE yaw from plan direction (dx, dz = -dy)
    dist = math.hypot(dx, dy)
    pitch = math.degrees(math.atan2(fl + th - view.z, dist))
    HIDE_GEOM[hid] = {"room": room, "kind": "bed", "mesh": it.name, "view": view, "use": use, "check": check, "yaw": yaw, "pitch": pitch,
                      "at_floor": Vector((view.x, view.y, fl)), "front": fr @ Vector((side * fw / 2, y_view, 0.0)),
                      "fwd": (fr.to_3x3() @ Vector((side, 0, 0))).normalized(), "clear_underside_m": info["clear"], "frame": fr,
                      "target": [tx, tz, th]}


def furnish_den():
    R = "james-dungeon"
    # ── the desk in front of the player start, facing the stacker ──
    dfr = FR(R, 5.09, 3.95, 90)
    it = Item(f"furn__{R}__desk", R)
    with it.g.at(dfr):
        desk(it, 1.5, 0.7, 0.74)
    it = Item(f"furn__{R}__desk_monitors", R, "surface", floor_standing=False)
    exits = []
    with it.g.at(dfr @ T(0, 0, 0.74)):
        for sx, rot in ((0.32, -10), (-0.32, 10)):
            with it.g.at(T(sx, -0.14, 0) @ RZ(rot)):
                exits.append(monitor(it.g))
    it = Item(f"furn__{R}__desk_items", R, "surface", floor_standing=False)
    rng = it.rng
    with it.g.at(dfr @ T(0, 0, 0.74)):
        with it.g.at(T(0.02, 0.15, 0) @ RZ(-2)):
            keyboard(it.g)
        it.g.box((-0.48, 0.07, 0.0), (-0.2, 0.3, 0.003), MAT("qh_fabric", "222326"))
        with it.g.at(T(-0.34, 0.19, 0.003) @ RZ(8)):
            it.g.soft((0, 0, 0.018), (0.031, 0.058, 0.02), MAT("qh_black_plastic"), ex=0.6, ez=0.7, subdiv=2, zmin=0.0)
        with it.g.at(T(-0.6, 0.08, 0)):
            mug(it.g, "2f4a5a")
        with it.g.at(T(0.42, 0.18, 0) @ RZ(20)):     # notebook + pen
            it.g.box((-0.1, -0.14, 0.0), (0.1, 0.14, 0.012), MAT("qh_paper", "2f3b45"))
            it.g.tube([(-0.05, -0.05, 0.016), (0.07, 0.06, 0.016)], 0.004, MAT("qh_plastic", "c23b2b"), n=5)
        with it.g.at(T(-0.08, -0.25, 0) @ RZ(-5)):    # headphones on a stand
            it.g.box((-0.05, -0.04, 0.0), (0.05, 0.04, 0.01), MAT("qh_black_plastic"))
            it.g.cyl((0, 0, 0.01), 0.008, 0.26, MAT("qh_black_plastic"), n=8)
            it.g.tube([(-0.09, 0, 0.12), (-0.085, 0, 0.24), (0, 0, 0.29), (0.085, 0, 0.24), (0.09, 0, 0.12)], 0.012, MAT("qh_black_plastic"), n=6, cap=False)
            for s in (-1, 1):
                it.g.soft((s * 0.09, 0, 0.11), (0.025, 0.05, 0.055), MAT("qh_black_plastic", "2a2a2c"), ex=0.6, ez=0.6, subdiv=2)
    it = Item(f"furn__{R}__desk_lamp", R, "surface", floor_standing=False)
    with it.g.at(dfr @ T(0.6, -0.16, 0.74) @ RZ(45)):
        b = desk_lamp(it.g)
    BULBS.append({"room": R, "at": ue(b), "kind": "desk"})
    it = Item(f"furn__{R}__pc_tower", R)
    with it.g.at(dfr @ T(0.5, -0.02, 0)):
        it.g.box((-0.1, -0.23, 0.02), (0.1, 0.23, 0.47), MAT("qh_black_plastic"))
        legs4(it.g, -0.09, 0.09, -0.21, 0.21, 0.02, 0.02, MAT("qh_black_plastic"))
        it.g.box((-0.1, 0.23, 0.05), (0.1, 0.232, 0.45), MAT("qh_metal_painted", "2a2c30"))
        it.g.box((-0.1, -0.232, 0.3), (-0.06, 0.232, 0.31), MAT("qh_white_plastic", "8fb4d8"))
        it.box_ucx((-0.1, -0.23, 0.0), (0.1, 0.23, 0.47))
    it = Item(f"furn__{R}__desk_cables", R, "clutter")
    blk = MAT("qh_black_plastic")
    with it.g.at(dfr):
        pb = (0.05, -0.62, 0.0)
        it.g.box((pb[0] - 0.2, pb[1] - 0.03, 0.0), (pb[0] + 0.2, pb[1] + 0.03, 0.035), MAT("qh_white_plastic"))
        it.g.box((pb[0] - 0.05, pb[1] - 0.06, 0.0), (pb[0] + 0.05, pb[1] + 0.06, 0.004), MAT("qh_white_plastic", "dcdcd8"))   # floor box
        for k, ex in enumerate(exits):
            lp = dfr.inverted() @ ex
            pts = [(lp.x, lp.y, lp.z), (lp.x * 0.9, -0.3, 0.746), (lp.x * 0.85, -0.365, 0.747), (lp.x * 0.75, -0.385, 0.69), (lp.x * 0.5, -0.42, 0.4),
                   (pb[0] - 0.12 + 0.08 * k, pb[1] + 0.02, 0.15), (pb[0] - 0.12 + 0.08 * k, pb[1], 0.03)]
            it.g.tube(pts, 0.004, blk, n=5)
        it.g.tube([(0.5, -0.24, 0.3), (0.45, -0.38, 0.25), (0.3, -0.5, 0.06), (pb[0] + 0.1, pb[1] + 0.02, 0.03)], 0.004, blk, n=5)
        it.g.tube([(-0.55, -0.3, 0.744), (-0.57, -0.365, 0.745), (-0.6, -0.385, 0.69), (-0.5, -0.45, 0.3), (pb[0] + 0.15, pb[1] - 0.02, 0.03)], 0.003, blk, n=5)
        it.g.tube([(0.6, -0.2, 0.744), (0.6, -0.365, 0.745), (0.59, -0.385, 0.69), (0.45, -0.5, 0.2), (pb[0] + 0.18, pb[1], 0.03)], 0.003, blk, n=5)
    # the office chair: pushed back from the start point; no collision (the player capsule starts here)
    it = Item(f"furn__{R}__office_chair", R, "furniture", note="no collision: sits at the brief's player start (UE 509, 470)")
    with it.g.at(FR(R, 5.1, 4.86, 266)):
        office_chair(it.g)
    # ── lounge: TV wall (west), sofa facing it ──
    it = Item(f"furn__{R}__tv_unit", R)
    tfr = FR(R, 1.25, 3.8, 0)
    with it.g.at(tfr):
        cabinet(it, 1.6, 0.42, 0.46, "3b302a", front="tv", legs=0.1)
    it = Item(f"furn__{R}__tv", R, "surface", floor_standing=False)
    with it.g.at(tfr @ T(0, 0.2, 0.46)):
        tv(it.g, 1.23, 0.71)
        it.g.box((-0.66, 0.05, 0.0), (-0.42, 0.2, 0.06), MAT("qh_black_plastic"))          # console
        it.g.box((0.46, 0.06, 0.0), (0.68, 0.22, 0.04), MAT("qh_white_plastic", "e6e6e2"))   # second console
        with it.g.at(T(-0.25, 0.3, 0.0) @ RZ(25)):
            it.g.soft((0, 0, 0.02), (0.075, 0.045, 0.022), MAT("qh_black_plastic"), ex=0.5, ez=0.6, subdiv=2, zmin=0.0)
    it = Item(f"furn__{R}__sofa", R, "sofa")
    with it.g.at(FR(R, 3.86, 3.8, 180)):
        sofa_run(it, 2.0, 0.92, tint="4f5864")
        scatter_cushion(it.g, (0.72, 0.33, 0.62), 10, 18, 0.42, "b8a27a")
        scatter_cushion(it.g, (-0.7, 0.34, 0.62), -15, 20, 0.4, "8a3f3a")
        it.g.box((-0.2, 0.25, 0.445), (0.45, 0.8, 0.462), MAT("qh_fabric", "a39a85"))   # a throw on the seat
    it = Item(f"furn__{R}__coffee_table", R)
    with it.g.at(FR(R, 2.33, 3.8, 0)):
        coffee_table(it, 1.0, 0.55)
        g = it.g
        g.box((-0.3, -0.1, 0.42), (0.0, 0.12, 0.43), MAT("qh_paper", "c9b99a"))
        with g.at(T(0.2, 0.05, 0.42) @ RZ(30)):
            g.soft((0, 0, 0.02), (0.075, 0.045, 0.022), MAT("qh_white_plastic"), ex=0.5, ez=0.6, subdiv=2, zmin=0.0)
        with g.at(T(0.36, -0.12, 0.42)):
            mug(g, "8a3f3a")
        g.box((-0.15, -0.06, 0.118), (0.2, 0.15, 0.15), MAT("qh_paper", "3e4a5c"))
    it = Item(f"furn__{R}__rug", R, "rug")
    with it.g.at(FR(R, 2.55, 3.8, 0)):
        rug(it, 2.0, 1.6, "6f6a62", "3f3b36")
    it = Item(f"furn__{R}__floor_lamp", R)
    with it.g.at(FR(R, 3.45, 2.55, 0)):
        b = floor_lamp(it)
    BULBS.append({"room": R, "at": ue(b), "kind": "floor"})
    it = Item(f"furn__{R}__beanbag", R)
    with it.g.at(FR(R, 1.76, 5.36, 200)):
        beanbag(it, "6a2f2f")
    it = Item(f"furn__{R}__console_basket", R)
    with it.g.at(FR(R, 2.52, 5.63, 0)):
        basket(it, it.rng)
    it = Item(f"furn__{R}__bookshelf", R)
    with it.g.at(FR(R, 8.545, 5.0, 180)):
        bookshelf(it, 0.9, 1.8, 0.32, 5)
    it = Item(f"furn__{R}__floor_clutter", R, "clutter")
    with it.g.at(FR(R, 8.53, 4.34, 180) @ T(0, 0.06, 0) @ RX(8)):   # a backpack leaning on the wall
        it.g.soft((0, 0.11, 0.22), (0.15, 0.1, 0.22), MAT("qh_fabric", "2e3440"), ex=0.35, ez=0.45, subdiv=3, zmin=0.0)
        it.g.soft((0, 0.21, 0.15), (0.11, 0.04, 0.1), MAT("qh_fabric", "2e3440"), ex=0.35, ez=0.45, subdiv=2)
        it.g.tube([(-0.08, 0.03, 0.42), (-0.1, 0.0, 0.25), (-0.09, 0.02, 0.06)], 0.012, MAT("qh_fabric", "1d1f24"), n=5)
        it.g.tube([(0.08, 0.03, 0.42), (0.1, 0.0, 0.25), (0.09, 0.02, 0.06)], 0.012, MAT("qh_fabric", "1d1f24"), n=5)
    it.cut()
    with it.g.at(FR(R, 2.55, 4.98, 30)):                     # a hoodie on the floor
        it.g.soft((0, 0, 0.03), (0.28, 0.22, 0.035), MAT("qh_fabric", "5b6470"), ex=0.6, ez=0.7, subdiv=3, zmin=0.0, seed=11, wob=0.25)
        it.g.soft((0.22, 0.18, 0.02), (0.2, 0.06, 0.025), MAT("qh_fabric", "5b6470"), ex=0.6, ez=0.7, subdiv=2, zmin=0.0)
    it.cut()
    with it.g.at(FR(R, 3.3, 5.3, 95)):                       # slides
        shoe_pair(it.g, 0, 0, 0, "1d1f24", sole="2a2a2a")
    it.cut()
    with it.g.at(FR(R, 5.55, 3.9, 90)):                      # a bin under the desk
        it.g.lathe([(0.0, 0.0), (0.11, 0.0), (0.13, 0.3), (0.125, 0.3), (0.105, 0.01), (0.0, 0.01)], MAT("qh_plastic", "3a3b3e"), n=18)
        it.g.soft((0.0, 0.0, 0.29), (0.07, 0.06, 0.04), MAT("qh_paper", "e0dad0"), ex=0.6, ez=0.6, subdiv=2, seed=5, wob=0.4)
    it.cut()
    it = Item(f"furn__{R}__plant", R)
    with it.g.at(FR(R, 8.37, 1.2, 0)):
        plant(it, "spray", pot_r=0.15, pot_h=0.3, pot_t="d9d4c8", H=1.05, n_leaves=22, reach=0.17)
    # ── the built-in cupboard hide spot (east wall) ──
    hid = "james-dungeon__cupboard"
    it = Item(f"hide__{hid}", R, "hide")
    fr = FR(R, 8.545, 3.435, 180)
    with it.g.at(fr):
        y_in = robe(it, 1.4, 0.6, 2.3, hinged=True, carcass_t="e9e4da", door_t="e3ddd0", clothes=["hoodie", "jacket", "tee", "hoodie", "shirt"])
    hide_robe_record(hid, R, it, fr, 0.6, y_in, True)
    place_fixtures(R, [(2.4, 2.25), (4.9, 2.25), (7.3, 2.25), (2.4, 4.75), (4.9, 4.75), (7.3, 4.75)],
                   ac=(1.23, 3.8, 0, 2.2), gpos=[(1.23, 4.72, 0), (8.56, 1.7, 180), (3.1, 5.97, 270)])


def furnish_james_bedroom():
    R = "james-bedroom"
    hid = "james-bedroom__bed"
    it = Item(f"hide__{hid}", R, "bed")
    fr = FR(R, 2.05, 6.105, 90)
    with it.g.at(fr):
        info = bed(it, "double", head_t="4a5260", frame_t="6d5440", duvet_t="3f4a5c", throw_t="9a8a6f")
    # open long side = local -x (east, toward the door b3-door); camera near the foot, aimed at the door
    o = OPEN["b3-door"]
    hide_bed_record(hid, R, it, fr, info, -1, 7.75 - 6.105, (o["mid"][0], o["mid"][1], 0.6))
    it = Item(f"furn__{R}__bedside", R)
    bfr = FR(R, 3.07, 6.105, 90)
    with it.g.at(bfr):
        cabinet(it, 0.46, 0.4, 0.55, "6d5440", front="drawers", n=2, legs=0.12)
    it = Item(f"furn__{R}__bedside_items", R, "surface", floor_standing=False)
    with it.g.at(bfr @ T(0.08, 0.2, 0.55)):
        b = table_lamp(it.g, "3f4a5c", "e8dcc4")
    with it.g.at(bfr @ T(-0.12, 0.25, 0.55) @ RZ(12)):
        it.g.box((-0.07, -0.1, 0.0), (0.07, 0.1, 0.03), MAT("qh_paper", "8a3f3a"))
        it.g.box((-0.035, -0.075, 0.03), (0.035, 0.075, 0.038), MAT("qh_black_plastic"))
        it.g.box((-0.034, -0.073, 0.038), (0.034, 0.073, 0.0385), MAT("qh_screen"))
    BULBS.append({"room": R, "at": ue(b), "kind": "bedside"})
    it = Item(f"furn__{R}__chair_clothes", R)
    with it.g.at(FR(R, 0.93, 6.45, 72)):
        dining_chair(it, "3b302a")
        garment_draped(it.g, -0.225, 0.87, "6b2f2f")
        it.g.soft((0.0, 0.02, 0.5), (0.17, 0.15, 0.03), MAT("qh_fabric", "445a73"), ex=0.2, ez=0.5, subdiv=2)   # jeans on the seat
        with it.g.at(T(0.08, 0.2, 0.48) @ RX(-70)):
            it.g.box((-0.06, 0.0, -0.01), (0.06, 0.32, 0.02), MAT("qh_fabric", "445a73"))
    it = Item(f"furn__{R}__chest_of_drawers", R)
    cfr = FR(R, 0.45, 9.4, 0)
    with it.g.at(cfr):
        cabinet(it, 0.9, 0.45, 0.9, "c9b28e", front="drawers", n=4, plinth=0.06)
    it = Item(f"furn__{R}__chest_items", R, "surface", floor_standing=False)
    with it.g.at(cfr @ T(0, 0, 0.9)):
        folded_stack(it.g, -0.2, 0.22, 0.0, 0.3, 0.28, 3, it.rng)
        it.g.box((0.12, 0.08, 0.0), (0.36, 0.3, 0.05), MAT("qh_black_plastic"))       # a speaker
        it.g.box((0.15, 0.3, 0.012), (0.33, 0.301, 0.038), MAT("qh_metal_painted", "555a60"))
        with it.g.at(T(0.02, 0.32, 0) @ RZ(-20)):
            it.g.cyl((0, 0, 0), 0.03, 0.18, MAT("qh_plastic", "d0d0cc"), n=12)        # deodorant
    hid = "james-bedroom__robe"
    it = Item(f"hide__{hid}", R, "hide")
    fr = FR(R, 1.87, 9.924, 270)
    with it.g.at(fr):
        y_in = robe(it, 1.78, 0.62, 2.3, clothes=["shirt", "hoodie", "jacket", "tee", "hoodie", "shirt", "tee"])
    hide_robe_record(hid, R, it, fr, 0.62, y_in, False)
    it = Item(f"furn__{R}__shoes", R, "clutter")
    with it.g.at(FR(R, 1.25, 8.98, 250)):
        shoe_pair(it.g, 0, 0, 0, "1d1f24")
    it.cut()
    with it.g.at(FR(R, 2.5, 9.02, 285)):
        shoe_pair(it.g, 0, 0, 0, "c8c3b8", spread=0.15)
    it.cut()
    with it.g.at(FR(R, 3.35, 8.2, 200)):
        with it.g.at(T(0, 0, 0) @ RZ(0)):
            shoe(it.g, "8a3f3a")
        with it.g.at(T(0.16, 0.1, 0) @ RZ(70)):
            with it.g.at(T(0, 0, 0.05) @ RY(88)):
                shoe(it.g, "8a3f3a")
    it = Item(f"furn__{R}__rug", R, "rug")
    with it.g.at(FR(R, 3.25, 7.45, 0)):
        rug(it, 1.3, 0.7, "a39a85", "6f6a62")
    place_fixtures(R, [(1.0, 7.0), (3.1, 7.05), (1.0, 8.95), (3.15, 8.9)], fan=(2.05, 7.95, 2.42),
                   gpos=[(3.45, 6.09, 90), (3.785, 7.6, 180), (0.43, 6.55, 0)])


def furnish_spare():
    R = "spare-bedroom"
    hid = "spare-bedroom__robe"
    it = Item(f"hide__{hid}", R, "hide")
    fr = FR(R, 2.1, 16.344, 90)
    with it.g.at(fr):
        y_in = robe(it, 1.8, 0.62, 2.3, carcass_t="efebe3", door_t="ddd6c8", clothes=["coat", "shirt", "jacket", "dress", "shirt"])
    hide_robe_record(hid, R, it, fr, 0.62, y_in, False)
    it = Item(f"furn__{R}__bed", R, "bed")
    with it.g.at(FR(R, 0.775, 19.69, 0)):
        bed(it, "single", frame_t="c9b28e", duvet_t="b8b2a6", linen_t="ece9e2")
    it = Item(f"furn__{R}__boxes", R)
    rng = it.rng
    card = MAT("qh_paper", "b08d5e")
    card2 = MAT("qh_paper", "a5835a")
    tape = MAT("qh_plastic", "c8b48a")
    for (cx, cz, yaw) in ((3.42, 16.66, 3), (0.82, 16.62, 0)):
        with it.g.at(FR(R, cx, cz, 90 + yaw)):
            zz = 0.0
            for k, (w, d, h) in enumerate(((0.6, 0.55, 0.42), (0.5, 0.45, 0.36), (0.42, 0.36, 0.3))):
                jx = rng.uniform(-0.03, 0.03)
                it.g.box((-w / 2 + jx, -d / 2, zz), (w / 2 + jx, d / 2, zz + h), card if k % 2 == 0 else card2)
                it.g.box((-w / 2 + jx - 0.001, -0.025, zz + h), (w / 2 + jx + 0.001, 0.025, zz + h + 0.001), tape)
                zz += h
            it.box_ucx((-0.33, -0.3, 0.0), (0.33, 0.3, zz))
        it.cut()
    with it.g.at(FR(R, 2.62, 18.22, 75)):
        it.g.box((-0.25, -0.2, 0.0), (0.25, 0.2, 0.32), card)
        it.g.box((-0.251, -0.025, 0.32), (0.251, 0.025, 0.321), tape)
        it.box_ucx((-0.25, -0.2, 0.0), (0.25, 0.2, 0.32))
    it.cut()
    place_fixtures(R, [(1.3, 17.7), (2.9, 17.7), (1.3, 19.5), (2.75, 19.0)], fan=(2.1, 18.35, 2.42), gpos=[(3.785, 17.8, 180), (2.9, 20.229, 270)])


def furnish_foyer():
    R = "foyer"
    it = Item(f"furn__{R}__console", R)
    cfr = FR(R, 0.445, 23.8, 0)
    with it.g.at(cfr):
        g = it.g
        wd = MAT("qh_wood", "4a3a2e")
        g.box((-0.6, 0.0, 0.775), (0.6, 0.34, 0.8), wd)
        legs4(g, -0.58, 0.58, 0.01, 0.33, 0.775, 0.035, wd)
        g.box((-0.56, 0.03, 0.18), (0.56, 0.31, 0.2), wd)
        it.box_ucx((-0.6, 0.0, 0.0), (0.6, 0.34, 0.8))
    it = Item(f"furn__{R}__console_items", R, "surface", floor_standing=False)
    with it.g.at(cfr @ T(0, 0, 0.8)):
        g = it.g
        g.lathe([(0.0, 0.0), (0.05, 0.0), (0.12, 0.05), (0.115, 0.05), (0.045, 0.008), (0.0, 0.008)], MAT("qh_ceramic", "2f4a5a"), n=20, center=(0.0, 0.17, 0.0))
        g.box((0.0, 0.15, 0.01), (0.05, 0.18, 0.016), MAT("qh_metal_painted", "b8b0a0"))
        b = None
        with g.at(T(-0.4, 0.19, 0)):
            b = table_lamp(g, "c9b99a", "efe3cc", 0.4)
        with g.at(T(0.38, 0.17, 0)):
            g.lathe([(0.0, 0.0), (0.04, 0.0), (0.05, 0.1), (0.03, 0.18), (0.024, 0.2), (0.02, 0.2), (0.0, 0.03)], MAT("qh_ceramic", "d9d4c8"), n=16)
            for k in range(5):
                g.tube([(0, 0, 0.18), (0.03 * math.cos(k * 1.3), 0.03 * math.sin(k * 1.3), 0.32 + 0.03 * k)], 0.003, MAT("qh_leaf", "5d7d45"), n=4)
        g.box((0.1, 0.05, 0.0), (0.3, 0.3, 0.02), MAT("qh_paper", "d6cdb8"))   # mail
    BULBS.append({"room": R, "at": ue(b), "kind": "table"})
    it = Item(f"furn__{R}__mirror", R, "wall", floor_standing=False)
    with it.g.at(FR(R, 0.432, 23.8, 0)):
        it.g.box((-0.36, 0.0, 1.12), (0.36, 0.025, 2.02), MAT("qh_wood", "2a211b"))
        it.g.box((-0.32, 0.025, 1.16), (0.32, 0.028, 1.98), MAT("qh_mirror"))
    it = Item(f"furn__{R}__coat_rack", R, floor_standing=False)
    with it.g.at(FR(R, 0.432, 25.5, 0)):
        g = it.g
        g.box((-0.5, 0.0, 1.7), (0.5, 0.022, 1.82), MAT("qh_wood", "4a3a2e"))
        rng = it.rng
        for k, x in enumerate((-0.4, -0.2, 0.0, 0.2, 0.4)):
            g.tube([(x, 0.022, 1.76), (x, 0.08, 1.78), (x, 0.09, 1.8)], 0.01, MAT("qh_metal_painted", "1e1f22"), n=6)
            kind = ("jacket", "coat", None, "hoodie", "jacket")[k]
            if kind:
                with g.at(T(x, 0.07, 1.79) @ RZ(90 + rng.uniform(-4, 4))):
                    garment(g, kind, ("1d1f24", "7a5c44", None, "5b6470", "3d4b3a")[k], rng)
        with g.at(T(0.0, 0.05, 1.7)):   # a cap and a tote bag
            g.soft((0, 0.09, 0.0), (0.09, 0.1, 0.05), MAT("qh_fabric", "8a3f3a"), ex=0.6, ez=0.6, subdiv=2, zmin=0.0)
            g.box((-0.12, 0.04, -0.5), (0.12, 0.1, -0.12), MAT("qh_fabric", "c9b99a"))
            g.tube([(-0.08, 0.06, -0.12), (0.0, 0.04, 0.05), (0.08, 0.06, -0.12)], 0.006, MAT("qh_fabric", "c9b99a"), n=5)
        it.box_ucx((-0.5, 0.0, 0.85), (0.5, 0.2, 1.85))
    it = Item(f"furn__{R}__shoe_rack", R)
    with it.g.at(FR(R, 0.445, 26.75, 0)):
        g = it.g
        wd = MAT("qh_wood", "6d5440")
        for x in (-0.45, 0.43):
            g.box((x, 0.0, 0.0), (x + 0.02, 0.32, 0.5), wd)
        for z in (0.06, 0.28, 0.48):
            for k in range(4):
                g.box((-0.43, 0.02 + k * 0.075, z), (0.43, 0.07 + k * 0.075, z + 0.018), wd)
        rng = it.rng
        for z, xs in ((0.078, (-0.3, 0.0, 0.3)), (0.298, (-0.28, 0.05, 0.3))):
            for x in xs:
                with g.at(T(x, 0.16, z) @ RZ(rng.uniform(-6, 6)) @ RZ(180)):
                    shoe_pair(g, 0, 0, 0, rng.choice(["1d1f24", "8a3f3a", "c8c3b8", "445a73", "7a5c44"]), spread=0.12)
        it.box_ucx((-0.45, 0.0, 0.0), (0.45, 0.32, 0.5))
    it = Item(f"furn__{R}__shoes_floor", R, "clutter")
    with it.g.at(FR(R, 1.0, 27.0, 30)):
        shoe_pair(it.g, 0, 0, 0, "2e3440")
    it = Item(f"furn__{R}__rug", R, "rug")
    with it.g.at(FR(R, 1.6, 24.9, 90)):
        rug(it, 1.0, 3.8, "7a6a4f", "3e3a33")
    it = Item(f"furn__{R}__plant", R)
    with it.g.at(FR(R, 0.92, 22.6, 0)):
        plant(it, "fig", pot_r=0.2, pot_h=0.4, pot_t="2a2b2d", H=1.75, n_leaves=34)
    place_fixtures(R, [(1.1, 21.2), (2.5, 21.25), (1.35, 23.6), (1.35, 26.2), (3.15, 24.9)], gpos=[(0.43, 24.6, 0), (0.43, 21.4, 0)])


def furnish_landing():
    R = "passage-ff"
    it = Item(f"furn__{R}__bench", R)
    with it.g.at(FR(R, 1.55, 20.315, 90)):
        g = it.g
        wd = MAT("qh_wood", "8a6a4a")
        g.box((-0.6, 0.0, 0.41), (0.6, 0.4, 0.45), wd)
        for x in (-0.56, 0.52):
            g.box((x, 0.02, 0.0), (x + 0.04, 0.38, 0.41), wd)
        g.box((-0.52, 0.18, 0.1), (0.52, 0.2, 0.14), wd)
        g.soft((0.0, 0.2, 0.47), (0.55, 0.17, 0.025), MAT("qh_fabric", "8a8f96"), ex=0.15, ez=0.5, subdiv=3)
        scatter_cushion(g, (-0.38, 0.17, 0.63), 8, 14, 0.38, "b8a27a")
        g.box((0.15, 0.05, 0.495), (0.4, 0.3, 0.53), MAT("qh_paper", "3e4a5c"))
        g.box((0.18, 0.08, 0.53), (0.38, 0.27, 0.55), MAT("qh_paper", "c9b99a"))
        it.g.lathe([(0.0, 0.0), (0.16, 0.0), (0.19, 0.3), (0.18, 0.3), (0.15, 0.012), (0.0, 0.012)], MAT("qh_wood", "a68b62"), n=18, center=(0.3, 0.2, 0.0))
        it.box_ucx((-0.6, 0.0, 0.0), (0.6, 0.4, 0.55))
    it = Item(f"furn__{R}__side_table", R)
    with it.g.at(FR(R, 0.68, 20.6, 0)):
        g = it.g
        wd = MAT("qh_wood", "4a3a2e")
        g.cyl((0, 0, 0.53), 0.2, 0.025, wd, n=24)
        g.cyl((0, 0, 0.0), 0.15, 0.02, wd, n=20)
        g.cyl((0, 0, 0.02), 0.025, 0.51, wd, n=10)
        it.box_ucx((-0.2, -0.2, 0.0), (0.2, 0.2, 0.555))
    it = Item(f"furn__{R}__side_table_plant", R, "surface", floor_standing=False)
    with it.g.at(FR(R, 0.68, 20.6, 0, 0.555)):
        plant(it, "spray", pot_r=0.08, pot_h=0.14, pot_t="e9e6df", H=0.42, n_leaves=14)
        it.ucx = []
    place_fixtures(R, [(1.2, 21.2), (3.15, 21.2), (4.6, 21.3), (4.6, 24.1), (4.6, 26.9)], gpos=[(5.215, 25.4, 180), (0.43, 21.6, 0)])

    R = "library-hallway"
    for k, (x, z, W, yaw) in enumerate(((1.945, 16.425, 1.25, 0), (1.945, 17.675, 1.25, 0), (5.145, 14.875, 1.25, 180), (5.145, 19.41, 1.38, 180))):
        it = Item(f"furn__{R}__bookshelf_{k + 1}", R)
        with it.g.at(FR(R, x, z, yaw)):
            bookshelf(it, W, 2.1, 0.32, 7, tint=("c9b28e" if k < 2 else "4a3a2e"))
    it = Item(f"furn__{R}__window_seat", R, "windowseat")
    with it.g.at(FR(R, 5.145, 17.14, 180)):
        g = it.g
        W = 2.88
        g.box((-W / 2, 0.0, 0.0), (W / 2, 0.42, 0.06), MAT("qh_black_plastic", "2a2a2a"))
        g.box((-W / 2, 0.0, 0.06), (W / 2, 0.40, 0.4), MAT("qh_wood", "e3ddd0"))
        g.box((-W / 2 - 0.005, 0.0, 0.4), (W / 2 + 0.005, 0.43, 0.42), MAT("qh_wood", "c9b28e"))
        for k in range(3):
            g.box((-W / 2 + k * W / 3 + 0.004, 0.40, 0.075), (-W / 2 + (k + 1) * W / 3 - 0.004, 0.415, 0.385), MAT("qh_wood", "e3ddd0"))
        g.soft((0.0, 0.215, 0.465), (W / 2 - 0.02, 0.2, 0.045), MAT("qh_fabric", "445a73"), ex=0.12, ez=0.5, subdiv=3)
        scatter_cushion(g, (-1.1, 0.17, 0.69), 5, 12, 0.42, "c9b99a")
        scatter_cushion(g, (-0.65, 0.18, 0.67), -8, 12, 0.38, "b5653f")
        scatter_cushion(g, (1.15, 0.2, 0.62), 82, 8, 0.36, "8a8f96")
        g.box((0.2, 0.15, 0.51), (0.38, 0.4, 0.54), MAT("qh_paper", "6b4f3f"))
        it.box_ucx((-W / 2, 0.0, 0.0), (W / 2, 0.43, 0.5))
    it = Item(f"furn__{R}__rug", R, "rug")
    with it.g.at(FR(R, 3.6, 16.8, 90)):
        rug(it, 1.1, 3.0, "8c7b6a", "4a3f35")
    place_fixtures(R, [(3.6, 14.9), (3.6, 16.6), (3.6, 18.3), (3.6, 19.75)], gpos=[(5.16, 15.57, 180), (2.595, 19.95, 0)])


def furnish_living():
    R = "upstairs-living"
    fl = ROOMS[R]["floorZ"]
    # ── kitchen: bench run on the west wall, fridge by the scullery way, island + stools ──
    it = Item(f"furn__{R}__kitchen_bench", R)
    kfr = FR(R, 0.445, 7.075, 0)
    L, D, H = 2.95, 0.62, 0.9
    cook_x, sink_x = 6.4 - 7.075, 7.95 - 7.075
    with it.g.at(kfr):
        g = it.g
        body = MAT("qh_wood", "e8e4da")
        door = MAT("qh_wood", "3f4a4f")
        top = MAT("qh_ceramic", "d9d5cc")
        met = MAT("qh_metal_painted", "b8bcc0")
        g.box((-L / 2, 0.0, 0.0), (L / 2, D - 0.07, 0.12), MAT("qh_black_plastic", "2a2a2a"))
        g.box((-L / 2, 0.0, 0.12), (L / 2, D - 0.04, H - 0.035), body)
        nd = 5
        w = L / nd
        for i in range(nd):
            xa, xb = -L / 2 + i * w, -L / 2 + (i + 1) * w
            if xa <= cook_x <= xb:
                for k in range(3):
                    za, zb = 0.125 + k * 0.235, 0.125 + (k + 1) * 0.235 - 0.004
                    g.box((xa + 0.003, D - 0.04, za), (xb - 0.003, D - 0.02, zb), door)
                    g.box(((xa + xb) / 2 - 0.12, D - 0.02, zb - 0.03), ((xa + xb) / 2 + 0.12, D, zb - 0.018), met)
            else:
                g.box((xa + 0.003, D - 0.04, 0.125), (xb - 0.003, D - 0.02, H - 0.04), door)
                g.box((xa + 0.02, D - 0.02, H - 0.07), (xa + 0.22, D, H - 0.058), met)
        sx0, sx1, sy0, sy1 = sink_x - 0.3, sink_x + 0.3, 0.12, 0.5
        z0, z1 = H - 0.035, H
        g.box((-L / 2, 0.0, z0), (sx0, D + 0.01, z1), top)
        g.box((sx1, 0.0, z0), (L / 2, D + 0.01, z1), top)
        g.box((sx0, 0.0, z0), (sx1, sy0, z1), top)
        g.box((sx0, sy1, z0), (sx1, D + 0.01, z1), top)
        bz = z1 - 0.2
        st = MAT("qh_metal_painted", "a9adb2")
        g.poly([(sx0, sy0, bz), (sx1, sy0, bz), (sx1, sy1, bz), (sx0, sy1, bz)], st, (0, 0, 1))
        g.poly([(sx0, sy0, bz), (sx1, sy0, bz), (sx1, sy0, z1), (sx0, sy0, z1)], st, (0, 1, 0))
        g.poly([(sx0, sy1, bz), (sx1, sy1, bz), (sx1, sy1, z1), (sx0, sy1, z1)], st, (0, -1, 0))
        g.poly([(sx0, sy0, bz), (sx0, sy1, bz), (sx0, sy1, z1), (sx0, sy0, z1)], st, (1, 0, 0))
        g.poly([(sx1, sy0, bz), (sx1, sy1, bz), (sx1, sy1, z1), (sx1, sy0, z1)], st, (-1, 0, 0))
        g.cyl((sink_x, 0.31, bz), 0.025, 0.002, MAT("qh_metal_painted", "6d7176"), n=12)
        g.tube([(sink_x, 0.07, z1), (sink_x, 0.07, z1 + 0.3), (sink_x, 0.12, z1 + 0.36), (sink_x, 0.2, z1 + 0.33), (sink_x, 0.22, z1 + 0.24)], 0.013, st, n=8)
        g.cyl((sink_x + 0.07, 0.07, z1), 0.02, 0.06, st, n=10)
        g.box((cook_x - 0.3, 0.06, z1), (cook_x + 0.3, 0.58, z1 + 0.006), MAT("qh_black_plastic", "121214"))
        for bx, by, br in ((-0.14, 0.17, 0.085), (0.14, 0.17, 0.07), (-0.14, 0.43, 0.07), (0.14, 0.43, 0.095)):
            g.lathe([(br, z1 + 0.006), (br, z1 + 0.0065), (br - 0.006, z1 + 0.0065), (br - 0.006, z1 + 0.006)], MAT("qh_plastic", "3a3b3e"), n=24, closed=True, center=(cook_x + bx, by, 0.0))
        it.box_ucx((-L / 2, 0.0, 0.0), (L / 2, D + 0.01, H))
    it = Item(f"furn__{R}__range_hood", R, "fixture_wall", floor_standing=False)
    ctop = {y: min(RAYS(0.445 + y, 6.4 + xx, fl) for xx in (-0.14, 0.14)) - fl - 0.004 for y in (0.002, 0.26)}
    with it.g.at(kfr @ T(cook_x, 0.0, 0.0)):
        g = it.g
        st = MAT("qh_metal_painted", "b8bcc0")
        g.box((-0.3, 0.002, 1.56), (0.3, 0.5, 1.64), st)
        g.box((-0.29, 0.03, 1.555), (0.29, 0.48, 1.56), MAT("qh_metal_painted", "6d7176"))
        y0_, y1_ = 0.002, 0.26
        g.box8([(-0.14, y0_, 1.64), (0.14, y0_, 1.64), (0.14, y1_, 1.64), (-0.14, y1_, 1.64),
                (-0.14, y0_, ctop[y0_]), (0.14, y0_, ctop[y0_]), (0.14, y1_, ctop[y1_]), (-0.14, y1_, ctop[y1_])], st)
    it = Item(f"furn__{R}__bench_items", R, "surface", floor_standing=False)
    with it.g.at(kfr @ T(0, 0, H)):
        g = it.g
        with g.at(T(-0.08, 0.32, 0)):            # kettle
            wh = MAT("qh_white_plastic", "e8e6e0")
            g.cyl((0, 0, 0), 0.085, 0.02, MAT("qh_black_plastic"), n=16)
            g.lathe([(0.0, 0.02), (0.08, 0.02), (0.085, 0.12), (0.07, 0.2), (0.035, 0.235), (0.0, 0.235)], wh, n=18)
            g.tube([(-0.06, 0, 0.2), (-0.12, 0, 0.2), (-0.12, 0, 0.06), (-0.075, 0, 0.05)], 0.014, MAT("qh_black_plastic"), n=6)
            g.tube([(0.07, 0, 0.14), (0.12, 0, 0.19)], [0.022, 0.012], wh, n=8)
        with g.at(T(0.35, 0.22, 0) @ RZ(8)):     # chopping board
            g.box((-0.2, -0.14, 0.0), (0.2, 0.14, 0.02), MAT("qh_wood", "b08a5e"))
        with g.at(T(1.25, 0.25, 0)):             # dish rack
            g.box((-0.18, -0.13, 0.0), (0.18, 0.13, 0.012), MAT("qh_white_plastic", "d6d6d2"))
            for k in range(5):
                g.box((-0.15 + k * 0.06, -0.1, 0.012), (-0.145 + k * 0.06, 0.1, 0.12), MAT("qh_white_plastic", "d6d6d2"))
            for k in range(3):
                with g.at(T(-0.12 + k * 0.06, 0.0, 0.11) @ RY(80)):
                    g.cyl((0, 0, -0.005), 0.1, 0.01, MAT("qh_ceramic", "e9e6df"), n=20)
        with g.at(T(-1.3, 0.35, 0)):             # utensil jar, oil bottle
            g.lathe([(0.0, 0.0), (0.055, 0.0), (0.055, 0.15), (0.05, 0.15), (0.05, 0.01), (0.0, 0.01)], MAT("qh_ceramic", "2f4a5a"), n=14)
            for k in range(4):
                g.tube([(0, 0, 0.02), (0.02 * math.cos(k * 1.6), 0.02 * math.sin(k * 1.6), 0.3)], 0.007, MAT("qh_wood", "b08a5e"), n=4)
            g.cyl((0.13, 0.03, 0.0), 0.03, 0.22, MAT("qh_plastic", "8a7a2a"), n=12)
    it = Item(f"furn__{R}__fridge", R)
    ffr = FR(R, 0.445, 9.0, 0)
    with it.g.at(ffr):
        g = it.g
        st = MAT("qh_metal_painted", "c5c8cc")
        g.box((-0.4, 0.0, 0.02), (0.4, 0.66, 1.8), st)
        legs4(g, -0.38, 0.38, 0.02, 0.62, 0.02, 0.04, MAT("qh_black_plastic"))
        g.box((-0.398, 0.66, 1.2), (0.398, 0.72, 1.795), st)
        g.box((-0.398, 0.66, 0.03), (0.398, 0.72, 1.195), st)
        for z0_, z1_ in ((1.28, 1.7), (0.7, 1.12)):
            g.box((0.33, 0.72, z0_), (0.35, 0.75, z1_), MAT("qh_black_plastic", "2a2a2c"))
        it.box_ucx((-0.4, 0.0, 0.0), (0.4, 0.75, 1.8))
    fc = ffr @ Vector((0.0, 0.36, 0.9))
    FRIDGE.update({"room": R, "at": ue(fc), "size_cm": [80, 72, 180], "yaw": 0.0})
    it = Item(f"furn__{R}__island", R)
    ifr = FR(R, 2.64, 7.4, 0)
    with it.g.at(ifr):
        g = it.g
        Li, Dt, Dc = 2.2, 0.98, 0.62
        body = MAT("qh_wood", "3f4a4f")
        top = MAT("qh_ceramic", "d9d5cc")
        g.box((-Li / 2 + 0.04, -Dt / 2 + 0.06, 0.0), (Li / 2 - 0.04, -Dt / 2 + Dc, 0.12), MAT("qh_black_plastic", "2a2a2a"))
        g.box((-Li / 2 + 0.04, -Dt / 2 + 0.02, 0.12), (Li / 2 - 0.04, -Dt / 2 + Dc, 0.865), body)
        for k in range(4):
            xa = -Li / 2 + 0.04 + k * (Li - 0.08) / 4
            xb = xa + (Li - 0.08) / 4
            g.box((xa + 0.003, -Dt / 2, 0.125), (xb - 0.003, -Dt / 2 + 0.02, 0.86), body)
            g.box((xa + 0.02, -Dt / 2 - 0.016, 0.8), (xa + 0.2, -Dt / 2, 0.812), MAT("qh_metal_painted", "b8bcc0"))
        for s in (-1, 1):
            g.box((s * Li / 2 - (0.04 if s > 0 else 0.0), -Dt / 2, 0.0), (s * Li / 2 + (0.0 if s > 0 else 0.04), Dt / 2, 0.865), top)
        g.box((-Li / 2, -Dt / 2, 0.865), (Li / 2, Dt / 2, 0.9), top)
        it.box_ucx((-Li / 2, -Dt / 2, 0.0), (Li / 2, Dt / 2, 0.9))
    it = Item(f"furn__{R}__island_items", R, "surface", floor_standing=False)
    with it.g.at(ifr @ T(0.3, 0.05, 0.9)):
        g = it.g
        g.lathe([(0.0, 0.0), (0.07, 0.0), (0.15, 0.07), (0.145, 0.072), (0.065, 0.01), (0.0, 0.01)], MAT("qh_ceramic", "3f4a4f"), n=24)
        rng = it.rng
        for k in range(7):
            a = k * 2.1
            rr = 0.07 if k < 5 else 0.0
            col = rng.choice([("qh_ceramic", "c23b2b"), ("qh_ceramic", "d9a43a"), ("qh_ceramic", "7a9a3a"), ("qh_ceramic", "e0b030")])
            g.sphere((rr * math.cos(a), rr * math.sin(a), 0.05 + (0.05 if k >= 5 else 0.0) + 0.01 * (k % 2)), 0.04, MAT(*col), n=10, rings=6)
        with g.at(T(-0.15, 0.06, 0) @ RZ(80)):     # bananas
            for k in range(3):
                g.tube([(0.0, 0.0 + 0.025 * k, 0.025), (0.08, 0.02 + 0.025 * k, 0.03), (0.15, 0.06 + 0.025 * k, 0.045)], [0.004, 0.018, 0.006], MAT("qh_ceramic", "e0c040"), n=6)
        g.box((-0.75, 0.1, 0.0), (-0.45, 0.32, 0.012), MAT("qh_paper", "e0dad0"))
    for k, z in enumerate((6.75, 7.4, 8.05)):
        it = Item(f"furn__{R}__stool_{k + 1}", R)
        with it.g.at(FR(R, 3.22, z, 180 + 10 * (k - 1))):
            stool(it)
    # ── lounge (north-east): L-sofa facing the TV on the east wall ──
    it = Item(f"furn__{R}__sofa_l", R, "sofa")
    it.use_ucx_fp = True
    with it.g.at(FR(R, 5.25, 7.5, 0)):
        sofa_run(it, 2.8, 0.95, arm_l=True, arm_r=False, tint="7d7468", seats=3, end_back_r=True)
        scatter_cushion(it.g, (-0.95, 0.34, 0.63), 0, 18, 0.42, "3d4b3a")
        scatter_cushion(it.g, (1.12, 0.36, 0.63), 40, 18, 0.4, "b5653f")
    with it.g.at(FR(R, 6.675, 8.9, 270)):
        sofa_run(it, 0.95, 0.9, arm_l=False, arm_r=True, tint="7d7468", seats=1)
        it.g.box((-0.4, 0.3, 0.445), (0.3, 0.85, 0.465), MAT("qh_fabric", "c9b99a"))
    it = Item(f"furn__{R}__coffee_table", R)
    with it.g.at(FR(R, 6.95, 7.1, 0)):
        coffee_table(it, 1.0, 0.62, 0.4, "8a6a4a")
        with it.g.at(T(-0.2, 0.0, 0.4)):
            it.g.box((-0.15, -0.11, 0.0), (0.15, 0.11, 0.02), MAT("qh_paper", "c9b99a"))
            it.g.box((-0.13, -0.1, 0.02), (0.13, 0.1, 0.035), MAT("qh_paper", "394234"))
        with it.g.at(T(0.25, 0.1, 0.4)):
            mug(it.g, "e9e6df")
        it.g.lathe([(0.0, 0.0), (0.05, 0.0), (0.13, 0.05), (0.125, 0.052), (0.045, 0.008), (0.0, 0.008)], MAT("qh_ceramic", "b5653f"), n=20, center=(0.3, -0.15, 0.4))
    tfr = FR(R, 8.523, 7.3, 180)
    it = Item(f"furn__{R}__tv_unit", R)
    with it.g.at(tfr):
        cabinet(it, 1.8, 0.42, 0.45, "8a6a4a", front="tv", legs=0.12)
    it = Item(f"furn__{R}__tv", R, "surface", floor_standing=False)
    with it.g.at(tfr @ T(0, 0.2, 0.45)):
        tv(it.g, 1.45, 0.83)
        it.g.box((0.45, 0.05, 0.0), (0.75, 0.25, 0.06), MAT("qh_black_plastic"))
        with it.g.at(T(-0.6, 0.2, 0)):
            plant(it, "spray", pot_r=0.07, pot_h=0.12, pot_t="e9e6df", H=0.38, n_leaves=12)
    it.ucx = []
    it = Item(f"furn__{R}__armchair", R)
    with it.g.at(FR(R, 7.75, 9.65, 253) @ T(0, -0.42, 0)):
        sofa_run(it, 0.85, 0.85, tint="8a3f3a", seats=1)
        scatter_cushion(it.g, (0.0, 0.33, 0.62), 0, 16, 0.38, "c9b99a")
    it = Item(f"furn__{R}__rug", R, "rug")
    with it.g.at(FR(R, 6.85, 7.35, 0)):
        rug(it, 2.3, 1.9, "9c958b", "5f5a52")
    # ── dining ──
    dfr = FR(R, 4.6, 11.6, 90)
    it = Item(f"furn__{R}__dining_table", R)
    with it.g.at(dfr):
        g = it.g
        wd = MAT("qh_wood", "6d5440")
        g.box((-1.0, -0.475, 0.71), (1.0, 0.475, 0.75), wd)
        legs4(g, -0.95, 0.95, -0.42, 0.42, 0.71, 0.07, wd)
        g.box((-0.88, -0.39, 0.63), (0.88, -0.37, 0.71), wd)
        g.box((-0.88, 0.37, 0.63), (0.88, 0.39, 0.71), wd)
        it.box_ucx((-1.0, -0.475, 0.0), (1.0, 0.475, 0.75))
    it = Item(f"furn__{R}__dining_items", R, "surface", floor_standing=False)
    with it.g.at(dfr @ T(0, 0, 0.75)):
        g = it.g
        g.box((-0.45, -0.12, 0.0), (0.45, 0.12, 0.004), MAT("qh_linen", "c9bfae"))
        g.lathe([(0.0, 0.0), (0.06, 0.0), (0.075, 0.12), (0.04, 0.24), (0.032, 0.25), (0.028, 0.25), (0.0, 0.02)], MAT("qh_ceramic", "2f4a5a"), n=16)
        for k in range(6):
            g.tube([(0, 0, 0.22), (0.05 * math.cos(k), 0.05 * math.sin(k), 0.42 + 0.02 * k)], 0.003, MAT("qh_leaf", "5d7d45"), n=4)
        g.box((0.55, -0.3, 0.0), (0.8, -0.05, 0.015), MAT("qh_paper", "d6cdb8"))
        with g.at(T(-0.6, 0.2, 0)):
            mug(g, "c9b99a")
    for k, (lx, side) in enumerate(((-0.65, -1), (0.0, -1), (0.65, -1), (-0.65, 1), (0.0, 1), (0.65, 1))):
        it = Item(f"furn__{R}__dining_chair_{k + 1}", R)
        jy = it.rng.uniform(-0.04, 0.06)
        with it.g.at(dfr @ T(lx + it.rng.uniform(-0.03, 0.03), side * (0.475 + 0.27 + jy), 0) @ RZ(0 if side < 0 else 180) @ RZ(it.rng.uniform(-5, 5))):
            dining_chair(it, "6d5440", pad_t="8a8f96")
    it = Item(f"furn__{R}__sideboard", R)
    sfr = FR(R, 8.523, 11.8, 180)
    with it.g.at(sfr):
        cabinet(it, 1.6, 0.42, 0.75, "3b302a", front="doors", n=4, legs=0.14)
    it = Item(f"furn__{R}__sideboard_items", R, "surface", floor_standing=False)
    with it.g.at(sfr @ T(0, 0, 0.75)):
        b = None
        with it.g.at(T(0.55, 0.2, 0)):
            b = table_lamp(it.g, "b5653f", "efe3cc", 0.46)
        with it.g.at(T(-0.45, 0.18, 0)):
            for k in range(6):
                it.g.box((-0.12 + 0.035 * k, -0.08, 0.0), (-0.12 + 0.035 * k + 0.03, 0.08, 0.2 + 0.015 * (k % 3)), MAT("qh_paper", BOOKS[k * 2 % len(BOOKS)]))
        it.g.box((-0.05, 0.05, 0.0), (0.2, 0.08, 0.25), MAT("qh_wood", "2a211b"))   # a framed photo
        it.g.box((-0.03, 0.08, 0.02), (0.18, 0.082, 0.23), MAT("qh_paper", "9a8a6f"))
    BULBS.append({"room": R, "at": ue(b), "kind": "table"})
    it = Item(f"furn__{R}__plant", R)
    with it.g.at(FR(R, 8.08, 13.56, 0)):
        plant(it, "fig", pot_r=0.22, pot_h=0.42, pot_t="d9d4c8", H=1.85, n_leaves=40)
    place_fixtures(R, [(1.7, 6.3), (1.7, 8.6), (3.9, 11.6), (5.3, 11.6), (4.6, 9.4), (7.9, 10.4)], fan=(6.75, 7.45, 2.6),
                   ac=(7.98, 14.015, 270, 2.2), gpos=[(8.538, 9.05, 180), (8.0, 14.015, 270), (0.43, 5.35, 0)])


def furnish_master():
    R = "master-bedroom"
    hid = "master-bedroom__bed"
    it = Item(f"hide__{hid}", R, "bed")
    fr = FR(R, 6.55, 31.554, 90)
    with it.g.at(fr):
        info = bed(it, "queen", head_t="b8b2a6", frame_t="4a3a2e", duvet_t="e6e1d6", linen_t="f2f0ea", throw_t="5b6470")
    # open long side = local +x (west, toward the corridor to ms-door); camera near the foot, aimed at the corridor mouth
    hide_bed_record(hid, R, it, fr, info, +1, 33.2 - 31.554, (4.58, 31.54, 0.6))
    for k, x in enumerate((5.475, 7.625)):
        it = Item(f"furn__{R}__bedside_{k + 1}", R)
        bfr = FR(R, x, 31.554, 90)
        with it.g.at(bfr):
            cabinet(it, 0.46, 0.42, 0.55, "4a3a2e", front="drawers", n=2, legs=0.14)
        it = Item(f"furn__{R}__bedside_{k + 1}_items", R, "surface", floor_standing=False)
        with it.g.at(bfr @ T(0.06 if k == 0 else -0.06, 0.2, 0.55)):
            b = table_lamp(it.g, "d8cfc0", "efe3cc")
        with it.g.at(bfr @ T(-0.13 if k == 0 else 0.13, 0.27, 0.55)):
            it.g.box((-0.07, -0.1, 0.0), (0.07, 0.1, 0.035), MAT("qh_paper", "394234" if k else "a35f3f"))
            it.g.lathe([(0.0, 0.035), (0.03, 0.035), (0.033, 0.13), (0.029, 0.13), (0.027, 0.045), (0.0, 0.045)], MAT("qh_ceramic", "d6e0e2"), n=12)
        BULBS.append({"room": R, "at": ue(b), "kind": "bedside"})
    it = Item(f"furn__{R}__dresser_chest", R)
    cfr = FR(R, 7.45, 35.549, 270)
    with it.g.at(cfr):
        cabinet(it, 1.3, 0.48, 0.85, "8a6a4a", front="drawers2", n=3, plinth=0.07)
    it = Item(f"furn__{R}__dresser_items", R, "surface", floor_standing=False)
    with it.g.at(cfr @ T(0, 0, 0.85)):
        g = it.g
        with g.at(T(0.0, 0.24, 0.0) @ RX(12)):
            g.box((-0.35, 0.0, 0.0), (0.35, 0.025, 0.85), MAT("qh_wood", "2a211b"))
            g.box((-0.32, 0.025, 0.03), (0.32, 0.028, 0.82), MAT("qh_mirror"))
        g.box((0.38, 0.15, 0.0), (0.56, 0.3, 0.09), MAT("qh_wood", "6b4f3f"))
        for k in range(3):
            g.cyl((-0.45 + 0.07 * k, 0.28, 0.0), 0.025, 0.1 + 0.03 * k, MAT("qh_ceramic", ("d6e0e2", "c9b99a", "8a3f3a")[k]), n=10)
        folded_stack(g, -0.35, 0.35, 0.0, 0.26, 0.2, 2, it.rng)
    it = Item(f"furn__{R}__armchair", R)
    with it.g.at(FR(R, 3.36, 32.85, 12)):
        sofa_run(it, 0.8, 0.8, tint="5b6470", seats=1, hb=0.9)
        garment_draped(it.g, 0.1, 0.9, "c8c3b8", w=0.38, front=0.25, rear=0.15)
        folded_stack(it.g, 0.05, 0.5, 0.45, 0.3, 0.26, 3, it.rng)
        with it.g.at(T(0.36, 0.55, 0.62) @ RY(-80)):
            it.g.box((-0.05, -0.2, 0.0), (0.3, 0.2, 0.02), MAT("qh_fabric", "1d1f24"))
    it = Item(f"furn__{R}__rug", R, "rug")
    with it.g.at(FR(R, 6.55, 33.6, 0)):
        rug(it, 2.6, 2.0, "b0a48a", "6f6553")
    it = Item(f"furn__{R}__shoes", R, "clutter")
    with it.g.at(FR(R, 7.9, 34.5, 160)):
        shoe_pair(it.g, 0, 0, 0, "8a3f3a", sole="2a2a2a")
    place_fixtures(R, [(4.0, 32.9), (4.0, 34.8), (7.95, 32.55), (7.95, 34.75), (4.58, 30.1)], fan=(6.15, 34.0, 2.4),
                   ac=(8.56, 33.0, 180, 2.15), gpos=[(7.98, 31.539, 90), (3.23, 33.6, 0), (8.56, 34.4, 180)])

    R = "dresser"
    hid = "dresser__robe"
    it = Item(f"hide__{hid}", R, "hide")
    fr = FR(R, 6.95, 31.404, 270)
    with it.g.at(fr):
        y_in = robe(it, 1.7, 0.62, 2.3, carcass_t="f1eee8", door_t="d9d2c4", clothes=["dress", "shirt", "coat", "shirt", "jacket", "dress"])
    hide_robe_record(hid, R, it, fr, 0.62, y_in, False)
    it = Item(f"furn__{R}__open_wardrobe", R)
    with it.g.at(FR(R, 8.545, 29.75, 180)):
        g = it.g
        rng = it.rng
        wd = MAT("qh_wood", "e3ddd0")
        Ww, Dw, Hw = 2.3, 0.5, 2.2
        g.box((-Ww / 2, 0.0, 0.0), (-Ww / 2 + 0.018, Dw, Hw), wd)
        g.box((Ww / 2 - 0.018, 0.0, 0.0), (Ww / 2, Dw, Hw), wd)
        g.box((-0.01, 0.0, 0.0), (0.01, Dw, Hw), wd)
        g.box((-Ww / 2, 0.0, Hw - 0.018), (Ww / 2, Dw, Hw), wd)
        g.box((-Ww / 2, 0.0, 1.9), (Ww / 2, Dw, 1.918), wd)
        g.box((-Ww / 2, 0.0, 0.0), (Ww / 2, Dw - 0.02, 0.06), wd)
        # left bay (local -x): hanging rail with clothes; right bay: shelves with folded clothes and shoes
        g.tube([(-Ww / 2 + 0.018, Dw / 2, 1.78), (-0.01, Dw / 2, 1.78)], 0.0125, MAT("qh_metal_painted", "9a9ea3"), n=10)
        x = -Ww / 2 + 0.07
        while x < -0.06:
            with g.at(T(x, Dw / 2, 1.78) @ RZ(rng.uniform(-6, 6))):
                garment(g, rng.choice(["shirt", "dress", "shirt", "jacket", "tee"]), rng.choice(CLOTH), rng)
            x += rng.uniform(0.06, 0.09)
        for zsh in (0.06, 0.4, 0.75, 1.1, 1.45):
            g.box((0.01, 0.0, zsh), (Ww / 2 - 0.018, Dw - 0.01, zsh + 0.018), wd)
            if zsh < 0.1:
                for k in range(3):
                    with g.at(T(0.17 + 0.32 * k, 0.25, zsh + 0.018) @ RZ(180)):
                        shoe_pair(g, 0, 0, 0, rng.choice(["1d1f24", "8a3f3a", "c8c3b8", "7a5c44"]), spread=0.12)
            else:
                for k in range(3):
                    folded_stack(g, 0.2 + 0.33 * k, 0.26, zsh + 0.018, 0.28, 0.3, rng.randint(2, 5), rng)
        it.box_ucx((-Ww / 2, 0.0, 0.0), (Ww / 2, Dw, Hw))
    it = Item(f"furn__{R}__drawers", R)
    with it.g.at(FR(R, 7.25, 28.364, 90)):
        cabinet(it, 1.2, 0.45, 0.9, "e3ddd0", front="drawers2", n=4, plinth=0.06)
        folded_stack(it.g, -0.3, 0.22, 0.9, 0.3, 0.28, 3, it.rng)
        it.g.box((0.15, 0.1, 0.9), (0.45, 0.35, 0.95), MAT("qh_wood", "6b4f3f"))
    it = Item(f"furn__{R}__laundry_basket", R)
    with it.g.at(FR(R, 5.62, 31.1, 0)):
        it.g.lathe([(0.0, 0.0), (0.17, 0.0), (0.2, 0.5), (0.19, 0.5), (0.16, 0.015), (0.0, 0.015)], MAT("qh_plastic", "c8c3b8"), n=20)
        it.g.soft((0.0, 0.0, 0.47), (0.17, 0.16, 0.07), MAT("qh_fabric", "445a73"), ex=0.6, ez=0.6, subdiv=2, seed=3, wob=0.2)
        it.box_ucx((-0.2, -0.2, 0.0), (0.2, 0.2, 0.5))
    place_fixtures(R, [(6.1, 29.8), (7.35, 29.8), (6.95, 28.95)], gpos=[(5.335, 30.95, 0)])


# ══ geometry → Blender objects ═════════════════════════════════════════════════════════════════════════════
def box_uv(mesh):
    """Box-projected UVs in metres (1 UV = 1 m), UV0."""
    if not mesh.polygons:
        return
    uv = mesh.uv_layers.new(name="UVMap") if "UVMap" not in mesh.uv_layers else mesh.uv_layers["UVMap"]
    data = uv.data
    co = [v.co for v in mesh.vertices]
    for poly in mesh.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in poly.loop_indices:
            p = co[mesh.loops[li].vertex_index]
            if az >= ax and az >= ay:
                u, v = p.x, p.y
            elif ax >= ay:
                u, v = p.y, p.z
            else:
                u, v = p.x, p.z
            data[li].uv = (u, v)


def make_mesh(it, coll):
    g = it.g
    me = bpy.data.meshes.new(it.name)
    me.from_pydata([tuple(v) for v in g.v], [], g.f)
    me.polygons.foreach_set("material_index", g.fm)
    try:
        me.polygons.foreach_set("use_smooth", g.fs)
    except Exception:
        pass
    n0 = len(me.polygons)
    me.validate(clean_customdata=False)
    if len(me.polygons) != n0:
        log(f"WARN {it.name}: validate changed the face count {n0} -> {len(me.polygons)}")
    for m in g.mats:
        me.materials.append(m)
    me.update()
    try:
        me.set_sharp_from_angle(angle=math.radians(35.0))
    except Exception:
        pass
    box_uv(me)
    ob = bpy.data.objects.new(it.name, me)
    coll.objects.link(ob)
    return ob


def make_hull(name, pts, coll):
    bm = bmesh.new()
    for p in pts:
        bm.verts.new(p)
    res = bmesh.ops.convex_hull(bm, input=bm.verts[:], use_existing_faces=False)
    junk = list({v for v in res["geom_interior"] + res["geom_unused"] if isinstance(v, bmesh.types.BMVert)})
    if junk:
        bmesh.ops.delete(bm, geom=junk, context="VERTS")
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6)
    if len(bm.faces) < 4:
        bm.free()
        return None
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def _pin_fbx_ids():
    """The stock exporter keys node UIDs on Python's salted hash() and stamps the current time: pin both (same arguments,
    same geometry and names; only these arbitrary IDs become stable)."""
    import datetime
    import hashlib
    from io_scene_fbx import export_fbx_bin, fbx_utils

    if getattr(fbx_utils, "_qh_pinned", False):
        return
    orig_key, orig_head = fbx_utils._key_to_uuid, export_fbx_bin.fbx_header_elements

    def key_to_uuid(uuids, key):
        r = repr(key)
        if (isinstance(key, int) and 0 <= key < 2 ** 63) or "0x" in r:
            return orig_key(uuids, key)
        uuid = int.from_bytes(hashlib.sha1(r.encode()).digest()[:8], "little") >> 2
        if uuid > int(1e9) and (uuid % int(1e9)) not in uuids:
            uuid %= int(1e9)
        while uuid in uuids:
            uuid += 1
        return fbx_utils.UUID(uuid)

    def header(root, scene_data, time=None):
        return orig_head(root, scene_data, datetime.datetime(2026, 1, 1))

    fbx_utils._key_to_uuid = key_to_uuid
    export_fbx_bin.fbx_header_elements = header
    fbx_utils._qh_pinned = True


def export_fbx(path, obs):
    _pin_fbx_ids()
    for o in bpy.context.scene.objects:
        o.select_set(False)
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0] if obs else None
    bpy.ops.export_scene.fbx(filepath=str(path), use_selection=True, object_types={"MESH"}, apply_unit_scale=True, global_scale=1.0,
                             axis_forward="-Z", axis_up="Y", use_mesh_modifiers=True, mesh_smooth_type="FACE", add_leaf_bones=False,
                             bake_space_transform=False, use_custom_props=False, path_mode="AUTO", embed_textures=False)


# ══ 2D geometry for the checks (plan coordinates: x east, z south) ═════════════════════════════════════════
def hull2d(pts):
    pts = sorted(set((round(p[0], 5), round(p[1], 5)) for p in pts))
    if len(pts) <= 2:
        return pts

    def cr(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lo, hi = [], []
    for p in pts:
        while len(lo) >= 2 and cr(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(hi) >= 2 and cr(hi[-2], hi[-1], p) <= 0:
            hi.pop()
        hi.append(p)
    return lo[:-1] + hi[:-1]


def sat_overlap(a, b, eps=0.003):
    """Convex polygons a, b (plan) overlap by more than eps along every separating axis."""
    for poly in (a, b):
        n = len(poly)
        for i in range(n):
            p, q = poly[i], poly[(i + 1) % n]
            ax, az = -(q[1] - p[1]), q[0] - p[0]
            ln = math.hypot(ax, az)
            if ln < 1e-9:
                continue
            ax, az = ax / ln, az / ln
            pa = [ax * v[0] + az * v[1] for v in a]
            pb = [ax * v[0] + az * v[1] for v in b]
            if min(max(pa), max(pb)) - max(min(pa), min(pb)) <= eps:
                return False
    return True


def overlap_depth(a, b):
    best = 1e9
    for poly in (a, b):
        n = len(poly)
        for i in range(n):
            p, q = poly[i], poly[(i + 1) % n]
            ax, az = -(q[1] - p[1]), q[0] - p[0]
            ln = math.hypot(ax, az)
            if ln < 1e-9:
                continue
            ax, az = ax / ln, az / ln
            pa = [ax * v[0] + az * v[1] for v in a]
            pb = [ax * v[0] + az * v[1] for v in b]
            best = min(best, min(max(pa), max(pb)) - max(min(pa), min(pb)))
    return best


def rect(p0, u, v, a0, a1, b0, b1):
    """Rectangle p0 + s u + t v, s in [a0, a1], t in [b0, b1] (u, v unit plan vectors)."""
    return [(p0[0] + s * u[0] + t * v[0], p0[1] + s * u[1] + t * v[1]) for s, t in ((a0, b0), (a1, b0), (a1, b1), (a0, b1))]


def pip(x, z, poly):
    ins = False
    n = len(poly)
    for i in range(n):
        x1, z1 = poly[i]
        x2, z2 = poly[(i + 1) % n]
        if (z1 > z) != (z2 > z) and x < x1 + (z - z1) * (x2 - x1) / (z2 - z1):
            ins = not ins
    return ins


def seg_dist(x, z, poly):
    best = 1e9
    n = len(poly)
    for i in range(n):
        x1, z1 = poly[i]
        x2, z2 = poly[(i + 1) % n]
        dx, dz = x2 - x1, z2 - z1
        L2 = dx * dx + dz * dz
        t = 0.0 if L2 < 1e-12 else max(0.0, min(1.0, ((x - x1) * dx + (z - z1) * dz) / L2))
        best = min(best, math.hypot(x - (x1 + t * dx), z - (z1 + t * dz)))
    return best


def pip_np(X, Z, poly):
    ins = np.zeros(X.shape, dtype=bool)
    n = len(poly)
    for i in range(n):
        x1, z1 = poly[i]
        x2, z2 = poly[(i + 1) % n]
        if abs(z2 - z1) < 1e-12:
            continue
        c = ((z1 > Z) != (z2 > Z)) & (X < x1 + (Z - z1) * (x2 - x1) / (z2 - z1))
        ins ^= c
    return ins


def convex_np(X, Z, poly):
    a = 0.0
    for i in range(len(poly)):
        a += poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1]
    P = poly if a > 0 else list(reversed(poly))
    ins = np.ones(X.shape, dtype=bool)
    for i in range(len(P)):
        x1, z1 = P[i]
        x2, z2 = P[(i + 1) % len(P)]
        ins &= ((x2 - x1) * (Z - z1) - (z2 - z1) * (X - x1)) >= -1e-9
    return ins


# ══ footprints ═════════════════════════════════════════════════════════════════════════════════════════════
def footprints(it):
    vs = it.g.v
    it.zmin = min(v.z for v in vs)
    it.zmax = max(v.z for v in vs)
    it.fp_vis = hull2d([(v.x, -v.y) for v in vs])
    it.fp_parts = []
    if it.cuts:
        bounds = sorted(set([0] + it.cuts + [len(vs)]))
        for a, b in zip(bounds[:-1], bounds[1:]):
            if b > a:
                seg = vs[a:b]
                it.fp_parts.append((hull2d([(v.x, -v.y) for v in seg]), min(v.z for v in seg), max(v.z for v in seg)))
    it.fp_ucx = []
    for box in it.ucx:
        it.fp_ucx.append((hull2d([(p.x, -p.y) for p in box]), min(p.z for p in box), max(p.z for p in box)))


def item_fps(it):
    """The plan footprints used for zone tests: (polygon, zmin, zmax)."""
    if it.use_ucx_fp and it.fp_ucx:
        return it.fp_ucx
    if it.fp_parts:
        return it.fp_parts
    return [(it.fp_vis, it.zmin, it.zmax)]


EXEMPT_ZONE = {"fixture_wall", "fixture_ceiling"}


def opening_zones():
    """1.0 m each side of every door-like opening over its width + 0.3 m; hinged swing quadrants; window fronts."""
    doorish = {"door", "door-ext", "slider", "cavity", "bifold", "garage", "cased"}
    zones, swings, windows = [], [], []
    for o in M["openings"]:
        a, b = o["a"], o["b"]
        u = (b[0] - a[0], b[1] - a[1])
        L = math.hypot(*u)
        u = (u[0] / L, u[1] / L)
        nrm = (-u[1], u[0])
        t = o["wallGameThickness"] / 2 + o.get("wallCentreShift", 0.0) * 0
        lv = o["level"]
        if o["cls"] in doorish:
            zones.append({"id": o["id"], "cls": o["cls"], "level": lv, "poly": rect(a, u, nrm, -0.15, L + 0.15, -(t + 1.0), t + 1.0),
                          "rooms": [o["roomA"], o["roomB"]]})
            j = o.get("joinery") or {}
            if j.get("kind") == "swing":
                hinge = a if j["hinge"] == "a" else b
                latch = b if j["hinge"] == "a" else a
                uu = (latch[0] - hinge[0], latch[1] - hinge[1])
                ll = math.hypot(*uu)
                uu = (uu[0] / ll, uu[1] / ll)
                inn = j["intoNormal"]
                pv = j["pivot"]
                lw = j["leafW"]
                q = [tuple(pv)] + [(pv[0] + lw * (math.cos(th) * uu[0] + math.sin(th) * inn[0]), pv[1] + lw * (math.cos(th) * uu[1] + math.sin(th) * inn[1]))
                                   for th in [math.radians(9 * k) for k in range(11)]]
                swings.append({"id": o["id"], "level": lv, "poly": q, "into": j["swingInto"]})
        elif o["cls"] in ("window", "window-high"):
            if o["sill"] > 1.5:
                windows.append({"id": o["id"], "level": lv, "skip": f"sill {o['sill']} m: out of reach (hi-lite)"})
                continue
            out = o["joinery"]["outsideNormal"]
            inward = (-out[0], -out[1])
            ws = 1.0 if (inward[0] * nrm[0] + inward[1] * nrm[1]) > 0 else -1.0
            zones_w = rect(a, u, nrm, 0.0, L, ws * t, ws * (t + 0.4))
            windows.append({"id": o["id"], "level": lv, "poly": zones_w, "sillAbs": o["sillAbs"], "rooms": [o["roomA"], o["roomB"]]})
    for e in M["graph"]["edges"]:
        if e.get("kind") != "open" or not e.get("walk"):
            continue
        ed = e["edge"]
        mid, L = ed["mid"], ed["length"]
        poly = ROOMS[e["a"]]["polygon"]
        best = None
        for i in range(len(poly)):
            p, q = poly[i], poly[(i + 1) % len(poly)]
            d = seg_dist(mid[0], mid[1], [p, q])
            if best is None or d < best[0]:
                best = (d, p, q)
        _, p, q = best
        u = (q[0] - p[0], q[1] - p[1])
        ll = math.hypot(*u)
        u = (u[0] / ll, u[1] / ll)
        nrm = (-u[1], u[0])
        a0 = (mid[0] - u[0] * L / 2, mid[1] - u[1] * L / 2)
        zones.append({"id": e["via"], "cls": "gap", "level": e["level"], "poly": rect(a0, u, nrm, -0.15, L + 0.15, -1.06, 1.06), "rooms": [e["a"], e["b"]]})
    return zones, swings, windows


def stair_zones():
    st = next(s for s in M["stairs"] if s["id"] == "internal")
    fp = [tuple(p) for p in st["footprint"]]
    fx, fz = st["foot"]
    hx, hz = st["head"]
    half = st["width"] / 2
    foot_land = rect((fx, fz), (1, 0), (0, 1), -half, half, 0.0, 1.2)
    foot_round = rect((fx, fz), (1, 0), (0, 1), -half - 1.0, half + 1.0, 0.0, 1.0)
    head_land = rect((hx, hz), (1, 0), (0, 1), -half, half, -1.2, 0.0)
    return [{"id": "stair-internal-footprint", "level": "both", "poly": fp},
            {"id": "stair-internal-foot-landing-1.2m", "level": "ground", "poly": foot_land},
            {"id": "stair-internal-1m-round-foot", "level": "ground", "poly": foot_round},
            {"id": "stair-internal-head-landing-1.2m", "level": "first", "poly": head_land}]


# ══ walkway grids ══════════════════════════════════════════════════════════════════════════════════════════
CELL = 0.05


class Grid:
    def __init__(self, room):
        self.room = room
        poly = [tuple(p) for p in ROOMS[room]["innerPolygonGame"]]
        self.poly = poly
        xs = [p[0] for p in poly]
        zs = [p[1] for p in poly]
        self.x0, self.z0 = min(xs) - 0.1, min(zs) - 0.1
        self.nx = int(math.ceil((max(xs) + 0.1 - self.x0) / CELL))
        self.nz = int(math.ceil((max(zs) + 0.1 - self.z0) / CELL))
        X, Z = np.meshgrid(self.x0 + (np.arange(self.nx) + 0.5) * CELL, self.z0 + (np.arange(self.nz) + 0.5) * CELL)
        self.X, self.Z = X, Z
        self.inside = pip_np(X, Z, poly)
        self.block = np.zeros_like(self.inside)

    def add_block(self, poly):
        self.block |= convex_np(self.X, self.Z, poly)

    def cell(self, x, z):
        return int((z - self.z0) / CELL), int((x - self.x0) / CELL)

    def erode(self, free, r):
        k = int(math.floor(r / CELL + 1e-6))
        out = free.copy()
        H, Wd = free.shape
        for di in range(-k, k + 1):
            for dj in range(-k, k + 1):
                if di * di + dj * dj > (r / CELL) ** 2 + 1e-6:
                    continue
                sh = np.zeros_like(free)
                ys0, ys1 = max(0, di), min(H, H + di)
                xs0, xs1 = max(0, dj), min(Wd, Wd + dj)
                sh[ys0 - di:ys1 - di, xs0 - dj:xs1 - dj] = free[ys0:ys1, xs0:xs1]
                out &= sh
        return out

    def comp(self, mask, start):
        i, j = start
        if not (0 <= i < self.nz and 0 <= j < self.nx) or not mask[i, j]:
            return None
        seen = np.zeros_like(mask)
        seen[i, j] = True
        dq = deque([(i, j)])
        while dq:
            a, b = dq.popleft()
            for da, db in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                c, d = a + da, b + db
                if 0 <= c < self.nz and 0 <= d < self.nx and mask[c, d] and not seen[c, d]:
                    seen[c, d] = True
                    dq.append((c, d))
        return seen

    def nearest_ok(self, mask, x, z, maxd=0.6):
        i0, j0 = self.cell(x, z)
        best = None
        k = int(maxd / CELL)
        for i in range(max(0, i0 - k), min(self.nz, i0 + k + 1)):
            for j in range(max(0, j0 - k), min(self.nx, j0 + k + 1)):
                if mask[i, j]:
                    d = math.hypot(self.X[i, j] - x, self.Z[i, j] - z)
                    if d <= maxd and (best is None or d < best[0]):
                        best = (d, i, j)
        return best


def door_points(room):
    """Approach points 0.6 m inside the room from every walkable opening (stairs: 0.8 m beyond the foot / head)."""
    pts = []
    rpoly = ROOMS[room]["polygon"]
    for o in M["openings"]:
        if room not in (o["roomA"], o["roomB"]):
            continue
        if o["cls"] not in ("door", "door-ext", "slider", "cavity", "bifold", "garage", "cased"):
            continue
        mid = o["mid"]
        n = o["normal"]
        for s in (1, -1):
            p = (mid[0] + s * n[0] * (o["wallGameThickness"] / 2 + 0.6), mid[1] + s * n[1] * (o["wallGameThickness"] / 2 + 0.6))
            if pip(p[0], p[1], rpoly):
                pts.append((o["id"], p))
                break
    for e in M["graph"]["edges"]:
        if e.get("kind") == "open" and e.get("walk") and room in (e["a"], e["b"]):
            mid = e["edge"]["mid"]
            for d in ((0.66, 0), (-0.66, 0), (0, 0.66), (0, -0.66)):
                p = (mid[0] + d[0], mid[1] + d[1])
                if pip(p[0], p[1], rpoly) and seg_dist(p[0], p[1], rpoly) > 0.5:
                    pts.append((e["via"], p))
                    break
    st = next(s for s in M["stairs"] if s["id"] == "internal")
    if room == st["footRoom"]:
        pts.append(("stair foot", (st["foot"][0], st["foot"][1] + 0.8)))
    if room == st["headRoom"]:
        pts.append(("stair head", (st["head"][0], st["head"][1] - 0.8)))
    return pts


# ══ main ══════════════════════════════════════════════════════════════════════════════════════════════════
def main():
    global RAYS
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "preview").mkdir(exist_ok=True)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    scene = bpy.context.scene

    # ── house context ──
    hc = bpy.data.collections.new("house_context")
    scene.collection.children.link(hc)
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children["house_context"]
    bpy.ops.import_scene.fbx(filepath=str(ARGS.house))
    house = [o for o in hc.objects if o.type == "MESH"]
    log("house imported", len(house), "meshes")

    def bvh_of(obs, ranges=None):
        V, P = [], []
        for o in obs:
            mw = o.matrix_world
            b = len(V)
            p0 = len(P)
            V.extend(mw @ v.co for v in o.data.vertices)
            P.extend([b + i for i in p.vertices] for p in o.data.polygons)
            if ranges is not None:
                ranges.append((p0, len(P), o.name))
        return BVHTree.FromPolygons(V, P)

    up_obs = [o for o in house if not o.name.startswith("UCX_") and o.name.split("__")[0] in ("ceiling", "slab", "roof")]
    solid_obs = [o for o in house if not o.name.startswith("UCX_") and o.name.split("__")[0] in ("walls", "stair", "balustrade", "frames", "ceiling")]
    BV_UP = bvh_of(up_obs)
    HOUSE_OBST = []   # (plan hull, zmin, zmax, name): stair / balustrade collision pieces (they stand inside rooms)
    for o in house:
        if o.name.startswith(("UCX_stair__", "UCX_balustrade__")):
            pts = [o.matrix_world @ v.co for v in o.data.vertices]
            HOUSE_OBST.append((hull2d([(p.x, -p.y) for p in pts]), min(p.z for p in pts), max(p.z for p in pts), o.name))
    SOLID_RANGES = []
    BV_SOLID = bvh_of(solid_obs, SOLID_RANGES)

    def solid_name(i):
        for a, b, nm in SOLID_RANGES:
            if a <= i < b:
                return nm
        return "?"

    def ceil_at(x, z, floor, normal=False):
        hit = BV_UP.ray_cast(Vector((x, -z, floor + 1.0)), Vector((0, 0, 1)), 10.0)
        if hit[0] is None:
            return (floor + 2.7, Vector((0, 0, -1))) if normal else floor + 2.7
        n = hit[1].normalized()
        if n.z > 0:
            n = -n
        return (hit[0].z, n) if normal else hit[0].z

    RAYS = ceil_at

    # ── build ──
    furnish_den()
    furnish_james_bedroom()
    furnish_spare()
    furnish_foyer()
    furnish_landing()
    furnish_living()
    furnish_master()
    log("items", len(ITEMS))

    fc = bpy.data.collections.new("furnish")
    scene.collection.children.link(fc)
    obs, ucx_obs, obj_rows = [], [], []
    tris_room, tris_total = {}, 0
    for it in ITEMS:
        footprints(it)
        ob = make_mesh(it, fc)
        it.ob = ob
        obs.append(ob)
        tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
        it.tris = tris
        tris_total += tris
        tris_room[it.room] = tris_room.get(it.room, 0) + tris
        k = 0
        for box in it.ucx:
            h = make_hull(f"UCX_{it.name}_{k:02d}", [tuple(p) for p in box], fc)
            if h is not None:
                ucx_obs.append(h)
                k += 1
        it.n_ucx = k
        vs = it.g.v
        mn = [min(v[i] for v in vs) for i in range(3)]
        mx = [max(v[i] for v in vs) for i in range(3)]
        obj_rows.append({"name": it.name, "room": it.room, "kind": it.kind, "bounds_min": [r1(100 * mn[0]), r1(-100 * mx[1]), r1(100 * mn[2])],
                         "bounds_max": [r1(100 * mx[0]), r1(-100 * mn[1]), r1(100 * mx[2])], "tris": tris, "ucx": k,
                         "materials": sorted(m.name for m in it.g.mats), **({"note": it.note} if it.note else {})})
    log("meshes", len(obs), "ucx", len(ucx_obs), "tris", tris_total)

    # ── checks ──
    checks = {}
    fails = []
    zones, swings, windows = opening_zones()
    ACCEPT = {"furn__james-dungeon__office_chair": "the brief places the chair at the player start (UE 509, 470), pushed back; it has no collision, so it cannot block navigation or a door"}

    def lv_range(lv):
        f = LEVEL_FLOOR[lv]
        return f, f + 2.1

    # door / opening zones and swings
    rows = []
    for zn in zones + swings:
        zrooms = zn["rooms"] if "rooms" in zn else [zn["into"]]
        for it in ITEMS:
            if it.kind in EXEMPT_ZONE or it.level != zn["level"] or it.room not in zrooms:
                continue
            lo, hi = lv_range(it.level)
            for poly, z0, z1 in item_fps(it):
                if z1 < lo + 0.0 or z0 > hi:
                    continue
                if sat_overlap(poly, zn["poly"]):
                    blocking = any(sat_overlap(p, zn["poly"]) and pz1 > lo + 0.05 and pz0 < hi for p, pz0, pz1 in it.fp_ucx)
                    rows.append({"zone": zn["id"], "type": "swing" if zn in swings else "1m", "object": it.name, "kind": it.kind,
                                 "depth_m": r3(overlap_depth(poly, zn["poly"])), "blocking": blocking, "accepted": ACCEPT.get(it.name)})
                    break
    checks["door_zones"] = {"rule": "nothing within 1.0 m of either side of a door / slider / cavity / bi-fold / cased / gap / garage opening over its width + 0.3 m (measured from the wall face); hinged doors: the 90 deg swing quadrant (leaf width) clear; wall and ceiling fixtures exempt",
                            "zones": len(zones), "swings": len(swings), "violations": rows}
    fails += [f"door zone {r['zone']} ({r['type']}): {r['object']} by {r['depth_m']} m" for r in rows if not r["accepted"]]

    # windows
    rows = []
    for w in windows:
        if "skip" in w:
            continue
        for it in ITEMS:
            if it.kind in EXEMPT_ZONE or it.level != w["level"] or it.room not in w["rooms"]:
                continue
            for poly, z0, z1 in item_fps(it):
                if z0 < w["sillAbs"] + 0.1 and sat_overlap(poly, w["poly"]):
                    ok = it.kind in ("bed", "sofa", "windowseat")
                    rows.append({"window": w["id"], "object": it.name, "kind": it.kind, "depth_m": r3(overlap_depth(poly, w["poly"])),
                                 "exempt": ok, **({"why": "window seat built under the sill (sill 0.516 m, seat + cushion top 0.50 m)"} if it.kind == "windowseat" else {})})
                    break
    checks["windows"] = {"rule": "40 cm in front of every reachable window (sill <= 1.5 m) clear of anything lower than sill + 10 cm, except beds / sofas / a window seat against the wall",
                         "checked": [w["id"] for w in windows if "skip" not in w], "skipped": {w["id"]: w["skip"] for w in windows if "skip" in w}, "violations": rows}
    fails += [f"window {r['window']}: {r['object']}" for r in rows if not r["exempt"]]

    # stairs and void
    rows = []
    for zn in stair_zones():
        for it in ITEMS:
            if it.kind == "fixture_ceiling":
                continue
            if zn["level"] != "both" and it.level != zn["level"]:
                continue
            for poly, z0, z1 in item_fps(it):
                if sat_overlap(poly, zn["poly"]):
                    rows.append({"zone": zn["id"], "object": it.name, "depth_m": r3(overlap_depth(poly, zn["poly"]))})
                    break
    void = [tuple(p) for p in ROOMS["void-entry"]["polygon"]]
    void_rows = []
    for it in ITEMS:
        for poly, z0, z1 in item_fps(it):
            if z1 > LEVEL_FLOOR["first"] - 0.3 and sat_overlap(poly, void):
                if it.kind == "fixture_ceiling":
                    void_rows.append({"object": it.name, "exempt": "flush on the void's ceiling (the foyer's high ceiling)"})
                else:
                    void_rows.append({"object": it.name, "exempt": None})
                break
    checks["stairs"] = {"rule": "nothing on the internal stair (footprint, any height), its foot landing (1.2 m), 1.0 m round its foot, its head landing (1.2 m)", "violations": rows}
    checks["void"] = {"rule": "nothing inside void-entry above the first-floor slab (ceiling-flush fixtures noted)", "hits": void_rows}
    fails += [f"stair {r['zone']}: {r['object']}" for r in rows]
    fails += [f"void: {r['object']}" for r in void_rows if not r["exempt"]]

    # inside the room + intersections with the house
    rows = []
    for it in ITEMS:
        poly = [tuple(p) for p in ROOMS[it.room]["innerPolygonGame"]]
        hp = [p for fp, _, _ in item_fps(it) for p in fp] if not it.use_ucx_fp else it.fp_vis
        bad = [p for p in hp if not pip(p[0], p[1], poly) and seg_dist(p[0], p[1], poly) > 0.012]
        if bad:
            rows.append({"object": it.name, "outside_points": [[r3(a), r3(b)] for a, b in bad[:4]], "worst_m": r3(max(seg_dist(a, b, poly) for a, b in bad))})
    checks["inside_rooms"] = {"rule": "every object's plan hull inside its room's game inner polygon (wall faces) within 12 mm", "violations": rows}
    fails += [f"outside room: {r['object']} ({r['worst_m']} m)" for r in rows]
    rows = []
    for it in ITEMS:
        bv = BVHTree.FromPolygons([tuple(v) for v in it.g.v], [list(f) for f in it.g.f])
        hits = bv.overlap(BV_SOLID)
        if hits:
            rows.append({"object": it.name, "intersecting_face_pairs": len(hits), "house_meshes": sorted({solid_name(h[1]) for h in hits})})
    pair_rows = []
    bvs = {}
    for it in ITEMS:
        bvs[it.name] = BVHTree.FromPolygons([tuple(v) for v in it.g.v], [list(f) for f in it.g.f])
        vs = it.g.v
        it.bb = ([min(v[i] for v in vs) for i in range(3)], [max(v[i] for v in vs) for i in range(3)])
    for i, a_ in enumerate(ITEMS):
        for b_ in ITEMS[i + 1:]:
            if a_.kind == "rug" or b_.kind == "rug":
                continue
            if any(a_.bb[1][k] < b_.bb[0][k] or b_.bb[1][k] < a_.bb[0][k] for k in range(3)):
                continue
            n_ = len(bvs[a_.name].overlap(bvs[b_.name]))
            if n_:
                pair_rows.append({"a": a_.name, "b": b_.name, "face_pairs": n_})
    checks["furnish_intersections"] = {"rule": "furnish objects touching / interpenetrating each other (rugs ignored); informative: items standing on a surface touch it", "pairs": pair_rows}
    checks["house_intersections"] = {"rule": "no furnish triangle intersects a wall (incl. skirting), stair, balustrade, window frame or ceiling of house_static", "violations": rows}
    fails += [f"intersects the house: {r['object']} ({r['intersecting_face_pairs']} pairs: {r['house_meshes']})" for r in rows]
    rows = []
    for it in ITEMS:
        if it.floor_standing and abs(it.zmin - it.floor) > 0.004:
            rows.append({"object": it.name, "zmin_m": r3(it.zmin), "floor_m": r3(it.floor)})
    rows = []
    for it in ITEMS:
        if it.kind in EXEMPT_ZONE:
            continue
        for poly, z0, z1 in item_fps(it) + it.fp_ucx:
            hit = [nm for hull_, hz0, hz1, nm in HOUSE_OBST if z0 < hz1 - 0.01 and z1 > hz0 + 0.01 and sat_overlap(poly, hull_)]
            if hit:
                rows.append({"object": it.name, "house_collision": sorted(set(hit))})
                break
    checks["house_collision_overlap"] = {"rule": "no furniture footprint inside a house stair / balustrade collision piece (the external stair's wedge and side wall stand inside the den's north-west corner)", "violations": rows}
    fails += [f"inside house stair collision: {r['object']} {r['house_collision']}" for r in rows]
    checks["on_the_floor"] = {"rule": "floor-standing objects rest on their room's finished floor (+-4 mm)", "violations": rows}
    fails += [f"floating / sunk: {r['object']}" for r in rows]

    # walkways per room
    grids, walk_rows = {}, {}
    for room in FURNISHED:
        gr = Grid(room)
        lv = ROOMS[room]["level"]
        lo = ROOMS[room]["floorZ"]
        for it in ITEMS:
            if it.level != lv:
                continue
            for poly, z0, z1 in it.fp_ucx:
                if z1 > lo + 0.05 and z0 < lo + 1.9:
                    gr.add_block(poly)
        if room == "foyer":
            gr.add_block([tuple(p) for p in next(s for s in M["stairs"] if s["id"] == "internal")["footprint"]])
        for hull_, z0, z1, nm in HOUSE_OBST:
            if z1 > lo + 0.05 and z0 < lo + 1.9:
                gr.add_block(hull_)
        grids[room] = gr
        w = 1.0 if room in ("passage-ff", "library-hallway") else 0.9
        free = gr.inside & ~gr.block
        ok = gr.erode(free, w / 2)
        pts = door_points(room)
        res = {"width_m": w, "doors": [p[0] for p in pts], "pairs": []}
        comps = []
        for name, (x, z) in pts:
            c = gr.cell(x, z)
            m_ = gr.comp(ok, c)
            if m_ is None:
                nb = gr.nearest_ok(ok, x, z, 0.35)
                if nb is not None:
                    m_ = gr.comp(ok, (nb[1], nb[2]))
            comps.append((name, m_))
        for i in range(len(comps)):
            for j in range(i + 1, len(comps)):
                a, b = comps[i], comps[j]
                (x, z) = pts[j][1]
                cj = gr.cell(x, z)
                ok_ = a[1] is not None and b[1] is not None and bool((a[1] & b[1]).any())
                res["pairs"].append({"from": a[0], "to": b[0], "ok": ok_})
                if not ok_:
                    fails.append(f"walkway {room}: {a[0]} -> {b[0]} ({w} m)")
        walk_rows[room] = res
    checks["walkways"] = {"rule": "a continuous clear path (0.9 m; landing and library hallway 1.0 m) between every pair of walkable openings of the room (stairs: 0.8 m past the foot / head), against every collision box between 5 cm and 1.9 m above the floor",
                          "cellM": CELL, "rooms": walk_rows}

    # beds: 0.7 m round the open sides and the foot (the head end's first 0.6 m is the bedside-table zone)
    bed_rows = []
    for it in ITEMS:
        if it.kind != "bed":
            continue
        poly = [tuple(p) for p in ROOMS[it.room]["innerPolygonGame"]]
        body = it.fp_ucx[0][0]
        cx = sum(p[0] for p in body) / len(body)
        cz = sum(p[1] for p in body) / len(body)
        hx, hz = it.bed_head
        edges = [(body[i], body[(i + 1) % len(body)]) for i in range(len(body))]
        head_i = min(range(len(edges)), key=lambda i: math.hypot((edges[i][0][0] + edges[i][1][0]) / 2 - hx, (edges[i][0][1] + edges[i][1][1]) / 2 - hz))
        res = {"bed": it.name, "edges": []}
        for i, (p, q) in enumerate(edges):
            mx_, mz_ = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
            if i == head_i:
                res["edges"].append({"edge_mid": [r3(mx_), r3(mz_)], "role": "head"})
                continue
            L = math.hypot(q[0] - p[0], q[1] - p[1])
            u = ((q[0] - p[0]) / L, (q[1] - p[1]) / L)
            nrm = (-u[1], u[0])
            if (mx_ - cx) * nrm[0] + (mz_ - cz) * nrm[1] < 0:
                nrm = (-nrm[0], -nrm[1])
            role = "foot" if (i - head_i) % 4 == 2 else "side"
            a0, a1 = 0.0, L
            if role == "side":   # trim 0.6 m at the head end
                if math.hypot(p[0] - hx, p[1] - hz) < math.hypot(q[0] - hx, q[1] - hz):
                    a0 = 0.6
                else:
                    a1 = L - 0.6
            wall_gap = 0.0   # clear run along the outward normal from the edge's middle to the room boundary
            while wall_gap < 3.0 and pip(mx_ + nrm[0] * (wall_gap + 0.01), mz_ + nrm[1] * (wall_gap + 0.01), poly):
                wall_gap += 0.01
            if wall_gap < 0.12:
                res["edges"].append({"edge_mid": [r3(mx_), r3(mz_)], "role": role, "against_wall": True, "wall_gap_m": r3(wall_gap)})
                continue
            strip = rect(p, u, nrm, a0, a1, 0.0, 0.7)
            hits = []
            for other in ITEMS:
                if other is it or other.level != it.level:
                    continue
                for poly2, z0, z1 in other.fp_ucx:
                    if z1 > other.floor + 0.05 and z0 < other.floor + 1.9 and sat_overlap(poly2, strip):
                        hits.append(other.name)
                        break
            out = [s_ for s_ in strip if not pip(s_[0], s_[1], poly)]
            res["edges"].append({"edge_mid": [r3(mx_), r3(mz_)], "role": role, "against_wall": False, "wall_gap_m": r3(wall_gap),
                                 "blocked_by": hits, "strip_leaves_room": bool(out)})
            if hits or out:
                fails.append(f"bed walkway {it.name}: {role} edge at ({r3(mx_)}, {r3(mz_)}) gap {r3(wall_gap)} m, blocked by {hits}, leaves room {bool(out)}")
        bed_rows.append(res)
    checks["bed_walkways"] = {"rule": ">= 0.7 m clear along every long side and the foot of a bed that is not against a wall (bedside tables at the head allowed)", "beds": bed_rows}

    # ── hide spots: view / exit / check / use_at ──
    hides = []
    for hid in ACTIVE_HIDES:
        hg = HIDE_GEOM[hid]
        room = hg["room"]
        gr = grids[room]
        fl = ROOMS[room]["floorZ"]
        free_f = ~gr.block
        clear50 = gr.erode(free_f | ~gr.inside, 0.5) & gr.erode(gr.inside, 0.3) & gr.inside
        cap25 = gr.erode(gr.inside & ~gr.block, 0.25)
        fwd = hg["fwd"]
        front = hg["front"]
        want = (front.x + fwd.x * 0.85, -(front.y + fwd.y * 0.85))
        nb = gr.nearest_ok(clear50, want[0], want[1], 1.5)
        exit_ = (float(gr.X[nb[1], nb[2]]), float(gr.Z[nb[1], nb[2]])) if nb else None
        chk = hg["check"]
        ci = gr.cell(chk.x, -chk.y)
        check_ok = bool(cap25[ci])
        door_pts = door_points(room)
        dmask = None
        for _, (x, z) in door_pts:
            m_ = gr.comp(cap25, gr.cell(x, z))
            if m_ is not None:
                dmask = m_ if dmask is None else (dmask | m_)
        reach = bool(dmask is not None and dmask[ci])
        at_m = HIDES_M[hid]["at"]
        af = hg["at_floor"]
        moved = math.hypot(af.x - at_m[0], -af.y - at_m[1])
        if hg["kind"] in ("robe", "cupboard"):
            yaw = (math.degrees(math.atan2(-fwd.y, fwd.x))) % 360.0
            pitch = hg["pitch"]
        else:
            yaw, pitch = hg["yaw"], hg["pitch"]
        row = {"id": hid, "room": room, "kind": hg["kind"], "mesh": hg["mesh"],
               "at": ue(af), "view": ue(hg["view"]), "view_yaw": round(yaw, 1), "view_pitch": round(pitch, 1),
               "exit": ue_plan(exit_[0], exit_[1], fl) if exit_ else None, "check": ue(Vector((chk.x, chk.y, fl))),
               "use_at": ue(hg["use"]), "moved_cm": r1(100 * moved),
               "manifest_atUE": HIDES_M[hid]["atUE"],
               "notes": {"at": "the hidden camera's floor point (robes: behind the door gap; beds: under the bed, 30 cm in from the open side)",
                         "check_capsule_r25_clear": check_ok, "check_reachable_from_door_r25": reach,
                         "exit_min_clear_m": 0.5}}
        if hg["kind"] in ("robe", "cupboard"):
            row["notes"]["inside_depth_m"] = hg["inside_depth"]
            row["notes"]["door_gap_m"] = 0.05
        else:
            row["notes"]["clear_underside_m"] = hg["clear_underside_m"]
            row["notes"]["looks_at"] = ue_plan(hg["target"][0], hg["target"][1], fl + hg["target"][2])
        if moved > 0.6:
            fails.append(f"hide {hid}: moved {moved:.2f} m (> 0.6)")
        if not check_ok or not reach:
            fails.append(f"hide {hid}: check point clear={check_ok} reachable={reach}")
        if exit_ is None:
            fails.append(f"hide {hid}: no exit point with 0.5 m clearance found")
        hides.append(row)
    checks["hide_spots"] = {r["id"]: {"moved_cm": r["moved_cm"], **r["notes"]} for r in hides}

    # ── export ──
    for ob in obs + ucx_obs:
        mw_ = ob.matrix_world
        if ob.parent is not None or any(abs(mw_[i][k] - (1.0 if i == k else 0.0)) > 1e-9 for i in range(4) for k in range(4)):
            raise RuntimeError(f"{ob.name}: not at identity")
    big = [(it.name, it.tris) for it in ITEMS if it.tris > 60000]
    if big:
        fails.append(f"objects over 60k tris: {big}")
    if tris_total > 600000:
        fails.append(f"total tris {tris_total} > 600k")
    fbx = OUT / "furnish_static.fbx"
    export_fbx(fbx, obs + ucx_obs)
    log("exported", fbx.name, len(obs), "meshes +", len(ucx_obs), "UCX")

    layout = {
        "meta": {"generatedBy": "tools/house-horror/furnish/build_furnish.py", "fbx": "furnish_static.fbx",
                 "frames": "UE cm: X = 100 plan x (east), Y = 100 plan z (south), Z = 100 height; yaw 0 = +X, 90 = +Y; pitch > 0 looks up",
                 "collision": "UCX_<mesh>_NN convex boxes in the same FBX; meshes with ucx = 0 have no collision (rugs, clutter, surface items, fixtures, the den office chair)",
                 "materials": "qh_<name> or qh_<name>__<srgb hex> (a tint of the base)"},
        "player_start": PLAYER,
        "hide": hides,
        "downlights": DOWNLIGHTS,
        "lamps": BULBS,
        "fridge": FRIDGE.get("at"),
        "fridge_detail": FRIDGE,
        "fans": FANS,
        "ac": ACS,
        "power_points": GPOS,
        "objects": obj_rows,
        "clearance_checks": {"failures": fails, **checks},
    }
    (OUT / "furnish_layout.json").write_text(json.dumps(layout, indent=1), encoding="utf-8")

    # ── previews ──
    previews = []
    if not ARGS.no_preview:
        previews = render_previews(hc, fc, house)
    mats = sorted(MATS)
    report = {
        "meta": {"script": "tools/house-horror/furnish/build_furnish.py", "blender": bpy.app.version_string, "command": __doc__.split("\n")[4].strip()},
        "triangles": {"total": tris_total, "byRoom": dict(sorted(tris_room.items())), "maxObject": max(((it.tris, it.name) for it in ITEMS))[::-1],
                      "objects": len(obs), "ucxPieces": len(ucx_obs)},
        "materials": mats,
        "checks": checks,
        "failures": fails,
        "previews": previews,
        "seconds": round(time.perf_counter() - T0, 1),
    }
    (OUT / "furnish-report.json").write_text(json.dumps(report, indent=1), encoding="utf-8")
    log("failures", len(fails))
    for f in fails:
        log("  FAIL", f)
    log("done", round(time.perf_counter() - T0, 1), "s")


# ══ previews ══════════════════════════════════════════════════════════════════════════════════════════════
VIEWS = [
    # name, room, eye plan (x, z), look-at plan (x, z, height above that floor)
    ("den_player_start", "james-dungeon", (5.09, 4.70), (5.09, 1.0, 1.2)),
    ("den_from_passage", "james-dungeon", (4.43, 5.75), (2.0, 2.0, 0.9)),
    ("den_from_slider", "james-dungeon", (7.4, 5.6), (3.0, 1.6, 0.9)),
    ("james_bedroom_door", "james-bedroom", (3.55, 9.55), (1.0, 6.6, 0.8)),
    ("james_bedroom_robe", "james-bedroom", (3.3, 6.8), (1.5, 9.9, 0.9)),
    ("spare_bedroom_door", "spare-bedroom", (3.55, 19.8), (1.0, 16.6, 0.9)),
    ("foyer_entry", "foyer", (1.35, 28.35), (1.0, 21.0, 1.1)),
    ("landing_stair_head", "passage-ff", (3.15, 21.4), (0.6, 20.5, 0.8)),
    ("library_from_landing", "library-hallway", (3.44, 20.1), (3.6, 14.4, 0.9)),
    ("living_from_hall", "upstairs-living", (3.49, 13.85), (5.0, 5.5, 1.0)),
    ("living_from_stacker", "upstairs-living", (7.6, 5.2), (2.0, 11.0, 0.9)),
    ("kitchen", "upstairs-living", (4.4, 9.6), (0.6, 6.8, 1.0)),
    ("master_corridor", "master-bedroom", (4.55, 31.7), (7.9, 34.9, 0.7)),
    ("master_window", "master-bedroom", (7.9, 35.1), (4.4, 31.8, 0.9)),
    ("dresser_arch", "dresser", (5.45, 29.97), (8.0, 30.6, 1.1)),
]
PLAN_ROOMS = FURNISHED


def render_previews(hc, fc, house):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sh = sc.display.shading
    sh.light = "STUDIO"
    sh.color_type = "MATERIAL"
    try:
        sh.show_cavity = True
        sh.cavity_type = "WORLD"
    except Exception:
        pass
    try:
        sh.show_shadows = True
        sh.shadow_intensity = 0.35
    except Exception:
        pass
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1280, 720, 100
    sc.render.image_settings.file_format = "PNG"
    try:
        sc.view_settings.view_transform = "Standard"
    except Exception:
        pass
    for m in bpy.data.materials:   # house materials: show their base colour in Workbench
        if m.name.startswith("qh_"):
            continue
        try:
            if m.node_tree:
                for n in m.node_tree.nodes:
                    if n.type == "BSDF_PRINCIPLED":
                        m.diffuse_color = tuple(n.inputs["Base Color"].default_value)
        except Exception:
            pass
    for o in list(hc.objects) + list(fc.objects):
        if o.name.startswith("UCX_"):
            o.hide_render = True
    cam_d = bpy.data.cameras.new("preview_cam")
    cam = bpy.data.objects.new("preview_cam", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    out = []
    for name, room, eye, look in VIEWS:
        fl = ROOMS[room]["floorZ"]
        cam_d.type = "PERSP"
        cam_d.lens = 16.0
        cam_d.sensor_width = 36.0
        cam_d.clip_start = 0.05
        cam_d.clip_end = 100.0
        p = Vector((eye[0], -eye[1], fl + 1.65))
        q = Vector((look[0], -look[1], fl + look[2]))
        cam.location = p
        cam.rotation_euler = (q - p).to_track_quat("-Z", "Y").to_euler()
        fp = OUT / "preview" / f"{name}.png"
        sc.render.filepath = str(fp)
        bpy.ops.render.render(write_still=True)
        out.append(f"preview/{name}.png")
    # top-down plans of each room (ceilings, roof, upper levels and ceiling fixtures hidden)
    hidden = []
    for room in PLAN_ROOMS:
        fl = ROOMS[room]["floorZ"]
        poly = ROOMS[room]["innerPolygonGame"]
        xs, zs = [p[0] for p in poly], [p[1] for p in poly]
        for o in list(hc.objects) + list(fc.objects):
            if o.name.startswith("UCX_"):
                continue
            nm = o.name
            hide = False
            if nm.split("__")[0] in ("ceiling", "roof") or nm.startswith("fix__") and ("downlights" in nm or "ceiling_fan" in nm):
                hide = True
            else:
                zmin = min((o.matrix_world @ Vector(c)).z for c in o.bound_box)
                if zmin > fl + 2.0 or (nm == "slab__first" and fl < 1.0):
                    hide = True
            if hide and not o.hide_render:
                o.hide_render = True
                hidden.append(o)
        cam_d.type = "ORTHO"
        w, h = max(xs) - min(xs) + 0.6, max(zs) - min(zs) + 0.6
        if w >= h:
            cam_d.ortho_scale = max(w, h * 16 / 9)
            cam.rotation_euler = (0.0, 0.0, 0.0)
        else:
            cam_d.ortho_scale = max(h, w * 16 / 9)
            cam.rotation_euler = (0.0, 0.0, math.radians(90))
        cam.location = Vector(((min(xs) + max(xs)) / 2, -(min(zs) + max(zs)) / 2, fl + 30.0))
        cam_d.clip_start = 0.1
        cam_d.clip_end = 30.0 - 0.0 + 2.0
        sc.render.resolution_x, sc.render.resolution_y = 1280, 720
        fp = OUT / "preview" / f"plan_{room}.png"
        sc.render.filepath = str(fp)
        bpy.ops.render.render(write_still=True)
        out.append(f"preview/plan_{room}.png")
        for o in hidden:
            o.hide_render = False
        hidden = []
    return out


main()
