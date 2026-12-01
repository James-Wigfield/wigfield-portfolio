"""build_game.py: the QuietHours game build of the house (headless Blender 5.2, the Memory Rooms kit as a library).

    blender.exe -b --factory-startup --python build_game.py -- \
        --building <.../building.json> --manifest <SourceArt/House/game-manifest.json> --out <SourceArt/House>

Writes into --out:
  house_static.fbx    everything that doesn't move (walls split per room, floors, ceilings, slabs, stairs, roof, site,
                      balustrades, frames) in world space, identity transforms, with UCX_ convex collision
  house_joinery.fbx   every moving / breakable part (leaves, panels, sashes, sections, glass), mesh local to its
                      pivot, identity transforms; the world placement is in house-objects.json
  house_shards.fbx    pre-fractured glass of the 5 sliders (seeded 2D Voronoi), each shard local to its centroid
  house-objects.json  one entry per exported render mesh (placement in UE terms, bounds, collision, materials, motion)
  materials.json      material name -> recipe, colour, roughness, metallic, glass
  leaf-fit.json       every leaf / panel union / section stack / sash vs its opening, measured from the built meshes
  build-report.json   counts, wall thicknesses, warnings, probe points for the axis check, roof clearance, seams, run time

Under the roof: every ceiling, and the frame and glass of every window that would reach it (the clerestory hi-lites),
stay ROOF_CLEAR under the roof's underside (each part's plane minus the kit's fascia depth: roof_mesh builds a part as a
slab that deep). Seams: an upper floor slab's top is closed under its floors; raking bands' grown corner ends sit just
behind the other wall's face.

Frames: plan (x east, z south) -> Blender world (x, -z, height) m -> UE cm (100 x, 100 z, 100 height).
The manifest (game-manifest.mjs) is the source of truth for game thickness, opening offsets and joinery placement.
"""

from __future__ import annotations

import argparse
import copy
import json
import math
import random
import re
import sys
import time
import zlib
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_KIT = HERE.parents[1] / "memory-rooms" / "blender"

T0 = time.perf_counter()


def log(*a):
    print(f"[game {time.perf_counter() - T0:6.1f}s]", *a, flush=True)


def parse():
    p = argparse.ArgumentParser(prog="build_game.py")
    p.add_argument("--building", required=True)
    p.add_argument("--manifest", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--kit", default=str(DEFAULT_KIT))
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    return p.parse_args(argv)


ARGS = parse()
sys.path.insert(0, str(Path(ARGS.kit).resolve()))

import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import build_building as BB  # noqa: E402
import building_io as B  # noqa: E402
import building_mesh as BM  # noqa: E402
import materials  # noqa: E402
import mrgeo  # noqa: E402
import polygon2d as P  # noqa: E402
import shell as SH  # noqa: E402
import shell_v2 as S2  # noqa: E402
from mrgeo import MB  # noqa: E402

REPORT = {"warnings": [], "rules": []}
CAPS = {"faces": 0, "area": 0.0, "inHole": 0, "inHoleWalls": set()}
G_BUILD = None   # the game building (set in main)
ELEV = {}
OBJECTS = []          # house-objects.json entries
HULLS = {}            # render mesh name -> [list of points (Blender coords: world for static, local for joinery)]
JOINERY = []          # (object, Piv, opening id) for leaf-fit
ROOF_UNDER = {}       # level id -> (under(x, q) -> (height, plane) | None, [planes]): the roof's underside (set in main)
HILITES = {}          # window opening id -> its clamp under the roof's underside (frames, glass, leaf fit)
CEIL_CLIP = {}        # ceiling name -> what the roof clip did to it (for the report)


def warn(m):
    REPORT["warnings"].append(m)
    log("WARN", m)


def rule(m):
    REPORT["rules"].append(m)


# ── small maths ────────────────────────────────────────────────────────────────────────────────────────────────
def bl(p, z=0.0):
    return Vector((float(p[0]), -float(p[1]), float(z)))


def unit2(v):
    n = math.hypot(v[0], v[1]) or 1.0
    return (v[0] / n, v[1] / n)


def dot2(a, b):
    return a[0] * b[0] + a[1] * b[1]


def r1(v):
    return round(v, 1)


def r3(v):
    return round(v, 3)


def ue_of_bl(v):
    """Blender world (m) -> UE (cm): (100 x, -100 y, 100 z)."""
    return [r1(100 * v[0]), r1(-100 * v[1]), r1(100 * v[2])]


class Piv:
    """A joinery pivot: plan point p, absolute height z, local X along plan unit vector X (Blender local Y = Z x X)."""

    def __init__(self, p, z, X):
        self.p = (float(p[0]), float(p[1]))
        self.z = float(z)
        self.X = unit2(X)
        self.theta = math.atan2(-self.X[1], self.X[0])      # Blender rotation_euler.z
        self.Y = (self.X[1], -self.X[0])                     # plan direction of local +Y

    def world(self, lx, ly, lz):
        return (self.p[0] + self.X[0] * lx + self.Y[0] * ly, self.p[1] + self.X[1] * lx + self.Y[1] * ly, self.z + lz)

    def world_bl(self, v):
        x, q, h = self.world(v[0], v[1], v[2])
        return Vector((x, -q, h))

    def matrix(self):
        return Matrix.Translation(bl(self.p, self.z)) @ Matrix.Rotation(self.theta, 4, "Z")

    def ue(self):
        return {"location": [r1(100 * self.p[0]), r1(100 * self.p[1]), r1(100 * self.z)], "yaw": round(-math.degrees(self.theta), 4)}

    def ysign_toward(self, n):
        """+1 if local +Y points along plan direction n, else -1."""
        return 1.0 if dot2(self.Y, n) > 0 else -1.0


# UE rotator maths (FRotationMatrix rows; v' = v * M) to state and self-check the motion signs in UE terms
def ue_rot(pitch=0.0, yaw=0.0, roll=0.0):
    SP, CP = math.sin(math.radians(pitch)), math.cos(math.radians(pitch))
    SY, CY = math.sin(math.radians(yaw)), math.cos(math.radians(yaw))
    SR, CR = math.sin(math.radians(roll)), math.cos(math.radians(roll))
    return [[CP * CY, CP * SY, SP],
            [SR * SP * CY - CR * SY, SR * SP * SY + CR * CY, -SR * CP],
            [-(CR * SP * CY + SR * SY), CY * SR - CR * SP * SY, CR * CP]]


def ue_apply(M, v):
    return [v[0] * M[0][i] + v[1] * M[1][i] + v[2] * M[2][i] for i in range(3)]


def ue_local_of_bl_local(v):
    return [100 * v[0], -100 * v[1], 100 * v[2]]


# ── geometry containers ─────────────────────────────────────────────────────────────────────────────────────
class Geo:
    def __init__(self):
        self.v, self.f, self.m = [], [], []

    def add(self, verts, faces, mats):
        base = len(self.v)
        self.v.extend(tuple(map(float, p)) for p in verts)
        self.f.extend(tuple(i + base for i in f) for f in faces)
        self.m.extend(mats)

    def extend(self, other):
        if other is not None:
            self.add(other.v, other.f, other.m)


def geo_of_mesh(me):
    g = Geo()
    mats = list(me.materials)
    g.add([tuple(v.co) for v in me.vertices], [tuple(p.vertices) for p in me.polygons],
          [mats[p.material_index] if mats and p.material_index < len(mats) else None for p in me.polygons])
    return g


def geo_of_bm(bm, mats):
    bm.verts.index_update()
    g = Geo()
    g.add([tuple(v.co) for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces],
          [mats[f.material_index] if mats and f.material_index < len(mats) else None for f in bm.faces])
    return g


def obj_from_geo(name, geo, coll):
    me = bpy.data.meshes.new(name)
    idx, mats, fm = {}, [], []
    for m in geo.m:
        k = m.name if m is not None else None
        if k not in idx:
            idx[k] = len(mats)
            mats.append(m)
        fm.append(idx[k])
    me.from_pydata(geo.v, [], geo.f)
    if fm:
        me.polygons.foreach_set("material_index", fm)
    me.validate(clean_customdata=False)
    for m in mats:
        me.materials.append(m)
    me.update()
    mrgeo.box_uv(me)
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def mb_obj(name, mb, coll):
    if not mb.faces:
        return None
    return mb.obj(name, coll, bevel_w=0.0)


def bake(obs):
    """Modifiers applied, parents cleared, transforms applied: every mesh in world space with an identity transform."""
    dg = bpy.context.evaluated_depsgraph_get()
    todo = []
    for ob in obs:
        if ob.type != "MESH":
            continue
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        me.transform(ob.matrix_world)
        todo.append((ob, me))
    for ob, me in todo:
        old = ob.data
        ob.modifiers.clear()
        ob.parent = None
        ob.matrix_basis = Matrix.Identity(4)
        ob.data = me
        me.name = ob.name
        if old.users == 0:
            bpy.data.meshes.remove(old)
        for k in list(ob.keys()):
            del ob[k]


def bisect_halves(me, co, no, cap_mat, close_bottom_z=None):
    """(positive-side Geo, negative-side Geo, cap faces): the mesh cut on the plane, each cut capped (scanfill; window
    loops stay holes). The kit's walls are open underneath (they stand on the floor): close_bottom_z closes that
    first, so the cut gives closed loops and each half is a closed shell."""
    out = []
    caps = []
    base_mats = list(me.materials)
    mats = base_mats + [cap_mat]
    cap_idx = len(base_mats)
    for keep_pos in (True, False):
        bm = bmesh.new()
        bm.from_mesh(me)
        if close_bottom_z is not None:
            low = [e for e in bm.edges if len(e.link_faces) == 1 and all(abs(v.co.z - close_bottom_z) < 1e-4 for v in e.verts)]
            if low:
                bmesh.ops.holes_fill(bm, edges=low, sides=0)
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        res = bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-6, plane_co=co, plane_no=no, clear_inner=keep_pos, clear_outer=not keep_pos)
        cut = [e for e in res["geom_cut"] if isinstance(e, bmesh.types.BMEdge) and e.is_valid and len(e.link_faces) == 1]
        if cut and bm.faces:
            want = -no if keep_pos else no
            try:
                r = bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=cut, normal=want)
                new_faces = [f for f in r["geom"] if isinstance(f, bmesh.types.BMFace)]
                bm.normal_update()
                flip = [f for f in new_faces if f.normal.dot(want) < 0]
                if flip:
                    bmesh.ops.reverse_faces(bm, faces=flip)
                for f in new_faces:
                    f.material_index = cap_idx
                    caps.append((f.calc_center_median().copy(), f.calc_area()))
            except Exception as e:  # never lose a wall for its cap
                warn(f"cap fill failed: {e}")
        out.append(geo_of_bm(bm, mats) if bm.faces else None)
        bm.free()
    return out[0], out[1], caps


def hull_points_box(corners):
    return [tuple(c) for c in corners]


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


# ── the game building (a deep copy of building.json with the manifest's game thicknesses and offsets) ────────
def game_building(b, M):
    g = copy.deepcopy(b)
    for k in ("title", "notes", "geo"):  # privacy: never carried into the scene
        g.pop(k, None)
    wall_game = {w["id"]: w for w in M["walls"]}
    for lv in g["levels"]:
        for w in lv["walls"]:
            w["thickness"] = wall_game[w["id"]]["gameThickness"]
    op_game = {o["id"]: o for o in M["openings"]}
    moved = []
    for o in g["openings"]:
        if abs(o["offset"] - op_game[o["id"]]["offset"]) > 1e-9:
            moved.append(f"{o['id']} {o['offset']} -> {op_game[o['id']]['offset']}")
        o["offset"] = op_game[o["id"]]["offset"]
    if moved:
        rule(f"openings moved by the manifest (thick-wall clearance): {moved}")
    g["site"]["trees"] = []
    for f in g["site"].get("features", []):
        if f.get("kind") == "letterbox" and "label" in f:
            f.pop("label")
            rule(f"site feature {f['id']}: its label (a house number) removed: no text geometry is built")
    ground = min(g["levels"], key=lambda lv: lv["elevation"])
    ground["slab"] = 0.35
    rule("ground slab built 0.35 m deep (kit default 0.12) so its edge reaches below the yard (no gap under the walls)")
    return g


# ── wall frames (mine, from the kit's junctions with game thicknesses) ──────────────────────────────────────
def wall_frames(g, lid, MW):
    J = BM.junctions(g, lid)
    out = {}
    for wid, line in J["lines"].items():
        cs = MW[wid]["centreShift"]
        lf, d, pa = line["left"], line["dir"], line["pa"]
        ends = J["walls"][wid]

        def along(p, pa=pa, d=d):
            return (p[0] - pa[0]) * d[0] + (p[1] - pa[1]) * d[1]

        out[wid] = {"id": wid, "pa": (pa[0] + lf[0] * cs, pa[1] + lf[1] * cs), "pa0": tuple(pa), "d": tuple(d), "lf": tuple(lf),
                    "t": float(line["thickness"]), "H": float(line["height"]), "L": float(line["length"]), "cs": cs,
                    "uR": tuple(sorted((along(ends["a"]["right"]), along(ends["b"]["right"])))),
                    "uL": tuple(sorted((along(ends["a"]["left"]), along(ends["b"]["left"])))), "line": line, "J": J}
    return out, J


def fpt(fr, u, w):
    return (fr["pa"][0] + fr["d"][0] * u + fr["lf"][0] * w, fr["pa"][1] + fr["d"][1] * u + fr["lf"][1] * w)


def fbox(fr, elev, u0, u1, v0, v1, w0, w1, top=None):
    """8 corners (Blender world) of a box in the wall frame; top(u, w) optionally overrides v1 per corner."""
    cs = []
    for v in (v0, v1):
        for (u, w) in ((u0, w0), (u1, w0), (u1, w1), (u0, w1)):
            vv = v if (v == v0 or top is None) else min(v1, top(u, w))
            cs.append(bl(fpt(fr, u, w), elev + vv))
    return cs


def holes_of(g, wid):
    return [{"id": o["id"], "type": o["type"], "u0": o["u0"], "u1": o["u1"], "s": o["sill"], "h": o["head"]} for o in B.wall_openings(g, wid)]


# ── static: walls split per room ────────────────────────────────────────────────────────────────────────────
def split_walls(lid, coll, frames, sides, outdoor, wmat, out_coll):
    targets = {}

    def tgt(room):
        return f"walls__{room}" if room and room not in outdoor else f"walls__outside_{lid}"

    for wid, fr in frames.items():
        if not bpy.data.objects.get(f"wall__{wid}"):
            warn(f"wall {wid}: no built object")
            continue
        co = bl(fr["pa"], 0.0)
        no = Vector((fr["lf"][0], -fr["lf"][1], 0.0))
        for nm in (f"wall__{wid}", f"wall__{wid}__skirting", f"wall__{wid}__threshold"):
            o2 = bpy.data.objects.get(nm)
            if not o2:
                continue
            gp, gn, caps = bisect_halves(o2.data, co, no, wmat, close_bottom_z=ELEV[lid] if nm == f"wall__{wid}" else None)
            if nm == f"wall__{wid}":
                holes = holes_of(G_BUILD, wid)
                for c, a_ in caps:
                    x, q = c.x, -c.y
                    u = (x - fr["pa"][0]) * fr["d"][0] + (q - fr["pa"][1]) * fr["d"][1]
                    v = c.z - ELEV[lid]
                    CAPS["faces"] += 1
                    CAPS["area"] += a_
                    if any(h["u0"] + 1e-3 < u < h["u1"] - 1e-3 and h["s"] + 1e-3 < v < h["h"] - 1e-3 for h in holes):
                        CAPS["inHole"] += 1
                        CAPS["inHoleWalls"].add(wid)
            if gp is not None:
                targets.setdefault(tgt(sides[wid]["left"]), Geo()).extend(gp)
            if gn is not None:
                targets.setdefault(tgt(sides[wid]["right"]), Geo()).extend(gn)
            bpy.data.objects.remove(o2, do_unlink=True)
        rk = bpy.data.objects.get(f"wall__{wid}__rake")
        if rk:
            targets.setdefault(f"walls__outside_{lid}", Geo()).extend(geo_of_mesh(rk.data))
            bpy.data.objects.remove(rk, do_unlink=True)
    hubs = Geo()
    for ob in list(coll.objects):
        if re.match(r"^wall__.+__hub__", ob.name):
            hubs.extend(geo_of_mesh(ob.data))
            bpy.data.objects.remove(ob, do_unlink=True)
    if hubs.f:
        targets[f"walls__hubs_{lid}"] = hubs
    made = {}
    for name, geo in targets.items():
        made[name] = obj_from_geo(name, geo, out_coll)
    return made


# ── static: UCX for walls, hubs, floors, ceilings, slab thresholds, stairs ─────────────────────────────────
def wall_hulls(g, lid, elev, frames, level, rparts):
    """{wallId: [hull corners]}: the opening grid's solid boxes, full game thickness; first/last box out to the
    mitred outer corner; walls taller than the level follow the roof plane (as the kit clips them)."""
    out = {}
    lh = float(level.get("height", 2.6))
    for wid, fr in frames.items():
        t, H = fr["t"], fr["H"]
        uS, uE = min(fr["uR"][0], fr["uL"][0]), max(fr["uR"][1], fr["uL"][1])
        holes = holes_of(g, wid)
        top = None
        U = {uS, uE}
        if H > lh + 1e-6:
            rp = BB.rake_part_for(rparts, lid, fr["line"])
            if rp is not None:
                def top(u, w, rp=rp, fr=fr):
                    x, q = fpt(fr, u, w)
                    return BB.skillion_height(rp, x, q) - elev
                h0, h1 = top(uS, 0.0), top(uE, 0.0)
                if abs(h1 - h0) > 1e-9:
                    uc = uS + (H - h0) * (uE - uS) / (h1 - h0)
                    if uS + 1e-3 < uc < uE - 1e-3:
                        U.add(uc)
        for o in holes:
            for u in (o["u0"], o["u1"]):
                if uS < u < uE:
                    U.add(u)
        U = sorted(U)
        cols = []
        for u0, u1 in zip(U, U[1:]):
            um = (u0 + u1) / 2
            cover = sorted((o["s"], o["h"]) for o in holes if o["u0"] < um < o["u1"])
            solid, v = [], 0.0
            for s, h in cover:
                if s > v + 1e-4:
                    solid.append((v, min(s, H)))
                v = max(v, h)
            if v < H - 1e-4:
                solid.append((v, H))
            cols.append([u0, u1, tuple((round(a, 6), round(b, 6)) for a, b in solid)])
        merged = []
        for c in cols:
            if merged and merged[-1][2] == c[2] and top is None:
                merged[-1][1] = c[1]
            else:
                merged.append(list(c))
        hulls = []
        for u0, u1, solid in merged:
            for v0, v1 in solid:
                if v1 - v0 < 1e-3 or u1 - u0 < 1e-3:
                    continue
                tp = top if (top is not None and abs(v1 - H) < 1e-6) else None
                hulls.append(fbox(fr, elev, u0, u1, v0, v1, -t / 2, t / 2, tp))
        out[wid] = hulls
    return out


def prism_hulls(poly, z0f, z1f):
    """Convex prisms per triangle of a (positive) plan polygon: bottom z0f(p), top z1f(p)."""
    pts = poly if P.signed_area(poly) >= 0 else list(reversed(poly))
    out = []
    for tri in S2.triangulate(pts):
        ring = [pts[i] for i in tri]
        if abs(P.signed_area(ring)) < 1e-6:   # a collinear node in the outline: nothing to collide with
            continue
        out.append([bl(p, z0f(p)) for p in ring] + [bl(p, z1f(p)) for p in ring])
    return out


def ceiling_fn(r, level, poly):
    c = r.get("ceiling") or {}
    ch = float(c.get("height", level.get("height", 2.6)))
    if c.get("shape") == "skillion" and c.get("peak") is not None:
        bx = P.bbox(poly)
        (x0, q0), (x1, q1) = bx["min"], bx["max"]
        pk, low = float(c["peak"]), c.get("low", "south")

        def cz(p):
            f = {"west": (p[0] - x0) / ((x1 - x0) or 1), "east": (x1 - p[0]) / ((x1 - x0) or 1),
                 "north": (p[1] - q0) / ((q1 - q0) or 1), "south": (q1 - p[1]) / ((q1 - q0) or 1)}[low]
            return ch + (pk - ch) * max(0.0, min(1.0, f))
        return cz
    return lambda p: ch


def stair_geometry(g, s):
    info = B.stair_steps(g, s)
    n, rise = int(info["steps"]), float(info["rise"])
    L = float(s["length"])
    rr = rise / n
    gng = L / max(1, n - 1)
    slope = rr / gng
    return n, rise, L, rr, gng, slope


def stair_soffit(g, s):
    """The flight's underside, level-relative height at u along the flight (as the kit builds it, unclamped)."""
    n, rise, L, rr, gng, slope = stair_geometry(g, s)
    finish = s.get("finish", "timber")
    if finish == "steel":
        tt = BB.STEEL_TREAD_T if s.get("color") else 0.04
        sd = BB.STEEL_SPINE_D * math.sqrt(1 + slope * slope)
        return lambda u: rr + u * slope - tt - BB.STEEL_GAP - sd
    if finish == "timber":
        return lambda u: 0.0
    wv = BB.STAIR_WAIST * math.sqrt(1 + slope * slope)
    return lambda u: u * slope - wv


def stair_wedge(g, s, elev, ground_top):
    """The ramp collision: a convex prism under the nosing line over the flight's footprint. Its underside follows
    the flight's soffit (so the space under a stair stays open, as rendered). An outside stair whose foot stands
    on paving below its level also gets a lead-in from 0.6 m in front of the first riser at paving height."""
    d = B.DIRS[s["dir"]]
    r = (-d[1], d[0])
    h = float(s["width"]) / 2
    x0, z0 = s["start"]
    n, rise, L, rr, gng, slope = stair_geometry(g, s)
    finish = s.get("finish", "timber")
    soffit = stair_soffit(g, s)
    gl = ground_top - elev   # the ground at the foot, level-relative
    if gl < -0.02:
        lead = -0.6
        u_flat = (gl + (BB.STAIR_WAIST * math.sqrt(1 + slope * slope) if finish not in ("steel", "timber") else 0.0)) / slope if finish not in ("timber",) else 0.0
        u_flat = min(max(u_flat, lead + 0.01), L - 0.01)
        prof = [(lead, gl), (u_flat, gl), (L, max(gl, soffit(L))), (L, rise)]
    else:
        ua = 0.0
        if soffit(0.0) < 0:
            ua = min(L - 0.01, -soffit(0.0) / slope) if slope else 0.0
        prof = [(0.0, 0.0), (ua, 0.0), (L, max(0.0, soffit(L))), (L, rise), (0.0, rr)]

    def P3(u, v, hh):
        return bl((x0 + d[0] * u + r[0] * v, z0 + d[1] * u + r[1] * v), elev + hh)
    pts = [P3(u, v, hh) for (u, hh) in prof for v in (-h, h)]
    return pts, prof


# ── stairs vs the static collision: nothing may stand above a flight's soffit inside its footprint ──────────
STAIR_INFO = []   # filled in main: one dict per stair
CLIP_LOG = {"piecesTouched": 0, "piecesOut": 0, "removedWhole": 0, "keptHigh": 0, "byMesh": {}}


def _hull_bm(pts):
    bm = bmesh.new()
    for p in pts:
        bm.verts.new(p)
    try:
        res = bmesh.ops.convex_hull(bm, input=bm.verts[:], use_existing_faces=False)
    except Exception:
        bm.free()
        return None
    junk = list({v for v in res["geom_interior"] + res["geom_unused"] if isinstance(v, bmesh.types.BMVert)})
    if junk:
        bmesh.ops.delete(bm, geom=junk, context="VERTS")
    return bm


def halfspace(pts, co, no):
    """The convex piece (its vertices) on the side (p - co) . no <= 0, or None when nothing with volume is left."""
    if pts is None:
        return None
    ds = [(Vector(p) - co).dot(no) for p in pts]
    if max(ds) <= 1e-7:
        return pts
    if min(ds) >= -1e-7:
        return None
    bm = _hull_bm(pts)
    if bm is None or len(bm.faces) < 4:
        if bm:
            bm.free()
        return None
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-7, plane_co=co, plane_no=no, clear_outer=True)
    out = [tuple(v.co) for v in bm.verts]
    bm.free()
    if len(out) < 4:
        return None
    ext = [max(p[i] for p in out) - min(p[i] for p in out) for i in range(3)]
    if min(ext) < 2e-4:
        return None
    return out


def clip_for_stair(pts, st, seg=0.25):
    """Split a convex collision piece against one stair: the parts outside its footprint unchanged; inside, convex
    pieces at most `seg` long along the flight, each topped at the lowest soffit over its span minus 1 cm (a part
    that stays 2.0 m or more above the nosing line over its span is kept as it is). None when untouched."""
    S = Vector((st["x0"], -st["z0"], 0.0))
    D = Vector((st["d"][0], -st["d"][1], 0.0))
    R = Vector((st["r"][0], -st["r"][1], 0.0))
    h, L = st["h"], st["L"]
    us = [(Vector(p) - S).dot(D) for p in pts]
    vs = [(Vector(p) - S).dot(R) for p in pts]
    if max(vs) <= -h + 2e-3 or min(vs) >= h - 2e-3 or max(us) <= 2e-3 or min(us) >= L - 2e-3:
        return None
    out = []
    left = halfspace(pts, S - R * h, R)
    rest = halfspace(pts, S - R * h, -R)
    right = halfspace(rest, S + R * h, -R)
    mid = halfspace(rest, S + R * h, R)
    before = halfspace(mid, S, D)
    mid2 = halfspace(mid, S, -D)
    after = halfspace(mid2, S + D * L, -D)
    inside = halfspace(mid2, S + D * L, D)
    out += [p for p in (left, right, before, after) if p]
    if inside:
        ui = [(Vector(p) - S).dot(D) for p in inside]
        ua, ub = max(0.0, min(ui)), min(L, max(ui))
        if min(p[2] for p in inside) >= st["elev"] + max(st["nosing"](ua), st["nosing"](ub)) + 2.0:
            CLIP_LOG["keptHigh"] += 1     # all of it 2 m or more over the nosing line: no need to split it
            return out + [inside]
        n = max(1, int(math.ceil((ub - ua) / seg - 1e-9)))
        for k in range(n):
            u0, u1 = ua + (ub - ua) * k / n, ua + (ub - ua) * (k + 1) / n
            piece = halfspace(inside, S + D * u0, -D)
            piece = halfspace(piece, S + D * u1, D)
            if not piece:
                continue
            nos_max = st["elev"] + max(st["nosing"](u0), st["nosing"](u1))
            if min(p[2] for p in piece) >= nos_max + 2.0:
                out.append(piece)
                CLIP_LOG["keptHigh"] += 1
                continue
            top = st["elev"] + min(st["soffit"](u0), st["soffit"](u1)) - 0.01
            low = halfspace(piece, Vector((0.0, 0.0, top)), Vector((0.0, 0.0, 1.0)))
            if low:
                out.append(low)
            else:
                CLIP_LOG["removedWhole"] += 1
    return out


def clip_static_hulls_for_stairs():
    for name in list(HULLS):
        if not (name.startswith("walls__") or name.startswith("ceiling__") or name.startswith("slab__")):
            continue
        new = []
        touched = 0
        for pts in HULLS[name]:
            pieces = [pts]
            for st in STAIR_INFO:
                nxt = []
                for pc in pieces:
                    r_ = clip_for_stair(pc, st)
                    if r_ is None:
                        nxt.append(pc)
                    else:
                        touched += 1
                        nxt.extend(r_)
                pieces = nxt
            new.extend(pieces)
        if touched:
            CLIP_LOG["piecesTouched"] += touched
            CLIP_LOG["byMesh"][name] = {"before": len(HULLS[name]), "after": len(new)}
            HULLS[name] = new
    CLIP_LOG["piecesOut"] = sum(v["after"] for v in CLIP_LOG["byMesh"].values())


def vertical_hits(obs, x, y):
    """[(name, zmin, zmax)] of every (convex) mesh a vertical line at Blender (x, y) passes through."""
    hits = []
    for ob in obs:
        bb = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
        if x < min(p.x for p in bb) - 1e-6 or x > max(p.x for p in bb) + 1e-6 or y < min(p.y for p in bb) - 1e-6 or y > max(p.y for p in bb) + 1e-6:
            continue
        me = ob.data
        zs = []
        for poly in me.polygons:
            vv = [me.vertices[i].co for i in poly.vertices]
            for k in range(1, len(vv) - 1):
                a, b_, c = vv[0], vv[k], vv[k + 1]
                den = (b_.y - c.y) * (a.x - c.x) + (c.x - b_.x) * (a.y - c.y)
                if abs(den) < 1e-12:
                    continue
                l1 = ((b_.y - c.y) * (x - c.x) + (c.x - b_.x) * (y - c.y)) / den
                l2 = ((c.y - a.y) * (x - c.x) + (a.x - c.x) * (y - c.y)) / den
                l3 = 1 - l1 - l2
                if min(l1, l2, l3) >= -1e-7:
                    zs.append(l1 * a.z + l2 * b_.z + l3 * c.z)
        if zs:
            hits.append((ob.name, min(zs), max(zs)))
    return hits


def stair_checks(ucx_obs):
    """20 points along each stair's centreline: the ramp top there and the lowest static UCX above it (>= 2.0 m
    clear, or the floor the stair arrives at); a UCX spanning the ramp level there is a blocker. Plus the clear
    width between the collision on either side of the flight (its side walls)."""
    out = {}
    for st in STAIR_INFO:
        S = Vector((st["x0"], -st["z0"], 0.0))
        R = Vector((st["r"][0], -st["r"][1], 0.0))
        pts = []
        ok_all = True
        for k in range(20):
            u = st["L"] * (k + 0.5) / 20
            px, pz = st["x0"] + st["d"][0] * u, st["z0"] + st["d"][1] * u
            ramp = st["elev"] + st["ramp"](u)
            above, block = None, []
            for name, z0_, z1_ in vertical_hits(ucx_obs, px, -pz):
                if name.startswith(f"UCX_stair__{st['id']}_"):
                    continue
                if z0_ > ramp + 0.005:
                    if above is None or z0_ < above[1]:
                        above = (name, z0_)
                elif z1_ > ramp + 0.005:
                    block.append(name)
            clear = None if above is None else round(above[1] - ramp, 3)
            arrival = above is not None and above[0].startswith(f"UCX_{st['arrival']}_")
            ok = not block and (above is None or clear >= 2.0 or arrival)
            ok_all = ok_all and ok
            pts.append({"u": round(u, 3), "plan": [round(px, 3), round(pz, 3)], "rampZ": round(ramp, 3), "ue": [r1(100 * px), r1(100 * pz), r1(100 * ramp)],
                        "lowestAbove": None if above is None else above[0], "lowestAboveZ": None if above is None else round(above[1], 3),
                        "clearM": clear, "blockers": block, "ok": ok})
        rec = {"points": pts, "arrivalFloor": st["arrival"]}
        # walking width at each point: the nearest collision either side of the centreline between the ramp and 2 m
        # above it (its own side walls, walls, balustrades)
        D = Vector((st["d"][0], -st["d"][1], 0.0))
        boxes = []
        for ob in ucx_obs:
            if ob.name.startswith(f"UCX_stair__{st['id']}_") and not any(abs(v.co.z) < -1 for v in ob.data.vertices):
                pass
            vv = [ob.matrix_world @ v.co for v in ob.data.vertices]
            us = [(q - S).dot(D) for q in vv]
            vs = [(q - S).dot(R) for q in vv]
            boxes.append((ob.name, min(us), max(us), min(vs), max(vs), min(q.z for q in vv), max(q.z for q in vv)))
        widths = []
        for k in range(20):
            u = st["L"] * (k + 0.5) / 20
            ramp = st["elev"] + st["ramp"](u)
            lo, hi = -9.0, 9.0
            lo_n = hi_n = None
            for name, u0, u1, v0, v1, z0, z1 in boxes:
                if name.startswith(f"UCX_stair__{st['id']}_00"):   # the ramp itself
                    continue
                if not (u0 < u < u1) or z1 <= ramp + 0.05 or z0 >= ramp + 2.0:
                    continue
                if v1 <= 0.0 and v1 > lo:
                    lo, lo_n = v1, name
                elif v0 >= 0.0 and v0 < hi:
                    hi, hi_n = v0, name
                elif v0 < 0.0 < v1:
                    lo, hi, lo_n, hi_n = 0.0, 0.0, name, name
            widths.append((round(hi - lo, 4), lo_n, hi_n, round(u, 3)))
        wmin = min(widths, key=lambda t: t[0])
        rec["clearWidthMinM"] = wmin[0]
        rec["clearWidthAt"] = {"u": wmin[3], "left": wmin[1], "right": wmin[2]}
        rec["widthOk"] = wmin[0] >= st["width"] - 2e-3
        ok_all = ok_all and rec["widthOk"]
        # complex-collision meshes (roof, site) above the flight: information (UE uses complex-as-simple there)
        cplx = [ob for ob in bpy.data.objects if ob.type == "MESH" and (ob.name.startswith("roof__") or ob.name.startswith("site__"))]
        lows = []
        for q in pts:
            best = None
            for ob in cplx:
                me = ob.data
                x, y = q["plan"][0], -q["plan"][1]
                for poly in me.polygons:
                    vv = [me.vertices[i].co for i in poly.vertices]
                    if x < min(a.x for a in vv) - 1e-6 or x > max(a.x for a in vv) + 1e-6 or y < min(a.y for a in vv) - 1e-6 or y > max(a.y for a in vv) + 1e-6:
                        continue
                    for kk in range(1, len(vv) - 1):
                        a, b_, c = vv[0], vv[kk], vv[kk + 1]
                        den = (b_.y - c.y) * (a.x - c.x) + (c.x - b_.x) * (a.y - c.y)
                        if abs(den) < 1e-12:
                            continue
                        l1 = ((b_.y - c.y) * (x - c.x) + (c.x - b_.x) * (y - c.y)) / den
                        l2 = ((c.y - a.y) * (x - c.x) + (a.x - c.x) * (y - c.y)) / den
                        if min(l1, l2, 1 - l1 - l2) >= -1e-7:
                            z = l1 * a.z + l2 * b_.z + (1 - l1 - l2) * c.z
                            if z > q["rampZ"] + 0.005 and (best is None or z < best[1]):
                                best = (ob.name, z)
            lows.append(None if best is None else round(best[1] - q["rampZ"], 3))
            q["lowestComplexAbove"] = None if best is None else best[0]
            q["lowestComplexClearM"] = None if best is None else round(best[1] - q["rampZ"], 3)
        rec["complexMinClearM"] = min((x for x in lows if x is not None), default=None)
        rec["ok"] = ok_all
        out[st["id"]] = rec
    return out


# ── the roof's underside: ceilings and clerestory frames / glass stay under it ─────────────────────────────
ROOF_CLEAR = 0.02              # every ceiling and every clamped window frame stays at least this far under it
ROOF_UNDER_DEPTH = BB.FASCIA   # the kit builds each roof part as a slab this deep (roof_mesh: a fascia band round the
                               # edge and a soffit under the WHOLE part), so its underside is its plane minus this
ROOF_CLIP_EXEMPT = {           # ceilings left exactly as the kit builds them (render mesh and UCX)
    "ceiling__garage": "the roller-door sections ride their track up to riseCm 264.3 above the garage floor (2.743 m), "
                       "which the clipped ceiling would cut into under the lean-to; a strip of its soffit showing is accepted",
}


def roof_plane(rp):
    """(c, gx, gy): a roof part's top surface as z = c + gx X + gy Y (Blender world, X = x, Y = -q, absolute m), as
    BB.skillion_height has it; None for a gable / hip part."""
    if rp["typ"] == "flat":
        return (rp["z0"], 0.0, 0.0)
    if rp["typ"] != "skillion":
        return None
    k = math.tan(rp["pitch"])
    return {"west": (rp["z0"] - k * rp["x0"], k, 0.0), "east": (rp["z0"] + k * rp["x1"], -k, 0.0),
            "north": (rp["z0"] - k * rp["q0"], 0.0, -k), "south": (rp["z0"] + k * rp["q1"], 0.0, k)}[rp["low"]]


def roof_covers(rp, x, q, eps=1e-6):
    """A part is over plan (x, q) inside its outline grown by the overhang, and (a skillion) up-slope of it across the
    same width: its plane carried on past the high edge, so a ceiling running out from under a lean-to's high side
    (the garage under the ground-level part) ramps down to it instead of stepping at the outline."""
    inx = rp["x0"] - eps <= x <= rp["x1"] + eps
    inq = rp["q0"] - eps <= q <= rp["q1"] + eps
    if rp["typ"] != "skillion":
        return inx and inq
    return {"west": inq and x >= rp["x0"] - eps, "east": inq and x <= rp["x1"] + eps,
            "north": inx and q >= rp["q0"] - eps, "south": inx and q <= rp["q1"] + eps}[rp["low"]]


def roof_under_fn(rparts, level_id):
    """(under, planes) for the parts roofing `level_id` (the kit's pairing, as for raking walls): under(x, q) ->
    (absolute height of the lowest underside over plan (x, q), its plane (c, gx, gy)) or None; planes = every
    underside plane, to cut meshes along."""
    parts = []
    for rp in rparts:
        if rp["level"] != level_id:
            continue
        pl = roof_plane(rp)
        if pl is None:
            warn(f"roof part over level {level_id} is a {rp['typ']}: nothing is clipped under it")
            continue
        parts.append((rp, (pl[0] - ROOF_UNDER_DEPTH, pl[1], pl[2])))

    def under(x, q):
        best = None
        for rp, (c, gx, gy) in parts:
            if roof_covers(rp, x, q):
                z = c + gx * x - gy * q
                if best is None or z < best[0]:
                    best = (z, (c, gx, gy))
        return best
    return under, sorted({pl for _, pl in parts})


def ceiling_layer_down(v):
    """A kit ceiling is two layers, its underside (faces down) and its top CEIL_T above (faces up), no edges."""
    return any(f.normal.z < 0 for f in v.link_faces)


def clip_ceiling_under_roof(ob, under):
    """Lower a ceiling (world space) wherever its top would come within ROOF_CLEAR of the roof's underside: each layer
    is first cut where it crosses its limit (so the clipped part follows the roof and the rest keeps its height), then
    every vertex above its limit goes down onto it (both layers by the same amount: the thickness is kept). Returns
    {verticesLowered, maxDropM, beforeMinClearM}."""
    fn, planes = under
    me = ob.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.normal_update()
    before = None
    for v in bm.verts:
        u = fn(v.co.x, -v.co.y)
        if u is not None:
            top = v.co.z + (SH.CEIL_T if ceiling_layer_down(v) else 0.0)
            before = u[0] - top if before is None else min(before, u[0] - top)
    for c, gx, gy in planes:
        no = Vector((-gx, -gy, 1.0)).normalized()
        for down, off in ((False, ROOF_CLEAR), (True, ROOF_CLEAR + SH.CEIL_T)):
            fs = [f for f in bm.faces if (f.normal.z < 0) == down]
            if not fs:
                continue
            vs = list({v for f in fs for v in f.verts})
            es = list({e for f in fs for e in f.edges})
            bmesh.ops.bisect_plane(bm, geom=vs + es + fs, dist=1e-6, plane_co=Vector((0.0, 0.0, c - off)), plane_no=no)
            bm.normal_update()
    moved, drop = 0, 0.0
    for v in bm.verts:
        u = fn(v.co.x, -v.co.y)
        if u is None:
            continue
        lim = u[0] - ROOF_CLEAR - (SH.CEIL_T if ceiling_layer_down(v) else 0.0)
        if v.co.z > lim + 1e-9:
            drop = max(drop, v.co.z - lim)
            v.co.z = lim
            moved += 1
    if moved:
        bm.to_mesh(me)
        me.update()
    bm.free()
    return {"verticesLowered": moved, "maxDropM": round(drop, 4), "beforeMinClearM": None if before is None else round(before, 4)}


def clip_ceiling_hull(pts, under, name):
    """A ceiling's convex collision prism (its bottom ring, then its top ring) clipped as its mesh is: split where its
    top crosses the limit, the part beyond lowered onto it (an affine move, so it stays convex). Returns the pieces."""
    fn, _ = under
    n = len(pts) // 2
    top = [Vector(p) for p in pts[n:]]
    nrm = next((c for c in ((top[1] - top[0]).cross(top[i] - top[0]) for i in range(2, len(top))) if abs(c.z) > 1e-9), None)
    if nrm is None:
        return [pts]
    a = top[0]

    def D(X, Y):   # limit minus the prism's top over (X, Y), and the roof plane there
        u = fn(X, -Y)
        return None if u is None else (u[0] - ROOF_CLEAR - (a.z - (nrm.x * (X - a.x) + nrm.y * (Y - a.y)) / nrm.z), u[1])
    ds = [D(p[0], p[1]) for p in pts]
    if all(d is None or d[0] >= -1e-9 for d in ds):
        return [pts]
    pls = {d[1] for d in ds if d is not None}
    if any(d is None for d in ds) or len(pls) > 1:
        warn(f"{name}: a collision piece runs out from under the roof part clipping it: each point lowered on its own")
        return [[(p[0], p[1], p[2] + min(0.0, d[0]) if d else p[2]) for p, d in zip(pts, ds)]]
    c, gx, gy = next(iter(pls))
    g = Vector((gx + nrm.x / nrm.z, gy + nrm.y / nrm.z, 0.0))   # the gradient of D over plan
    if g.length < 1e-9:
        return [[(p[0], p[1], p[2] + ds[0][0]) for p in pts]]
    co = Vector((pts[0][0], pts[0][1], 0.0)) - g * (ds[0][0] / g.length_squared)   # a point where D = 0
    out = []
    keep = halfspace(pts, co, -g)       # D >= 0: unchanged
    low = halfspace(pts, co, g)         # D <= 0: lowered onto the limit
    if keep:
        out.append(keep)
    if low:
        out.append([(p[0], p[1], p[2] + min(0.0, D(p[0], p[1])[0])) for p in low])
    return out


def plan_window_clamps(g, M, MW):
    """Every window whose aluminium frame would reach within ROOF_CLEAR of the roof's underside (the nine clerestory
    hi-lites under the skillion: building.json puts their heads 6-11 cm above it): HILITES[id] = its limit, so its frame
    (architraves_and_frames), its glass (build_window) and its leaf-fit row follow the underside ROOF_CLEAR under it
    (raking along a wall the roof slopes along). The wall hole and every pivot are unchanged."""
    frames_by = {}
    for o in M["openings"]:
        if o["cls"] not in ("window", "window-high"):
            continue
        lid = o["level"]
        under = ROOF_UNDER.get(lid)
        if under is None:
            continue
        fn = under[0]
        elev = ELEV[lid]
        if lid not in frames_by:
            frames_by[lid] = wall_frames(g, lid, MW)[0]
        fr = frames_by[lid][o["wall"]]
        hh = next(x for x in holes_of(g, o["wall"]) if x["id"] == o["id"])
        ws = 1.0 if dot2(o["normal"], fr["lf"]) > 0 else -1.0
        wg = ws * 0.05 * fr["t"]
        lims = [fn(*fpt(fr, u, w)) for u in (hh["u0"], hh["u1"]) for w in (wg - 0.025, wg + 0.025)]
        if any(r is None for r in lims) or min(r[0] for r in lims) - ROOF_CLEAR - elev >= hh["h"] - 1e-9:
            continue
        if abs(hh["h"] - (o["sill"] + o["height"])) > 1e-6:
            warn(f"{o['id']}: hole head {hh['h']} vs manifest {o['sill'] + o['height']}")
        if o["joinery"]["operable"] != "fixed":
            warn(f"{o['id']}: a {o['joinery']['operable']} window reaches the roof: only fixed panes are clamped")
            continue

        def lim(x, q, fn=fn, elev=elev):   # the frame's top limit over plan (x, q), level-relative
            r = fn(x, q)
            return 1e9 if r is None else r[0] - ROOF_CLEAR - elev
        fw = o["joinery"]["frame"]["width"]
        HILITES[o["id"]] = {"lim": lim, "fr": fr, "wg": wg, "u0": hh["u0"], "u1": hh["u1"], "s": hh["s"], "h": hh["h"], "fw": fw,
                            "elev": elev, "level": lid, "wall": o["wall"],
                            "dataHeadAboveUnderM": round(max(hh["h"] + elev - r[0] for r in lims), 4)}
        clear = min(min(hh["h"], r[0] - ROOF_CLEAR - elev) for r in lims) - fw - (hh["s"] + fw)
        if clear < 0.03:
            warn(f"{o['id']}: clamped under the roof its clear opening is {clear:.3f} m at its lowest")
    if HILITES:
        rule(f"windows clamped under the roof's underside (frame and glass tops {ROOF_CLEAR} m under it, following it; pivots and wall holes unchanged): {sorted(HILITES)}")


# ── seams ──────────────────────────────────────────────────────────────────────────────────────────────────
SLAB_LID_DROP = 0.003    # an upper floor slab's top: closed this far under the floors
RAKE_END_RECESS = 0.002  # a raking band's grown corner end: pulled back this far behind the other wall's face


def close_slab_top(sg, elev):
    """The kit's floor slab is open on top (floors and the band under the walls sit at the level's height; the slab
    itself is its underside and edges), and its edge is grown by the level's THICKEST exterior wall (f-n2, 0.25 m), so
    beside a thinner one (0.23 m) it stands 1 cm proud: a slot open into the hollow slab at floor level along the
    facade. The low moon shines in through it and out through the slab's underside (back-facing to the light, so it
    casts no shadow): the bright dashed line on the garage pier under the master bedroom's overhang. Close it: a copy
    of the underside, facing up, SLAB_LID_DROP under the floors (hidden by them, the band and the walls; it shows only as
    the slot's floor). Adds to sg; returns the faces added."""
    cand = []
    for f, m in zip(sg.f, sg.m):
        pts = [Vector(sg.v[i]) for i in f]
        n = Vector((0.0, 0.0, 0.0))
        for i in range(len(pts)):
            a, b = pts[i], pts[(i + 1) % len(pts)]
            n.x += (a.y - b.y) * (a.z + b.z)
            n.y += (a.z - b.z) * (a.x + b.x)
            n.z += (a.x - b.x) * (a.y + b.y)
        if n.length > 1e-12 and n.normalized().z < -0.999:
            cand.append((f, m, max(p.z for p in pts) - min(p.z for p in pts), min(p.z for p in pts)))
    if not cand:
        return 0
    zb = min(c[3] for c in cand)
    verts, faces, mats = [], [], []
    for f, m, dz, z in cand:
        if dz > 1e-5 or abs(z - zb) > 1e-4:
            continue
        base = len(verts)
        verts += [(sg.v[i][0], sg.v[i][1], elev - SLAB_LID_DROP) for i in f]
        faces.append(tuple(base + k for k in reversed(range(len(f)))))
        mats.append(m)
    sg.add(verts, faces, mats)
    return len(faces)


def recess_rake_corner_ends(g, lid, coll):
    """The kit grows a raking band (a wall's part above the level up to a skillion roof) by half its thickness at a
    corner to close it, so its end face lies in the other wall's outer face, coplanar with that wall's raking band (or
    full-height body) over the corner: the two flicker against each other, worst where they differ in colour (f-e6's
    painted end in f-s4's timber rake under the roof's fascia: the master bedroom's south-east corner). Pull every grown
    end back RAKE_END_RECESS so the other wall's face is always in front. Returns the ends moved."""
    J = BM.junctions(g, lid)
    n = 0
    for wid, line0 in J["lines"].items():
        ob = bpy.data.objects.get(f"wall__{wid}__rake")
        if ob is None:
            continue

        def straight_on(nid, wid=wid, line0=line0):   # as build_building.build_level decides it
            for w2 in J["lines"].values():
                if w2["id"] == wid or nid not in (w2["a"], w2["b"]):
                    continue
                if abs(w2["dir"][0] * line0["dir"][1] - w2["dir"][1] * line0["dir"][0]) < 1e-3:
                    return True
            return False
        t2 = float(line0["thickness"]) / 2
        L = float(line0["length"])
        d, pa = line0["dir"], line0["pa"]
        dv = Vector((d[0], -d[1], 0.0))
        grown_a, grown_b = not straight_on(line0["a"]), not straight_on(line0["b"])
        hit_a = hit_b = False
        for v in ob.data.vertices:
            u = (v.co.x - pa[0]) * d[0] + (-v.co.y - pa[1]) * d[1]
            if grown_a and u < -t2 + 1e-4:
                v.co += dv * RAKE_END_RECESS
                hit_a = True
            elif grown_b and u > L + t2 - 1e-4:
                v.co -= dv * RAKE_END_RECESS
                hit_b = True
        ob.data.update()
        n += int(hit_a) + int(hit_b)
    return n


# ── static: balustrades and frames ─────────────────────────────────────────────────────────────────────────
GLASS_BAL_T = 0.012


def balustrade(name, a, b, side_n, z_floor, z_bottom, coll, mats, top=1.0, offset=0.03, sloped=None):
    """A glass balustrade from plan a to b, standing `offset` m to side_n of the line, glass from z_bottom up to
    z_floor + top (a 40x40 rail on top, a 40 mm shoe under the glass). sloped=(fa, fb): bottom/top follow a
    line (a raking stair balustrade): heights at a / b given as (bottom_a, bottom_b)."""
    glass_m, rail_m = mats
    d = unit2((b[0] - a[0], b[1] - a[1]))
    Lh = math.hypot(b[0] - a[0], b[1] - a[1])
    n = unit2(side_n)
    c0 = (a[0] + n[0] * offset, a[1] + n[1] * offset)
    mb = MB()

    def corner(u, w, z):
        return bl((c0[0] + d[0] * u + n[0] * w, c0[1] + d[1] * u + n[1] * w), z)

    def zb(u):
        if sloped:
            return sloped[0] + (sloped[1] - sloped[0]) * u / Lh
        return z_bottom

    def zt(u):
        return (zb(u) if sloped else z_floor) + top

    def box(u0, u1, w0, w1, f0, f1, mat):
        mb.box8([corner(u0, w0, f0(u0)), corner(u1, w0, f0(u1)), corner(u1, w1, f0(u1)), corner(u0, w1, f0(u0)),
                 corner(u0, w0, f1(u0)), corner(u1, w0, f1(u1)), corner(u1, w1, f1(u1)), corner(u0, w1, f1(u0))], mat)
    gt = GLASS_BAL_T / 2
    box(0.0, Lh, -gt, gt, lambda u: zb(u) + 0.04, lambda u: zt(u) - 0.04, glass_m)
    box(0.0, Lh, -0.02, 0.02, lambda u: zt(u) - 0.04, zt, rail_m)
    box(0.0, Lh, -0.02, 0.02, zb, lambda u: zb(u) + 0.04, rail_m)
    ob = mb_obj(name, mb, coll)
    hull = [corner(u, w, f(u)) for u in (0.0, Lh) for w in (-0.02, 0.02) for f in (zb, zt)]
    HULLS.setdefault(name, []).append(hull)
    return ob


def architraves_and_frames(g, M, lid, elev, frames, sides, outdoor, coll):
    """Architraves (60 x 15 mm) round every door / slider / cased opening on both faces (outside the hole) and the
    aluminium window frames (40 mm, inside the hole, 50 mm deep at the glass line)."""
    ops = {o["id"]: o for o in M["openings"] if o["level"] == lid}
    trim_in = SH.trim_mat(SH.TRIM)
    mb = MB()
    n_arch = n_win = 0
    for wid, fr in frames.items():
        holes = holes_of(g, wid)
        t = fr["t"]
        for hh in holes:
            o = ops.get(hh["id"])
            if o is None:
                continue
            cls = o["cls"]
            col = o.get("color") or "#2a2b2d"
            if cls in ("window", "window-high"):
                alu = materials.get("metal", col, painted=True)
                nout = o["normal"]
                ws = 1.0 if dot2(nout, fr["lf"]) > 0 else -1.0
                wg = ws * 0.05 * t
                u0, u1, s, h = hh["u0"], hh["u1"], hh["s"], hh["h"]
                fw = 0.04
                cl = HILITES.get(hh["id"])
                if cl is None:
                    for (a, b_, c, d_) in ((u0, u0 + fw, s, h), (u1 - fw, u1, s, h), (u0 + fw, u1 - fw, s, s + fw), (u0 + fw, u1 - fw, h - fw, h)):
                        mb.box8(fbox(fr, elev, a, b_, c, d_, wg - 0.025, wg + 0.025), alu)
                else:
                    # under the roof: jamb tops and the head bar follow its underside ROOF_CLEAR under it (per corner)
                    def ftop(u, w, fr=fr, lim=cl["lim"], h=h):
                        return min(h, lim(*fpt(fr, u, w)))
                    w0_, w1_ = wg - 0.025, wg + 0.025
                    for (a, b_) in ((u0, u0 + fw), (u1 - fw, u1)):
                        mb.box8(fbox(fr, elev, a, b_, s, h, w0_, w1_, top=ftop), alu)
                    mb.box8(fbox(fr, elev, u0 + fw, u1 - fw, s, s + fw, w0_, w1_), alu)
                    mb.box8([bl(fpt(fr, u, w), elev + ftop(u, w) + dv) for dv in (-fw, 0.0)
                             for (u, w) in ((u0 + fw, w0_), (u1 - fw, w0_), (u1 - fw, w1_), (u0 + fw, w1_))], alu)
                n_win += 1
                continue
            if cls not in ("door", "door-ext", "slider", "cavity", "bifold", "cased"):
                continue
            n_arch += 1
            u0, u1, s, h = hh["u0"], hh["u1"], hh["s"], hh["h"]
            uc = (u0 + u1) / 2
            for side in (-1, 1):
                urange = fr["uR"] if side < 0 else fr["uL"]
                room = sides[wid]["right"] if side < 0 else sides[wid]["left"]
                outside = (not room) or room in outdoor
                mat = SH.trim_mat(col) if outside else trim_in
                wf = side * t / 2
                w0, w1 = sorted((wf, wf + side * 0.015))
                aw = 0.06
                vb = s - aw if s > 0.05 else 0.0
                rects = [(u0 - aw, u0, vb, h + aw), (u1, u1 + aw, vb, h + aw), (u0 - aw, u1 + aw, h, h + aw)]
                if s > 0.05:
                    rects.append((u0 - aw, u1 + aw, s - aw, s))
                for (a, b_, c, d_) in rects:
                    a, b_ = max(a, urange[0]), min(b_, urange[1])
                    d_ = min(d_, fr["H"])
                    for oh in holes:
                        if oh["id"] == hh["id"]:
                            continue
                        if min(d_, oh["h"]) - max(c, oh["s"]) <= 0 or min(b_, oh["u1"]) - max(a, oh["u0"]) <= 0:
                            continue
                        if uc < (oh["u0"] + oh["u1"]) / 2:
                            b_ = min(b_, oh["u0"])
                        else:
                            a = max(a, oh["u1"])
                    if b_ - a < 0.003 or d_ - c < 0.003:
                        continue
                    mb.box8(fbox(fr, elev, a, b_, c, d_, w0, w1), mat)
    ob = mb_obj(f"frames__{lid}", mb, coll)
    return ob, n_arch, n_win


# ── joinery ────────────────────────────────────────────────────────────────────────────────────────────────
def lbox(mb, x0, x1, y0, y1, z0, z1, mat):
    mb.box((min(x0, x1), min(y0, y1), min(z0, z1)), (max(x0, x1), max(y0, y1), max(z0, z1)), mat)


def box_pts(x0, x1, y0, y1, z0, z1):
    return [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]


def add_joinery(name, mb, piv, coll, *, kind, opening, part, level, rooms, motion, hulls, fbx="house_joinery.fbx", extra=None):
    ob = mb_obj(name, mb, coll)
    if ob is None:
        warn(f"joinery {name}: empty")
        return None
    HULLS[name] = hulls
    JOINERY.append((ob, piv, opening))
    entry = {"name": name, "fbx": fbx, "kind": kind, "level": level, "room": rooms[0] if rooms else None, "rooms": rooms,
             "opening": opening, "part": part, "ue": piv.ue(), "motion": motion}
    if extra:
        entry.update(extra)
    OBJECTS.append(entry)
    return ob


def handle_lever(mb, x, z, face_y, out, mat, toward_hinge=-1.0):
    """A lever handle on one face: rose, neck and a 120 mm lever pointing toward the hinge."""
    f = face_y
    lbox(mb, x - 0.025, x + 0.025, f, f + out * 0.008, z - 0.035, z + 0.035, mat)
    lbox(mb, x - 0.009, x + 0.009, f + out * 0.008, f + out * 0.05, z - 0.009, z + 0.009, mat)
    xa, xb = x + 0.012 * (-toward_hinge), x + toward_hinge * 0.12
    lbox(mb, xa, xb, f + out * 0.04, f + out * 0.058, z - 0.01, z + 0.01, mat)


def build_swing(o, elev, coll, mats):
    j = o["joinery"]
    piv = Piv(j["pivot"], elev, j["latchDir"])
    N = j["intoNormal"]
    s = piv.ysign_toward((-N[0], -N[1]))         # +1: local +Y runs into the wall (behind the swing face)
    W, Hh, T, zb = j["leafW"], j["leafH"], j["leafT"], 0.008
    y0, y1 = sorted((0.0, s * T))
    col = o.get("color") or "#f4f2ee"
    glazed = bool(j.get("glazed"))
    leaf_m = materials.get("metal", col, painted=True) if glazed else materials.get("plaster", col)
    mb = MB()
    hulls = []
    if glazed:
        st, tr, br = 0.11, 0.11, 0.20
        parts = [(0, st, zb, zb + Hh), (W - st, W, zb, zb + Hh), (st, W - st, zb, zb + br), (st, W - st, zb + Hh - tr, zb + Hh)]
        for (a, b_, c, d_) in parts:
            lbox(mb, a, b_, y0, y1, c, d_, leaf_m)
            hulls.append(box_pts(a, b_, y0, y1, c, d_))
    else:
        lbox(mb, 0, W, y0, y1, zb, zb + Hh, leaf_m)
        hulls.append(box_pts(0, W, y0, y1, zb, zb + Hh))
    hm = materials.get("metal", "#9a9ca0")
    hx = W - 0.07
    handle_lever(mb, hx, 1.0, y0, -1.0, hm)
    handle_lever(mb, hx, 1.0, y1, 1.0, hm)
    # motion: + yaw opens into swingInto?
    open_bl = 1.0 if dot2(piv.Y, N) > 0 else -1.0        # Blender rotation sign that opens into the room
    sign = -open_bl                                          # UE yaw = -Blender angle
    # self-check in UE terms: the latch edge must move into the swing room
    yaw0 = piv.ue()["yaw"]
    p0 = ue_apply(ue_rot(yaw=yaw0), [100 * W, 0, 0])
    p1 = ue_apply(ue_rot(yaw=yaw0 + sign * 30), [100 * W, 0, 0])
    if (p1[0] - p0[0]) * N[0] + (p1[1] - p0[1]) * N[1] <= 0:
        warn(f"{o['id']}: openSign self-check failed")
    motion = {"type": "hinge", "axisZ": True, "openSign": int(sign), "maxAngle": j["maxAngle"], "swingInto": j["swingInto"], "hinge": j["hinge"],
              "liftOff": o["id"] in ("wc-door", "pdr1-door", "pdr2-door"), "lockable": o["cls"] == "door-ext"}
    rooms = [o["roomA"], o["roomB"]]
    add_joinery(f"leaf__{o['id']}", mb, piv, coll, kind="leaf", opening=o["id"], part="leaf", level=o["level"], rooms=rooms, motion=motion, hulls=hulls)
    if glazed:
        gm = MB()
        st, tr, br = 0.11, 0.11, 0.20
        yc = (y0 + y1) / 2
        lbox(gm, st - 0.01, W - st + 0.01, yc - 0.003, yc + 0.003, zb + br - 0.01, zb + Hh - tr + 0.01, mats["glass"])
        add_joinery(f"glass__{o['id']}", gm, piv, coll, kind="glass", opening=o["id"], part="glass", level=o["level"], rooms=rooms,
                    motion={**motion, "followsParent": f"leaf__{o['id']}"}, hulls=[box_pts(st - 0.01, W - st + 0.01, yc - 0.003, yc + 0.003, zb + br - 0.01, zb + Hh - tr + 0.01)],
                    extra={"parent": f"leaf__{o['id']}"})


def frame_ring(mb, x0, x1, z0, z1, y0, y1, sw, tr, br, mat, hulls):
    for (a, b_, c, d_) in ((x0, x0 + sw, z0, z1), (x1 - sw, x1, z0, z1), (x0 + sw, x1 - sw, z0, z0 + br), (x0 + sw, x1 - sw, z1 - tr, z1)):
        lbox(mb, a, b_, y0, y1, c, d_, mat)
        hulls.append(box_pts(a, b_, y0, y1, c, d_))


def voronoi_cells(rect, seeds):
    x0, x1, z0, z1 = rect
    cells = []
    for i, p in enumerate(seeds):
        poly = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
        for k, q in enumerate(seeds):
            if k == i:
                continue
            m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
            nrm = (q[0] - p[0], q[1] - p[1])
            poly = S2.clip_poly(poly, lambda pt, m=m, nrm=nrm: -((pt[0] - m[0]) * nrm[0] + (pt[1] - m[1]) * nrm[1]))
            if len(poly) < 3:
                break
        if len(poly) >= 3 and abs(P.signed_area(poly)) > 1e-6:
            cells.append(poly)
    return cells


def build_shards(o, k, piv, rect, gy, coll, glass_m, panel_name):
    """Pre-fractured copy of one slider pane: 10-14 seeded Voronoi cells clipped to the pane, extruded to the glass."""
    rng = random.Random(zlib.crc32(f"{o['id']}:p{k}".encode()))
    x0, x1, z0, z1 = rect
    n = rng.randint(10, 14)
    ix, iz = rng.uniform(x0 + 0.25 * (x1 - x0), x1 - 0.25 * (x1 - x0)), rng.uniform(z0 + 0.3 * (z1 - z0), z1 - 0.35 * (z1 - z0))
    seeds = []
    for i in range(n):
        if i < n // 2:  # clustered round the impact point: smaller shards there
            seeds.append((min(x1 - 1e-3, max(x0 + 1e-3, rng.gauss(ix, 0.12 * (x1 - x0)))), min(z1 - 1e-3, max(z0 + 1e-3, rng.gauss(iz, 0.12 * (z1 - z0))))))
        else:
            seeds.append((rng.uniform(x0, x1), rng.uniform(z0, z1)))
    cells = voronoi_cells(rect, seeds)
    made = 0
    area = 0.0
    for ci, cell in enumerate(cells):
        if P.signed_area(cell) < 0:
            cell = list(reversed(cell))
        cx, cz = P.centroid(cell)
        area += P.area(cell)
        mb = MB()
        loc = [(x - cx, z - cz) for x, z in cell]
        # prism along local Y (glass thickness), cell in local (x, z)
        bot = [(x, gy[0], z) for x, z in loc]
        top = [(x, gy[1], z) for x, z in loc]
        nn = len(loc)
        mb.poly(bot, glass_m, (0, -1, 0))
        mb.poly(top, glass_m, (0, 1, 0))
        for i in range(nn):
            j = (i + 1) % nn
            ex, ez = loc[j][0] - loc[i][0], loc[j][1] - loc[i][1]
            mb.poly([bot[i], bot[j], top[j], top[i]], glass_m, (ez, 0, -ex))
        wp = piv.world(cx, 0.0, cz)
        spiv = Piv((wp[0], wp[1]), wp[2], piv.X)
        name = f"shard__{o['id']}__p{k}__{ci:02d}"
        ob = mb_obj(name, mb, coll)
        HULLS[name] = [bot + top]
        OBJECTS.append({"name": name, "fbx": "house_shards.fbx", "kind": "shard", "level": o["level"], "room": o["roomA"], "rooms": [o["roomA"], o["roomB"]],
                        "opening": o["id"], "part": f"p{k}", "ue": spiv.ue(), "motion": {"type": "debris"},
                        "parentPanel": panel_name, "localOffsetCm": [r1(100 * cx), 0.0, r1(100 * cz)]})
        made += 1
        del ob
    if abs(area - (x1 - x0) * (z1 - z0)) > 1e-4:
        warn(f"shards of {o['id']} p{k}: cell area {area:.4f} vs pane {(x1 - x0) * (z1 - z0):.4f}")
    return made


def build_slider(o, elev, coll_j, coll_s, mats):
    j = o["joinery"]
    col = o.get("color") or "#2a2b2d"
    alu = materials.get("metal", col, painted=True)
    dp, gt = j["panelDepth"], j["glassT"]
    zb, zt = j["gaps"]["bottom"], o["height"] - j["gaps"]["head"]
    sw, tr, br = 0.05, 0.05, 0.08
    inside = (-j["outsideNormal"][0], -j["outsideNormal"][1])
    shards = 0
    for p in j["panelList"]:
        piv = Piv(p["pivot"], elev, o["wallDir"])
        pw = p["width"]
        mb = MB()
        hulls = []
        frame_ring(mb, 0.0, pw, zb, zt, -dp / 2, dp / 2, sw, tr, br, alu, hulls)
        if not p["fixed"]:
            ys = piv.ysign_toward(inside)
            hx = pw - 0.09 if j["stackEnd"] == "a" else 0.09
            lbox(mb, hx - 0.012, hx + 0.012, ys * dp / 2, ys * (dp / 2 + 0.03), 0.85, 1.25, alu)
        motion = {"type": "fixed"} if p["fixed"] else {"type": "track", "dir": j["openDirUE"], "travelCm": r1(100 * p["travel"]), "track": p["track"]}
        motion.update({"lockable": True, "breakable": True, "panel": p["index"], "fromStackEnd": p["fromStack"]})
        rooms = [o["roomA"], o["roomB"] if o["roomB"] != "outside" else o["zone"]]
        pname = f"panel__{o['id']}__p{p['index']}"
        add_joinery(pname, mb, piv, coll_j, kind="panel", opening=o["id"], part=f"p{p['index']}", level=o["level"], rooms=rooms, motion=motion, hulls=hulls)
        gm = MB()
        rect = (sw - 0.01, pw - sw + 0.01, zb + br - 0.01, zt - tr + 0.01)
        lbox(gm, rect[0], rect[1], -gt / 2, gt / 2, rect[2], rect[3], mats["glass"])
        add_joinery(f"glass__{o['id']}__p{p['index']}", gm, piv, coll_j, kind="glass", opening=o["id"], part=f"p{p['index']}", level=o["level"], rooms=rooms,
                    motion={**motion, "followsParent": pname}, hulls=[box_pts(rect[0], rect[1], -gt / 2, gt / 2, rect[2], rect[3])], extra={"parent": pname})
        shards += build_shards(o, p["index"], piv, rect, (-gt / 2, gt / 2), coll_s, mats["glass"], f"glass__{o['id']}__p{p['index']}")
    return shards


def build_cavity(o, elev, coll, mats):
    j = o["joinery"]
    col = o.get("color") or "#f4f2ee"
    leaf_m = materials.get("plaster", col)
    pull_m = materials.get("metal", "#9a9ca0")
    T, zb, Hh = j["leafT"], 0.008, j["leafH"]
    for lf in j["leafList"]:
        piv = Piv(lf["pivot"], elev, o["wallDir"])
        W = lf["width"]
        mb = MB()
        lbox(mb, 0, W, -T / 2, T / 2, zb, zb + Hh, leaf_m)
        toward_pocket_is_minus_x = lf["pocket"] == "a"
        px = W - 0.06 if toward_pocket_is_minus_x else 0.06
        for sgn in (-1, 1):
            lbox(mb, px - 0.012, px + 0.012, sgn * T / 2, sgn * (T / 2 + 0.002), 0.9, 1.1, pull_m)
        motion = {"type": "track", "dir": lf["dirUE"], "travelCm": r1(100 * lf["travel"]), "pocket": lf["pocket"]}
        add_joinery(f"leaf__{o['id']}__l{lf['index']}", mb, piv, coll, kind="leaf", opening=o["id"], part=f"l{lf['index']}", level=o["level"],
                    rooms=[o["roomA"], o["roomB"]], motion=motion, hulls=[box_pts(0, W, -T / 2, T / 2, zb, zb + Hh)])


def build_bifold(o, elev, coll, mats):
    j = o["joinery"]
    col = o.get("color") or "#f4f2ee"
    leaf_m = materials.get("plaster", col)
    knob_m = materials.get("metal", "#9a9ca0")
    N = j["intoNormal"]
    T, zb, Hh, W = j["leafT"], 0.008, j["leafH"], j["leafW"]
    names = [f"leaf__{o['id']}__l{k}" for k in range(4)]
    for lf in j["leafList"]:
        k = lf["index"]
        piv = Piv(lf["pivot"], elev, lf["X"])
        s = piv.ysign_toward((-N[0], -N[1]))
        y0, y1 = sorted((0.0, s * T))
        mb = MB()
        lbox(mb, 0, W, y0, y1, zb, zb + Hh, leaf_m)
        if lf["role"] == "follower":   # a knob near the meeting edge, on the room face
            yf = y0 if s > 0 else y1
            out = -1.0 if s > 0 else 1.0
            lbox(mb, W - 0.05, W - 0.03, yf, yf + out * 0.03, 0.99, 1.01, knob_m)
        open_bl = 1.0 if dot2(piv.Y, N) > 0 else -1.0
        sign = int(-open_bl)
        if lf["role"] == "jamb":
            motion = {"type": "hinge", "axisZ": True, "openSign": sign, "maxAngle": j["maxAngle"], "bifold": "jamb leaf", "follower": names[1] if k == 0 else names[2]}
        else:
            leader = names[0] if k == 1 else names[3]
            motion = {"type": "bifold-follower", "leader": leader, "leaderLengthCm": r1(100 * (W + 0.003)), "yawFactor": -1,
                      "note": "when the leader's yaw is its closed yaw + s*theta (s = its openSign), put this leaf's pivot at the leader's pivot + leaderLengthCm along the leader's current local X, and its yaw at its own closed yaw - s*theta (it folds back flat against the leader)"}
        add_joinery(names[k], mb, piv, coll, kind="leaf", opening=o["id"], part=f"l{k}", level=o["level"], rooms=[o["roomA"], o["roomB"]], motion=motion,
                    hulls=[box_pts(0, W, y0, y1, zb, zb + Hh)])


def build_garage(o, elev, coll, mats, fr):
    j = o["joinery"]
    col = o.get("color") or "#222b38"
    sec_m = materials.get("plaster", col)
    rib_m = materials.get("plaster", mrgeo.mix(col, "#ffffff", 0.14))
    nIn = j["intoGarage"]
    f = (-nIn[0], -nIn[1])                          # facing the door from inside
    X = (-f[1], f[0])                               # the viewer's right
    d = o["wallDir"]
    u0, u1 = o["offset"], o["offset"] + o["width"]
    gs = j["gaps"]["side"]
    u_left = u0 + gs if dot2(X, d) > 0 else u1 - gs
    face = j["insideFaceOffset"] + 0.005 + j["sectionT"]   # the sections' garage-side face, from the data centreline
    wall_a = (o["mid"][0] - d[0] * (o["offset"] + o["width"] / 2), o["mid"][1] - d[1] * (o["offset"] + o["width"] / 2))
    T = j["sectionT"]
    for k in range(j["sections"]):
        zb = j["gaps"]["bottom"] + k * j["sectionH"]
        p = (wall_a[0] + d[0] * u_left + nIn[0] * face, wall_a[1] + d[1] * u_left + nIn[1] * face)
        piv = Piv(p, elev + zb, X)
        s = piv.ysign_toward(f)                    # toward outside
        y0, y1 = sorted((0.0, s * T))
        Wd, Hs = j["sectionW"], j["sectionH"]
        mb = MB()
        lbox(mb, 0, Wd, y0, y1, 0.0, Hs - 0.002, sec_m)
        yo = y1 if s > 0 else y0
        for rv in (Hs / 3, 2 * Hs / 3):
            lbox(mb, 0.01, Wd - 0.01, yo, yo + s * 0.004, rv - 0.006, rv + 0.006, rib_m)
        if k == 0:  # a lift handle on the inside face of the bottom section
            yi = y0 if s > 0 else y1
            lbox(mb, Wd / 2 - 0.08, Wd / 2 + 0.08, yi, yi - s * 0.035, 0.18, 0.21, materials.get("metal", "#9a9ca0"))
        motion = {"type": "garage", "riseCm": r1(100 * j["track"]["riseM"]), "backDir": j["track"]["backDirUE"], "section": k,
                  "sectionHeightCm": r1(100 * Hs), "closedBottomCm": r1(100 * zb), "travelOpenCm": r1(100 * j["track"]["travelOpenM"]),
                  "note": "each section runs on the track: straight up to riseCm above the garage floor, then horizontally along backDir; it keeps its distance along the track from the section below"}
        add_joinery(f"section__{o['id']}__s{k}", mb, piv, coll, kind="section", opening=o["id"], part=f"s{k}", level=o["level"],
                    rooms=[o["roomA"], o["zone"]], motion=motion, hulls=[box_pts(0, Wd, y0, y1, 0.0, Hs - 0.002)])


def build_window(o, elev, coll, mats):
    j = o["joinery"]
    col = o.get("color") or "#2a2b2d"
    alu = materials.get("metal", col, painted=True)
    gm = mats["obscure"] if j.get("obscure") else mats["glass"]
    nout = j["outsideNormal"]
    t = o["wallGameThickness"]
    d = o["wallDir"]
    wall_a = (o["mid"][0] - d[0] * (o["offset"] + o["width"] / 2), o["mid"][1] - d[1] * (o["offset"] + o["width"] / 2))
    fw = j["frame"]["width"]
    cu0, cu1 = o["offset"] + fw, o["offset"] + o["width"] - fw
    cv0, cv1 = o["sill"] + fw, o["sill"] + o["height"] - fw
    cs = o["wallCentreShift"]
    lf = o["wallLeft"]
    # glass line: 0.05 t outward of the game centreline
    def at(u, wout):
        c = (wall_a[0] + lf[0] * cs, wall_a[1] + lf[1] * cs)
        return (c[0] + d[0] * u + nout[0] * wout, c[1] + d[1] * u + nout[1] * wout)
    wg = 0.05 * t
    gt = j["glassT"]
    rooms = [o["roomA"], o["roomB"] if o["roomB"] != "outside" else o["zone"]]
    base_motion = {"latches": j.get("latches", False), "breakable": True, "reachable": o["cls"] == "window"}
    if j["operable"] == "fixed":
        piv = Piv(at(cu0 + 0.001, wg), elev + cv0 + 0.001, d)
        W, Hh = (cu1 - cu0) - 0.002, (cv1 - cv0) - 0.002
        mb = MB()
        cl = HILITES.get(o["id"])
        if cl is None:
            lbox(mb, 0, W, -gt / 2, gt / 2, 0, Hh, gm)
            hull = box_pts(0, W, -gt / 2, gt / 2, 0, Hh)
        else:
            # under the roof: each top corner 1 mm under the clamped frame's clear opening there (the pivot stays put)
            head = o["sill"] + o["height"]

            def gtop(lx, ly):
                x, q, _ = piv.world(lx, ly, 0.0)
                return min(Hh, min(head, cl["lim"](x, q)) - fw - 0.001 - (cv0 + 0.001))
            foot = ((0.0, -gt / 2), (W, -gt / 2), (W, gt / 2), (0.0, gt / 2))
            hull = [(lx, ly, 0.0) for lx, ly in foot] + [(lx, ly, gtop(lx, ly)) for lx, ly in foot]
            mb.box8(hull, gm)
        add_joinery(f"glass__{o['id']}", mb, piv, coll, kind="glass", opening=o["id"], part="pane", level=o["level"], rooms=rooms,
                    motion={"type": "fixed", **base_motion}, hulls=[hull])
        return
    if j["operable"] == "awning":
        sd = 0.03
        W, Hh = (cu1 - cu0) - 0.004, (cv1 - cv0) - 0.004
        top_out = wg + sd / 2
        piv = Piv(at(cu0 + 0.002, top_out), elev + cv1 - 0.002, d)
        s = piv.ysign_toward(nout)
        y0, y1 = sorted((0.0, -s * sd))           # the sash's depth behind its outside face
        mb = MB()
        hulls = []
        frame_ring(mb, 0.0, W, -Hh, 0.0, y0, y1, 0.035, 0.035, 0.035, alu, hulls)
        # UE roll sign that swings the bottom outward (FRotator.Roll about the local X axis)
        yc = (y0 + y1) / 2
        b0 = ue_local_of_bl_local((W / 2, yc, -Hh))
        b1 = ue_apply(ue_rot(roll=10.0), b0)
        moved_local_bl_y = -(b1[1] - b0[1])            # back to Blender local Y
        out_sign = 1 if moved_local_bl_y * s > 0 else -1
        out_dir = [round(nout[0], 4), round(nout[1], 4), 0]
        motion = {"type": "hinge", "axisZ": False, "axis": "localX", "openSign": out_sign, "maxAngle": j["awning"]["maxAngle"],
                  "rotator": "FRotator.Roll about the sash's local X (its top edge)", "bottomMovesToward": out_dir, **base_motion}
        add_joinery(f"sash__{o['id']}", mb, piv, coll, kind="sash", opening=o["id"], part="sash", level=o["level"], rooms=rooms, motion=motion, hulls=hulls)
        g = MB()
        gx0, gx1, gz0, gz1 = 0.035 - 0.008, W - 0.035 + 0.008, -Hh + 0.035 - 0.008, -0.035 + 0.008
        lbox(g, gx0, gx1, yc - gt / 2, yc + gt / 2, gz0, gz1, gm)
        add_joinery(f"glass__{o['id']}", g, piv, coll, kind="glass", opening=o["id"], part="glass", level=o["level"], rooms=rooms,
                    motion={**motion, "followsParent": f"sash__{o['id']}"}, hulls=[box_pts(gx0, gx1, yc - gt / 2, yc + gt / 2, gz0, gz1)],
                    extra={"parent": f"sash__{o['id']}"})
        return
    # sliding: a fixed pane (outer track) at the end nearer a wall corner, the sash (inner track) slides to it
    sl = j["sliding"]
    ov = sl["overlap"]
    cw = (cu1 - cu0) - 0.002
    pw = (cw + ov) / 2
    Hh = (cv1 - cv0) - 0.002
    sd = 0.02
    fixed_end = sl["fixedEnd"]
    panes = []
    for role in ("fixed", "sash"):
        at_a = (role == "fixed") == (fixed_end == "a")
        u_start = cu0 + 0.001 if at_a else cu0 + 0.001 + cw - pw
        track = wg + (0.0125 if role == "fixed" else -0.0125)
        panes.append((role, u_start, track))
    for role, u_start, track in panes:
        piv = Piv(at(u_start, track), elev + cv0 + 0.001, d)
        mb = MB()
        hulls = []
        frame_ring(mb, 0.0, pw, 0.0, Hh, -sd / 2, sd / 2, 0.035, 0.035, 0.035, alu, hulls)
        suffix = "__fixed" if role == "fixed" else ""
        toward_fixed = (-d[0], -d[1]) if fixed_end == "a" else d
        motion = {"type": "fixed", **base_motion} if role == "fixed" else {"type": "track", "dir": [round(toward_fixed[0], 4), round(toward_fixed[1], 4), 0], "travelCm": r1(100 * (pw - ov)), **base_motion}
        add_joinery(f"sash__{o['id']}{suffix}", mb, piv, coll, kind="sash", opening=o["id"], part=f"sash{suffix}", level=o["level"], rooms=rooms, motion=motion, hulls=hulls)
        g = MB()
        lbox(g, 0.035 - 0.008, pw - 0.035 + 0.008, -gt / 2, gt / 2, 0.035 - 0.008, Hh - 0.035 + 0.008, gm)
        add_joinery(f"glass__{o['id']}{suffix}", g, piv, coll, kind="glass", opening=o["id"], part=f"glass{suffix}", level=o["level"], rooms=rooms,
                    motion={**motion, "followsParent": f"sash__{o['id']}{suffix}"}, hulls=[box_pts(0.035 - 0.008, pw - 0.035 + 0.008, -gt / 2, gt / 2, 0.035 - 0.008, Hh - 0.035 + 0.008)],
                    extra={"parent": f"sash__{o['id']}{suffix}"})


# ── materials ────────────────────────────────────────────────────────────────────────────────────────────────
def est_socket(sock, depth=0):
    if not sock.is_linked:
        v = sock.default_value
        try:
            return float(v)
        except TypeError:
            return None
    if depth > 8:
        return None
    node = sock.links[0].from_node
    if node.type == "MAP_RANGE":
        lo, hi = est_socket(node.inputs["To Min"], depth + 1), est_socket(node.inputs["To Max"], depth + 1)
        return None if lo is None or hi is None else (lo + hi) / 2
    if node.type == "MATH":
        a, b_ = est_socket(node.inputs[0], depth + 1), est_socket(node.inputs[1], depth + 1)
        if a is None or b_ is None:
            return a if b_ is None else b_
        return {"ADD": a + b_, "SUBTRACT": a - b_, "MULTIPLY": a * b_}.get(node.operation, a)
    return None


def material_table(mats):
    out = {}
    for m in sorted(mats, key=lambda x: x.name):
        bsdf = next((n for n in (m.node_tree.nodes if m.node_tree else []) if n.type == "BSDF_PRINCIPLED"), None)
        rough = est_socket(bsdf.inputs["Roughness"]) if bsdf else None
        metal = est_socket(bsdf.inputs["Metallic"]) if bsdf else None
        recipe = m.get("mr_material") or m.name.split("_")[0]
        out[m.name] = {"recipe": recipe, "color": m.get("mr_color") or None, "roughness": None if rough is None else round(rough, 3),
                       "metallic": None if metal is None else round(metal, 3), "glass": recipe == "glass" or m.name.startswith("glass")}
    return out


def strip_image_textures():
    n = 0
    for m in bpy.data.materials:
        if not m.node_tree:
            continue
        for node in list(m.node_tree.nodes):
            if node.type == "TEX_IMAGE":
                m.node_tree.nodes.remove(node)
                n += 1
    imgs = len(bpy.data.images)
    for im in list(bpy.data.images):
        bpy.data.images.remove(im)
    return n, imgs


# ── export ───────────────────────────────────────────────────────────────────────────────────────────────────
def export_fbx(path, obs):
    for o in bpy.context.scene.objects:
        o.select_set(False)
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0] if obs else None
    bpy.ops.export_scene.fbx(filepath=str(path), use_selection=True, object_types={"MESH"}, apply_unit_scale=True, global_scale=1.0,
                             axis_forward="-Z", axis_up="Y", use_mesh_modifiers=True, mesh_smooth_type="FACE", add_leaf_bones=False,
                             bake_space_transform=False, use_custom_props=False, path_mode="AUTO", embed_textures=False)


def bounds_entry(ob):
    vs = [v.co for v in ob.data.vertices]
    if not vs:
        return None
    ue = [ue_local_of_bl_local(v) for v in vs]
    return {"min": [r1(min(p[i] for p in ue)) for i in range(3)], "max": [r1(max(p[i] for p in ue)) for i in range(3)]}


# ── leaf fit ─────────────────────────────────────────────────────────────────────────────────────────────────
def leaf_fit(M, wall_by_id, level_elev):
    by_op = {}
    for ob, piv, oid in JOINERY:
        by_op.setdefault(oid, []).append((ob, piv))
    rows, wrows = [], []
    for o in M["openings"]:
        parts = by_op.get(o["id"])
        if not parts:
            continue
        w = wall_by_id[o["wall"]]
        elev = level_elev[o["level"]]
        d, lf, pa, cs = w["dir"], w["left"], w["a"], w["centreShift"]
        us, vs, ws, xy = [], [], [], []
        names = []
        for ob, piv in parts:
            names.append(ob.name)
            for v in ob.data.vertices:
                x, q, h = piv.world(v.co.x, v.co.y, v.co.z)
                xy.append((x, q))
                us.append((x - pa[0]) * d[0] + (q - pa[1]) * d[1])
                ws.append((x - pa[0]) * lf[0] + (q - pa[1]) * lf[1] - cs)
                vs.append(h - elev)
        is_win = o["cls"] in ("window", "window-high")
        fw = o["joinery"]["frame"]["width"] if is_win else 0.0
        hu0, hu1 = o["offset"] + fw, o["offset"] + o["width"] - fw
        hv0, hv1 = o["sill"] + fw, o["sill"] + o["height"] - fw
        cl = HILITES.get(o["id"])
        if cl is None:
            head_gap = hv1 - max(vs)
        else:   # against the clamped frame's clear opening over each vertex (it follows the roof's underside)
            ct = [min(o["sill"] + o["height"], cl["lim"](x, q)) - fw for x, q in xy]
            head_gap = min(c_ - v_ for c_, v_ in zip(ct, vs))
        gaps = {"a": round(1000 * (min(us) - hu0), 1), "b": round(1000 * (hu1 - max(us)), 1),
                "bottom": round(1000 * (min(vs) - hv0), 1), "head": round(1000 * head_gap, 1)}
        ok = all(-0.05 <= g_ <= 10.05 for g_ in gaps.values())
        row = {"id": o["id"], "cls": o["cls"], "wall": o["wall"], "against": "the frame's clear opening" if is_win else "the wall hole",
               "parts": sorted(names), "opening": {"u0": r3(hu0), "u1": r3(hu1), "v0": r3(hv0), "v1": r3(hv1 if cl is None else max(ct))},
               "measured": {"u": [round(min(us), 4), round(max(us), 4)], "v": [round(min(vs), 4), round(max(vs), 4)], "w": [round(min(ws), 4), round(max(ws), 4)]},
               "wallFaces": [r3(-w["gameThickness"] / 2), r3(w["gameThickness"] / 2)], "gapsMm": gaps, "pass": ok}
        if cl is not None:
            row["headClamp"] = {"dataClearHead": r3(hv1), "clampedClearHead": [r3(min(ct)), r3(max(ct))],
                                "note": f"frame and glass clamped {ROOF_CLEAR} m under the roof's underside (it rakes along the wall where the roof slopes along it); head gap = the least, over the glass's vertices, of the clamped clear opening above it"}
        (wrows if is_win else rows).append(row)
    return rows, wrows


# ── roof clearance, measured from the built meshes ──────────────────────────────────────────────────────────
def roof_clearance(rooms, ucx_static):
    """Clearance (m) under the roof's underside of every ceiling (render mesh and its UCX) and of every clamped
    window's frame and glass, measured from the built vertices (world space; glass placed by its pivot)."""
    def clear_of(points, fn):
        cs = [u[0] - z for (x, y, z) in points for u in (fn(x, -y),) if u is not None]
        return round(min(cs), 4) if cs else None
    out = {"rule": f"each ceiling and each clamped window frame / pane stays >= {ROOF_CLEAR} m under the roof's underside (roof plane - {ROOF_UNDER_DEPTH} m)",
           "ceilings": {}, "windows": {}, "exempt": dict(ROOF_CLIP_EXEMPT)}
    for nm, rec in sorted(CEIL_CLIP.items()):
        room = nm.split("__", 1)[1]
        fn = ROOF_UNDER[rooms[room]["level"]][0]
        ob = bpy.data.objects[nm]
        ux = [tuple(v.co) for u in ucx_static if u.name.startswith(f"UCX_{nm}_") for v in u.data.vertices]
        out["ceilings"][nm] = {**rec, "minClearM": clear_of([tuple(v.co) for v in ob.data.vertices], fn), "ucxMinClearM": clear_of(ux, fn),
                               "lowestUnderside": round(min(v.co.z for v in ob.data.vertices), 4)}
    joinery = {ob.name: (ob, piv) for ob, piv, _ in JOINERY}
    for oid, cl in sorted(HILITES.items()):
        fn = ROOF_UNDER[cl["level"]][0]
        fr, elev = cl["fr"], cl["elev"]
        fo = bpy.data.objects.get(f"frames__{cl['level']}")
        pts = []
        for v in fo.data.vertices:
            x, q = v.co.x, -v.co.y
            u = (x - fr["pa"][0]) * fr["d"][0] + (q - fr["pa"][1]) * fr["d"][1]
            w = (x - fr["pa"][0]) * fr["lf"][0] + (q - fr["pa"][1]) * fr["lf"][1]
            if cl["u0"] - 1e-4 <= u <= cl["u1"] + 1e-4 and abs(w - cl["wg"]) <= 0.0251 and cl["s"] - 1e-4 <= v.co.z - elev:
                pts.append(tuple(v.co))
        go, gp = joinery[f"glass__{oid}"]
        gpts = [tuple(gp.world_bl(v.co)) for v in go.data.vertices]
        out["windows"][oid] = {"dataHeadAboveUndersideM": cl["dataHeadAboveUnderM"], "frameMinClearM": clear_of(pts, fn), "frameVerts": len(pts),
                               "frameTop": round(max(p[2] for p in pts), 4), "glassMinClearM": clear_of(gpts, fn), "glassTop": round(max(p[2] for p in gpts), 4)}
    return out


# ── main ────────────────────────────────────────────────────────────────────────────────────────────────────
def main():
    out = Path(ARGS.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    b = B.load_building(ARGS.building)
    M = json.loads(Path(ARGS.manifest).read_text(encoding="utf-8"))
    MW = {w["id"]: w for w in M["walls"]}
    g = game_building(b, M)
    global G_BUILD
    G_BUILD = g
    ELEV.update({lv["id"]: float(lv["elevation"]) for lv in g["levels"]})
    log("building ok; game copy made")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    scene.unit_settings.length_unit = "METERS"
    problems = []
    mrgeo.install_material_guard(materials, problems)
    static = bpy.data.collections.new("static")
    joinery = bpy.data.collections.new("joinery")
    shardc = bpy.data.collections.new("shards")
    work = bpy.data.collections.new("work")
    for c in (static, joinery, shardc, work):
        scene.collection.children.link(c)

    wmat = SH.wall_mat("paint", BB.WALL_COLOUR)
    glass_m = materials.get("glass", "#e2eef0", thin=True)
    obscure_m = materials.get("glass", "#dfe5e4", thin=True, obscure=True)
    bsdf = next(n for n in obscure_m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Roughness"].default_value = 0.45
    bal_glass = materials.get("glass", "#d9e6e8", thin=True, balustrade=True)
    rail_m = materials.get("metal", "#2a2b2d", painted=True)
    jm = {"glass": glass_m, "obscure": obscure_m}

    rooms = {r["id"]: r for r in g["rooms"]}
    outdoor = {r["id"] for r in g["rooms"] if r.get("kind") == "outdoor"}
    level_by = {lv["id"]: lv for lv in g["levels"]}
    level_elev = {lv["id"]: float(lv["elevation"]) for lv in g["levels"]}
    rparts = BB.roof_parts(g)
    for lv in g["levels"]:
        ROOF_UNDER[lv["id"]] = roof_under_fn(rparts, lv["id"])
    for rp in rparts:   # self-check: the plane form agrees with the kit's own skillion height
        pl = roof_plane(rp)
        if rp["typ"] == "skillion" and pl is not None:
            for x, q in ((rp["x0"], rp["q0"]), (rp["x1"], rp["q1"]), ((rp["x0"] + rp["x1"]) / 2, rp["q0"])):
                if abs(pl[0] + pl[1] * x - pl[2] * q - BB.skillion_height(rp, x, q)) > 1e-9:
                    warn(f"roof plane self-check failed for a part of level {rp['level']}")
    wall_thickness = {}
    rep_level = {}
    seams = {"rakeEndsRecessed": {}, "slabLidFaces": {}}

    for lv in g["levels"]:
        lid, elev = lv["id"], float(lv["elevation"])
        coll = bpy.data.collections.new(f"lvl_{lid}")
        work.children.link(coll)
        krep = {"warnings": []}
        built = BB.build_level(g, lv, coll, {}, krep)
        for w_ in krep["warnings"]:
            warn(f"kit {lid}: {w_}")
        for ob in list(coll.objects):
            base = ob.name.split(".")[0]
            if base in ("floor__band", "floor__slab", "floor__slab_outdoor"):
                ob.name = f"{base}@{lid}"
        # lights and the kit's joinery go
        n_l = n_j = 0
        for ob in list(coll.objects):
            if ob.type == "LIGHT":
                bpy.data.objects.remove(ob, do_unlink=True)
                n_l += 1
            elif re.match(r"^wall__.+__(window\d+(_glass)?|door\d+_(frame|leaf|handle))$", ob.name):
                bpy.data.objects.remove(ob, do_unlink=True)
                n_j += 1
        for ob in list(coll.objects):
            if ob.type not in ("MESH",):
                warn(f"unexpected {ob.type} object {ob.name}: removed")
                bpy.data.objects.remove(ob, do_unlink=True)
        # the thin exterior wall grown inward: move it (and its children) by its centre shift
        for wid, mw in MW.items():
            if mw["level"] == lid and abs(mw["centreShift"]) > 1e-9:
                ob = bpy.data.objects.get(f"wall__{wid}")
                lf = mw["left"]
                ob.location += Vector((lf[0] * mw["centreShift"], -lf[1] * mw["centreShift"], 0.0))
                rule(f"wall {wid}: built at {mw['gameThickness']} m and moved {mw['centreShift']} m along its left normal (inward)")
        # hubs taller than the level follow the roof plane, like the walls they join
        n_hub_clip = 0
        for ob in list(coll.objects):
            m_ = re.match(r"^wall__.+__hub__(.+)$", ob.name)
            if not m_:
                continue
            if max(v.co.z for v in ob.data.vertices) > float(lv["height"]) + 1e-6:
                node = B.node_map(lv)[m_.group(1)]
                rp = BB.rake_part_for(rparts, lid, {"pa": node, "pb": node})
                if rp is not None and BB.clip_to_skillion(ob, rp, elev, wmat):
                    n_hub_clip += 1
        bpy.context.view_layer.update()
        bake(list(coll.objects))
        # section caps -> the plain wall paint (no emissive section colour in the game)
        for ob in coll.objects:
            for i, m in enumerate(ob.data.materials):
                if m is not None and m.name.startswith("emit_section"):
                    ob.data.materials[i] = wmat
        # raking bands' grown corner ends: pulled back behind the other wall's face (no coplanar flicker)
        seams["rakeEndsRecessed"][lid] = recess_rake_corner_ends(g, lid, coll)
        # measured wall thickness (before the split)
        frames, J = wall_frames(g, lid, MW)
        for wid, fr in frames.items():
            ob = bpy.data.objects.get(f"wall__{wid}")
            if ob is None:
                continue
            ws = [(v.co.x - fr["pa"][0]) * fr["lf"][0] + (-v.co.y - fr["pa"][1]) * fr["lf"][1] for v in ob.data.vertices]
            wall_thickness[wid] = {"data": MW[wid]["dataThickness"], "game": MW[wid]["gameThickness"], "measured": round(max(ws) - min(ws), 4),
                                   "faces": [round(min(ws), 4), round(max(ws), 4)], "centreShift": MW[wid]["centreShift"]}
        sides = BB.wall_sides(g, lid)
        made_walls = split_walls(lid, coll, frames, sides, outdoor, wmat, static)
        # UCX: walls (to one of its room meshes), hubs
        hulls = wall_hulls(g, lid, elev, frames, lv, rparts)
        for wid, hs in hulls.items():
            cand = [r for r in (sides[wid]["right"], sides[wid]["left"]) if r and r not in outdoor]
            target = f"walls__{cand[0]}" if cand else f"walls__outside_{lid}"
            if target not in made_walls:
                target = next(iter(k for k in made_walls if k.startswith("walls__outside")), None)
            HULLS.setdefault(target, []).extend(hs)
        for hub in J["hubs"]:
            Hh = max(float(J["lines"][w]["height"]) for w in J["lines"] if hub["node"] in (J["lines"][w]["a"], J["lines"][w]["b"]))
            topf = lambda p, Hh=Hh: elev + Hh  # noqa: E731
            if Hh > float(lv["height"]) + 1e-6:
                rp = BB.rake_part_for(rparts, lid, {"pa": B.node_map(lv)[hub["node"]], "pb": B.node_map(lv)[hub["node"]]})
                if rp is not None:
                    topf = lambda p, Hh=Hh, rp=rp: min(elev + Hh, BB.skillion_height(rp, p[0], p[1]))  # noqa: E731
            HULLS.setdefault(f"walls__hubs_{lid}", []).extend(prism_hulls(hub["points"], lambda p: elev, topf))
        # floors and ceilings
        for r in [r for r in g["rooms"] if r["level"] == lid]:
            poly = B.room_inner_polygon(g, r)
            if P.signed_area(poly) < 0:
                poly = list(reversed(poly))
            fo = bpy.data.objects.get(f"floor__{r['id']}")
            if fo is not None:
                fo.users_collection[0].objects.unlink(fo)
                static.objects.link(fo)
                HULLS[fo.name] = prism_hulls(poly, lambda p: elev - 0.05, lambda p: elev)
            co_ = bpy.data.objects.get(f"ceiling__{r['id']}")
            if co_ is not None:
                co_.users_collection[0].objects.unlink(co_)
                static.objects.link(co_)
                cz = ceiling_fn(r, lv, poly)
                HULLS[co_.name] = prism_hulls(poly, lambda p, cz=cz: elev + cz(p), lambda p, cz=cz: elev + cz(p) + 0.05)
        # a wall lower than its level between two rooms with ceilings leaves a slot of its thickness at ceiling
        # height (each ceiling stops at its wall face): close it with a strip on the left room's ceiling
        for wid, fr in frames.items():
            if fr["H"] >= float(lv["height"]) - 0.01:
                continue
            rl, rr_ = sides[wid]["left"], sides[wid]["right"]
            if not rl or not rr_ or rl in outdoor or rr_ in outdoor:
                continue
            cl, cr = bpy.data.objects.get(f"ceiling__{rl}"), bpy.data.objects.get(f"ceiling__{rr_}")
            if cl is None or cr is None:
                continue
            hl = ceiling_fn(rooms[rl], lv, B.room_inner_polygon(g, rooms[rl]))
            hr = ceiling_fn(rooms[rr_], lv, B.room_inner_polygon(g, rooms[rr_]))
            ends = J["walls"][wid]
            sh = (fr["lf"][0] * fr["cs"], fr["lf"][1] * fr["cs"])
            quad = [ends["a"]["right"], ends["b"]["right"], ends["b"]["left"], ends["a"]["left"]]
            quad = [(p[0] + sh[0], p[1] + sh[1]) for p in quad]
            zc = elev + max(hl(quad[0]), hr(quad[0]))
            if abs(hl(quad[0]) - hr(quad[0])) > 0.01:
                warn(f"low wall {wid}: ceilings either side differ, strip at the higher")
            cmat = cl.data.materials[0]
            sg_ = Geo()
            sg_.add([tuple(bl(p, zc)) for p in quad] + [tuple(bl(p, zc + SH.CEIL_T)) for p in quad], [(3, 2, 1, 0), (4, 5, 6, 7)], [cmat, cmat])
            gl_ = geo_of_mesh(cl.data)
            gl_.extend(sg_)
            nm_, old_me = cl.name, cl.data
            bpy.data.objects.remove(cl, do_unlink=True)
            if old_me.users == 0:
                bpy.data.meshes.remove(old_me)
            obj_from_geo(nm_, gl_, static)
            HULLS.setdefault(nm_, []).append([bl(p, zc) for p in quad] + [bl(p, zc + 0.05) for p in quad])
            rule(f"ceiling slot over the low wall {wid} ({fr['H']} m) closed: a strip on ceiling__{rl}")
        # the slab: band + slab + outdoor slab; UCX under each floor-level hole (the threshold strip under a door)
        sg = Geo()
        for nm in (f"floor__band@{lid}", f"floor__slab@{lid}", f"floor__slab_outdoor@{lid}"):
            ob = bpy.data.objects.get(nm)
            if ob is not None:
                sg.extend(geo_of_mesh(ob.data))
                bpy.data.objects.remove(ob, do_unlink=True)
        if any(float(l2["elevation"]) < elev - 1e-6 for l2 in g["levels"]):   # a floor slab between storeys
            seams["slabLidFaces"][lid] = close_slab_top(sg, elev)
        slab = obj_from_geo(f"slab__{lid}", sg, static)
        for wid, fr in frames.items():
            for hh in holes_of(g, wid):
                if hh["s"] < 0.05:
                    HULLS.setdefault(slab.name, []).append(fbox(fr, elev, hh["u0"], hh["u1"], -0.05, 0.0, -fr["t"] / 2, fr["t"] / 2))
        # stairs on this level
        for s in g.get("stairs", []):
            if s["from"] != lid:
                continue
            so = bpy.data.objects.get(f"stair__{s['id']}")
            sw = bpy.data.objects.get(f"stair__{s['id']}__walls")
            sgeo = geo_of_mesh(so.data)
            d = B.DIRS[s["dir"]]
            foot_ground = None
            if s["id"] == "external" or not any(P.point_in_polygon((s["start"][0] - d[0] * 0.3, s["start"][1] - d[1] * 0.3), B.room_polygon(g, rr))
                                                 for rr in g["rooms"] if rr["level"] == lid):
                # an outside foot: the paving / lot top in front of the first riser
                pt = (s["start"][0] - d[0] * 0.3, s["start"][1] - d[1] * 0.3)
                tops = BB.area_tops(g["site"].get("areas", []))
                foot_ground = BB.GROUND_Y
                for a, tp in zip(g["site"].get("areas", []), tops):
                    if P.point_in_polygon(pt, a["outline"]):
                        foot_ground = max(foot_ground, tp)
            if foot_ground is not None and foot_ground < elev - 0.02:
                # a step block in front of the first riser, from the paving up to the level (the kit's flight starts at
                # the level's height and would float over the paving)
                r_ = (-d[1], d[0])
                h_ = float(s["width"]) / 2
                x0, z0 = s["start"]
                tm = SH.floor_mat("tile" if s.get("finish") == "tile" else "concrete", s.get("color"))
                mbs = MB()
                cs8 = []
                for zz in (foot_ground - 0.03, elev):
                    for (u, v) in ((-0.30, -h_), (0.0, -h_), (0.0, h_), (-0.30, h_)):
                        cs8.append(bl((x0 + d[0] * u + r_[0] * v, z0 + d[1] * u + r_[1] * v), zz))
                mbs.box8(cs8, tm)
                tmpo = mb_obj("tmp_step", mbs, work)
                sgeo.extend(geo_of_mesh(tmpo.data))
                bpy.data.objects.remove(tmpo, do_unlink=True)
                rule(f"stair {s['id']}: its foot stands on paving {round(elev - foot_ground, 3)} m below the level: a 0.30 m step block added in front of the first riser, and the ramp collision leads in from 0.6 m in front at paving height")
            wall_hull_list = []
            if sw is not None:
                bmw = bmesh.new()
                bmw.from_mesh(sw.data)
                parts = []
                seen = set()
                for f in bmw.faces:
                    if f.index in seen:
                        continue
                    stack, comp = [f], set()
                    while stack:
                        ff = stack.pop()
                        if ff.index in comp:
                            continue
                        comp.add(ff.index)
                        for e in ff.edges:
                            for f2 in e.link_faces:
                                if f2.index not in comp:
                                    stack.append(f2)
                    seen |= comp
                    parts.append(comp)
                bmw.faces.ensure_lookup_table()
                for comp in parts:
                    pts = {tuple(round(c, 6) for c in v.co) for fi in comp for v in bmw.faces[fi].verts}
                    wall_hull_list.append(list(pts))
                bmw.free()
                sgeo.extend(geo_of_mesh(sw.data))
                bpy.data.objects.remove(sw, do_unlink=True)
            bpy.data.objects.remove(so, do_unlink=True)
            stair_ob = obj_from_geo(f"stair__{s['id']}", sgeo, static)
            wedge, prof = stair_wedge(g, s, elev, foot_ground if foot_ground is not None else elev)
            n_, rise_, L_, rr_, gng_, slope_ = stair_geometry(g, s)
            # the ramp's top line: (lead-in, paving) -> (L, rise) for a lead-in profile, else (0, rr) -> (L, rise)
            (ta, za) = (0.0, rr_) if len(prof) == 5 else prof[0]
            tb, zb_ = L_, rise_
            dd = B.DIRS[s["dir"]]
            head_pt = (s["start"][0] + dd[0] * (L_ + 0.3), s["start"][1] + dd[1] * (L_ + 0.3))
            arrival = next((rr["id"] for rr in g["rooms"] if rr["level"] == s["to"] and P.point_in_polygon(head_pt, B.room_polygon(g, rr))), "?")
            STAIR_INFO.append({"id": s["id"], "x0": s["start"][0], "z0": s["start"][1], "d": dd, "r": (-dd[1], dd[0]),
                               "h": float(s["width"]) / 2, "width": float(s["width"]), "L": L_, "elev": elev, "soffit": stair_soffit(g, s),
                               "nosing": (lambda u, rr_=rr_, rise_=rise_, L_=L_: rr_ + u * (rise_ - rr_) / L_),
                               "ramp": (lambda u, ta=ta, za=za, tb=tb, zb_=zb_: za + (zb_ - za) * (u - ta) / (tb - ta)),
                               "arrival": f"floor__{arrival}"})
            HULLS[stair_ob.name] = [wedge] + wall_hull_list
            rule(f"stair {s['id']}: ramp collision profile (u, height above its level) {[(round(a, 3), round(b_, 3)) for a, b_ in prof]}, + {len(wall_hull_list)} side-wall boxes")
        # floors / ceilings left in the level collection (none expected) and leftovers
        left = [ob.name for ob in coll.objects]
        for ob in list(coll.objects):
            coll.objects.unlink(ob)
            static.objects.link(ob)
        if left:
            warn(f"level {lid}: objects kept as they were: {left}")
        rep_level[lid] = {"lightsRemoved": n_l, "kitJoineryRemoved": n_j, "hubsClippedToRoof": n_hub_clip, "wallMeshes": sorted(made_walls)}
        log("level", lid, "done", rep_level[lid])

    # ── every ceiling (and its collision) clipped ROOF_CLEAR under the roof's underside ──
    for ob in [o for o in static.objects if o.name.startswith("ceiling__")]:
        room = ob.name.split("__", 1)[1]
        under = ROOF_UNDER.get(rooms[room]["level"]) if room in rooms else None
        if under is None or not under[1]:
            continue
        if ob.name in ROOF_CLIP_EXEMPT:
            rule(f"{ob.name} (and its UCX) NOT clipped under the roof: {ROOF_CLIP_EXEMPT[ob.name]}")
            continue
        CEIL_CLIP[ob.name] = clip_ceiling_under_roof(ob, under)
        if CEIL_CLIP[ob.name]["verticesLowered"] and ob.name in HULLS:
            before = len(HULLS[ob.name])
            HULLS[ob.name] = [pc for pts in HULLS[ob.name] for pc in clip_ceiling_hull(pts, under, ob.name)]
            CEIL_CLIP[ob.name]["collisionPieces"] = [before, len(HULLS[ob.name])]
    clipped = sorted(k for k, v in CEIL_CLIP.items() if v["verticesLowered"])
    rule(f"ceilings clipped {ROOF_CLEAR} m under the roof's underside (each roof part's plane minus the kit's {ROOF_UNDER_DEPTH} m fascia / soffit depth; a skillion part's plane carried on up-slope across its width): {clipped}")
    log("ceilings clipped under the roof", clipped)

    # ── roof (one object per part) and site (no trees) ──
    ext = bpy.data.collections.new("ext")
    work.children.link(ext)
    roof_names = []
    for k, part in enumerate(g["roof"].get("parts", [])):
        gk = dict(g)
        gk["roof"] = {**g["roof"], "parts": [part]}
        ob = BB.roof_mesh(gk, ext)
        if ob is not None:
            ob.name = f"roof__p{k}"
            ob.data.name = ob.name
            roof_names.append(ob.name)
    site_obs = BB.site_mesh(g, ext)
    for ob in site_obs:
        if ob.name == "ground":
            ob.name = "site__ground"
    for ob in list(ext.objects):
        if ob.name.endswith("__label") or ob.type != "MESH":
            warn(f"removed {ob.name} (text / non-mesh)")
            bpy.data.objects.remove(ob, do_unlink=True)
    bpy.context.view_layer.update()
    bake(list(ext.objects))
    for ob in list(ext.objects):
        ext.objects.unlink(ob)
        static.objects.link(ob)

    # ── balustrades ──
    lvF = level_by["first"]
    zF = float(lvF["elevation"])
    nmF = B.node_map(lvF)
    si = next(s for s in g["stairs"] if s["id"] == "internal")
    st_w = si["start"][0] - si["width"] / 2
    st_e = si["start"][0] + si["width"] / 2
    # 1. the landing's open edge to the void (f34 - f35): from the face of f-w5 to the stair's west edge (the stair
    #    arrives through the rest of it)
    a = (nmF["f34"][0] + MW["f-w5"]["gameThickness"] / 2, nmF["f34"][1])
    bb_ = (st_w, nmF["f35"][1])
    balustrade("balustrade__f34-f35", a, bb_, (0, -1), zF, zF, static, (bal_glass, rail_m))
    rule(f"balustrade__f34-f35: landing / void edge, x {round(a[0], 3)} to {round(bb_[0], 3)} (stops at the internal stair's west side; the stair arrives over x {st_w}-{st_e}, f-void-e closes the rest)")
    # 2. the internal stair's open (west) side, raking with the nosing line
    n, rise, L, rr, gng, slope = stair_geometry(g, si)
    foot, head = si["start"], (si["start"][0], si["start"][1] - L)
    eg = level_elev["ground"]
    balustrade("balustrade__stair-internal", (st_w, foot[1]), (st_w, head[1]), (-1, 0), eg, eg, static, (bal_glass, rail_m), offset=0.02,
               sloped=(eg + rr, eg + rise))
    rule("balustrade__stair-internal: added along the internal stair's open west side (a 3 m drop to the foyer at its head) [invented: not in building.json]")
    # 3. the balcony edge beside the external stair (f39 - fp1), on the balcony side clear of the stair's wall
    se = next(s for s in g["stairs"] if s["id"] == "external")
    x_bal = nmF["f39"][0] + (se["start"][0] + se["width"] / 2 + BB.STAIR_WALL_T - nmF["f39"][0]) + 0.006 + GLASS_BAL_T / 2
    z_pier = nmF["fp1"][1] + MW["f-pier-w"]["gameThickness"] / 2
    balustrade("balustrade__f39-fp1", (x_bal, nmF["f39"][1]), (x_bal, z_pier), (1, 0), zF, zF, static, (bal_glass, rail_m), offset=0.0)
    rule(f"balustrade__f39-fp1: balcony drop edge beside the external stair, at x {round(x_bal, 3)} (clear of the stair's side wall), from the stair head to the pier face")
    # 4. on top of the 0.35 m balcony wall f-bal-n, between the piers
    wbn = MW["f-bal-n"]
    balustrade("balustrade__f-bal-n", tuple(wbn["a"]), tuple(wbn["b"]), (0, 1), zF, zF + wbn["height"], static, (bal_glass, rail_m), offset=0.0,
               top=1.0)
    rule("balustrade__f-bal-n: glass on top of the 0.35 m balcony wall, to 1.0 m above the balcony floor; f38-f39 gets none (the external stair arrives there, its side walls close the 10 cm each side)")

    # ── frames (architraves + window frames) per level ──
    plan_window_clamps(g, M, MW)
    frame_counts = {}
    for lv in g["levels"]:
        lid = lv["id"]
        frames, _ = wall_frames(g, lid, MW)
        sides = BB.wall_sides(g, lid)
        ob, na, nw = architraves_and_frames(g, M, lid, float(lv["elevation"]), frames, sides, outdoor, static)
        frame_counts[lid] = {"architraveOpenings": na, "windowFrames": nw}
    rule("architraves skip the garage door (a plain rendered reveal, as the kit has it) and windows (they get the 40 mm frame inside the hole)")

    # ── joinery + shards ──
    n_shards = 0
    for o in M["openings"]:
        cls = o["cls"]
        elev = level_elev[o["level"]]
        if cls in ("door", "door-ext"):
            build_swing(o, elev, joinery, jm)
        elif cls == "slider":
            n_shards += build_slider(o, elev, joinery, shardc, jm)
        elif cls == "cavity":
            build_cavity(o, elev, joinery, jm)
        elif cls == "bifold":
            build_bifold(o, elev, joinery, jm)
        elif cls == "garage":
            frames, _ = wall_frames(g, o["level"], MW)
            build_garage(o, elev, joinery, jm, frames[o["wall"]])
        elif cls in ("window", "window-high"):
            build_window(o, elev, joinery, jm)
    log("joinery", len(JOINERY), "shards", n_shards)

    # ── static entries ──
    static_obs = [ob for ob in static.objects if ob.type == "MESH"]
    for ob in static_obs:
        mrgeo.box_uv(ob.data)
        nm = ob.name
        kind = nm.split("__")[0]
        kind = {"walls": "wall", "floor": "floor", "ceiling": "ceiling", "slab": "slab", "stair": "stair", "roof": "roof", "site": "site",
                "frames": "frame", "balustrade": "balustrade"}.get(kind, kind)
        room = level = None
        if kind == "wall" and nm.startswith("walls__hubs_"):
            kind, level = "hub", nm[len("walls__hubs_"):]
        elif kind == "wall" and nm.startswith("walls__outside_"):
            level = nm[len("walls__outside_"):]
        elif kind in ("wall", "floor", "ceiling"):
            room = nm.split("__", 1)[1]
            level = rooms[room]["level"] if room in rooms else None
        elif kind in ("slab", "frame"):
            level = nm.split("__", 1)[1]
        elif kind == "stair":
            level = next((s["from"] for s in g["stairs"] if f"stair__{s['id']}" == nm), None)
        elif kind == "balustrade":
            level = "first"
            room = "passage-ff" if "f34" in nm else "foyer" if "stair" in nm else "balcony"
        elif kind == "roof":
            k = int(nm.split("__p")[1])
            level = g["roof"]["parts"][k].get("level") or g["roof"].get("level")
        coll_kind = "complex" if kind in ("roof", "site") else ("ucx" if HULLS.get(nm) else "none")
        OBJECTS.append({"name": nm, "fbx": "house_static.fbx", "kind": kind, "level": level, "room": room, "opening": None, "part": None,
                        "ue": {"location": [0.0, 0.0, 0.0], "yaw": 0.0}, "collision": coll_kind})
    # every entry: bounds, materials, collision
    for e in OBJECTS:
        ob = bpy.data.objects[e["name"]]
        e["boundsLocalCm"] = bounds_entry(ob)
        e["materials"] = sorted({m.name for m in ob.data.materials if m is not None})
        if "collision" not in e:
            e["collision"] = "ucx" if HULLS.get(e["name"]) else "none"

    # ── stairs: clip the static collision out of each flight (above its soffit, inside its footprint) ──
    clip_static_hulls_for_stairs()
    log("stair clip", {k: v for k, v in CLIP_LOG.items() if k != "byMesh"}, sorted(CLIP_LOG["byMesh"]))
    for e in OBJECTS:
        if e["fbx"] == "house_static.fbx" and e["collision"] != "complex":
            e["collision"] = "ucx" if HULLS.get(e["name"]) else "none"

    # ── UCX objects ──
    ucx = {"house_static.fbx": [], "house_joinery.fbx": [], "house_shards.fbx": []}
    fbx_of = {e["name"]: e["fbx"] for e in OBJECTS}
    ucx_coll = {"house_static.fbx": static, "house_joinery.fbx": joinery, "house_shards.fbx": shardc}
    bad_hulls = 0
    for nm, hl in HULLS.items():
        if nm not in fbx_of:
            warn(f"hulls for {nm} but no such render mesh")
            continue
        fx = fbx_of[nm]
        if fx == "house_static.fbx" and next(e for e in OBJECTS if e["name"] == nm)["collision"] == "complex":
            continue
        k = 0
        for pts in hl:
            ho = make_hull(f"UCX_{nm}_{k:02d}", pts, ucx_coll[fx])
            if ho is None:
                bad_hulls += 1
                ext_ = [max(q[i] for q in pts) - min(q[i] for q in pts) for i in range(3)]
                REPORT["rules"].append(f"degenerate collision piece skipped for {nm} (extent {[round(x, 4) for x in ext_]} m)")
                continue
            ucx[fx].append(ho)
            k += 1
    log("ucx", {k: len(v) for k, v in ucx.items()}, "degenerate skipped", bad_hulls)
    bpy.context.view_layer.update()
    stair_check = stair_checks(ucx["house_static.fbx"])
    log("stair check", {k: v["ok"] for k, v in stair_check.items()})

    # ── materials / textures ──
    n_tex, n_img = strip_image_textures()
    used = set()
    for e in OBJECTS:
        for m in bpy.data.objects[e["name"]].data.materials:
            if m is not None:
                used.add(m)
    emit_left = sorted(m.name for m in used if m.name.startswith("emit"))
    if emit_left:
        warn(f"emissive materials still used: {emit_left}")
    mt = material_table(used)
    (out / "materials.json").write_text(json.dumps({"meta": {"note": "kit material names <recipe>_<hex>[_opts]; roughness/metallic: the Principled value, or the midpoint of the node range driving it (procedural)", "imageTextureNodesStripped": n_tex, "imagesRemoved": n_img}, "materials": mt}, indent=1), encoding="utf-8")

    # ── export ──
    by_fbx = {"house_static.fbx": [], "house_joinery.fbx": [], "house_shards.fbx": []}
    for e in OBJECTS:
        by_fbx[e["fbx"]].append(bpy.data.objects[e["name"]])
    # every exported object must be at identity
    for fx, obs in by_fbx.items():
        for ob in obs + ucx[fx]:
            mw_ = ob.matrix_world
            if ob.parent is not None or any(abs(mw_[i][k] - (1.0 if i == k else 0.0)) > 1e-9 for i in range(4) for k in range(4)):
                warn(f"{ob.name}: not at identity before export")
    for fx, obs in by_fbx.items():
        export_fbx(out / fx, obs + ucx[fx])
        log("exported", fx, len(obs), "meshes +", len(ucx[fx]), "UCX")

    # ── leaf fit ──
    level_elev_m = {lv["id"]: lv["elevation"] for lv in M["meta"]["levels"]}
    wall_by_id = {w["id"]: w for w in M["walls"]}
    rows, wrows = leaf_fit(M, wall_by_id, level_elev_m)
    lf_summary = {"openings": len(rows), "pass": sum(r["pass"] for r in rows), "windows": len(wrows), "windowsPass": sum(r["pass"] for r in wrows),
                  "failing": [r["id"] for r in rows + wrows if not r["pass"]]}
    (out / "leaf-fit.json").write_text(json.dumps({"meta": {"method": "built mesh vertices (local) placed by their recorded pivot, projected into the wall frame: u along the wall from its node a (m), v above the level floor, w from the game centreline along the wall's left normal; gaps (mm) at end a, end b, bottom and head of the union of the opening's moving parts vs the wall hole (windows: vs the 40 mm frame's clear opening); pass = every gap in 0..10 mm"},
                                                   "summary": lf_summary, "openings": rows, "windows": wrows}, indent=1), encoding="utf-8")

    # ── house-objects.json ──
    meta = {
        "conventions": {
            "blenderWorld": "Blender world (bx, by, bz) m = plan (x, -z, height)",
            "ueWorld": "UE cm = (100 bx, -100 by, 100 bz) = (100 x, 100 z, 100 height): UE X = plan east, UE Y = plan south, Z up",
            "yaw": "ue.yaw (deg) = -degrees(Blender rotation_euler.z) of the object's pivot frame; local X of a joinery mesh = its yaw direction",
            "localAxes": "UE local axes = Blender local axes with Y negated (FBX default axes forward -Z, up Y; UE import without Force Front X)",
            "static": "house_static.fbx: world-space meshes, identity transform: place at UE (0, 0, 0), yaw 0",
            "joinery": "house_joinery.fbx / house_shards.fbx: mesh data local to the pivot, exported at identity: place each at ue.location with ue.yaw",
            "boundsLocalCm": "min/max of the mesh vertices in UE local axes (cm)",
            "motion": {"hinge": "axisZ: yaw += openSign * angle (0..maxAngle) opens it (into swingInto for doors); awning sashes: axis localX, FRotator.Roll += openSign * angle swings the bottom outward",
                       "track": "location += dir * s (cm, 0..travelCm), UE world XY", "garage": "each section rises riseCm then runs along backDir (UE world)",
                       "bifold-follower": "see the note on the leaf", "fixed": "does not move", "debris": "a pre-fractured shard (spawn on break)"},
            "ueRotatorUsedForSelfChecks": "FRotationMatrix rows: X' = (CP CY, CP SY, SP), Y' = (SR SP CY - CR SY, SR SP SY + CR CY, -SR CP), Z' = (-(CR SP CY + SR SY), CY SR - CR SP SY, CR CP)",
            "collision": "ucx = UCX_<name>_NN convex pieces in the same FBX (same space as the mesh); complex = use complex-as-simple; none",
        },
        "counts": {fx: {"meshes": len(by_fbx[fx]), "ucx": len(ucx[fx])} for fx in by_fbx},
    }
    (out / "house-objects.json").write_text(json.dumps({"meta": meta, "objects": OBJECTS}, indent=1), encoding="utf-8")

    # ── probes for the axis check ──
    probes = []
    wall_obs = [ob for ob in static.objects if ob.name.startswith("walls__")]
    for lid, node in (("ground", "g1"), ("ground", "g2"), ("ground", "g30"), ("ground", "g34"), ("first", "f31")):
        lv = level_by[lid]
        p = B.node_map(lv)[node]
        e = float(lv["elevation"])
        target = bl(p, e)
        best = (1e9, None)
        for ob in wall_obs:
            tail = ob.name.split("__", 1)[1]
            on_level = tail in (f"outside_{lid}", f"hubs_{lid}") or rooms.get(tail, {}).get("level") == lid
            if not on_level:
                continue
            for v in ob.data.vertices:
                dd = (v.co - target).length
                if dd < best[0]:
                    best = (dd, ob.name)
        probes.append({"node": node, "level": lid, "plan": p, "heightM": e, "expectedBlender": [round(target.x, 4), round(target.y, 4), round(target.z, 4)],
                       "expectedUE": [r1(100 * p[0]), r1(100 * p[1]), r1(100 * e)], "mesh": best[1], "nearestVertexM": round(best[0], 4), "within15cm": best[0] <= 0.15})

    counts = {}
    for e in OBJECTS:
        counts[e["kind"]] = counts.get(e["kind"], 0) + 1
    report = {
        "meta": {"script": "tools/house-horror/house_game/build_game.py", "blender": bpy.app.version_string, "kit": "tools/memory-rooms/blender (read only, imported as a library)"},
        "counts": {"byKind": counts, "byFbx": meta["counts"], "levels": rep_level, "frames": frame_counts, "shards": n_shards, "degenerateHullsSkipped": bad_hulls},
        "wallThickness": wall_thickness,
        "wallThicknessCheck": {"allAtLeast12cm": all(v["measured"] >= 0.12 - 1e-4 for v in wall_thickness.values()),
                               "mismatch": {k: v for k, v in wall_thickness.items() if abs(v["measured"] - v["game"]) > 1e-3}},
        "imageTexturesStripped": n_tex, "imagesRemoved": n_img, "materials": len(mt), "materialProblems": problems,
        "leafFit": lf_summary, "probes": probes,
        "stairCollision": {"rule": "every wall / hub / ceiling / slab UCX piece overlapping a stair footprint: the parts outside the footprint unchanged; inside it, convex pieces <= 0.25 m along the flight, each topped at the lowest soffit over its span - 1 cm; a part 2.0 m or more above the nosing line over its span is kept",
                           "clip": CLIP_LOG, "check": stair_check},
        "wallCaps": {"faces": CAPS["faces"], "areaM2": round(CAPS["area"], 3), "capFacesInsideOpenings": CAPS["inHole"], "walls": sorted(CAPS["inHoleWalls"]),
                     "note": "each wall is cut on its centreline plane; the cut is filled (scanfill) so every half is closed; no cap face may sit inside an opening"},
        "roofClearance": roof_clearance(rooms, ucx["house_static.fbx"]),
        "seams": {**seams, "note": f"slabLidFaces: an upper floor slab's top closed {SLAB_LID_DROP} m under its floors (its edge stands proud of the thinner exterior walls: an open slot at floor level); rakeEndsRecessed: raking bands' grown corner ends pulled back {RAKE_END_RECESS} m behind the other wall's face (they lay in it: coplanar flicker)"},
        "warnings": REPORT["warnings"], "rules": REPORT["rules"],
        "seconds": round(time.perf_counter() - T0, 1),
    }
    (out / "build-report.json").write_text(json.dumps(report, indent=1), encoding="utf-8")
    log("done", json.dumps({"counts": counts, "leafFit": lf_summary, "seconds": report["seconds"]}))


if __name__ == "__main__":
    try:
        main()
    except SystemExit:
        raise
    except Exception:
        import traceback

        traceback.print_exc()
        sys.exit(2)
