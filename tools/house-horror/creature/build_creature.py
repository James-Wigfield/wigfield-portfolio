# QuietHours creature stand-in ("Understudy") builder - headless Blender 5.2 only.
#
# Exact command line (PowerShell or cmd, one line):
#   "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" -b --factory-startup --python "C:\Users\james\Documents\personal-projects\wigfield-portfolio\tools\house-horror\creature\build_creature.py" -- --src "C:\Users\james\Documents\Unreal Projects\QuietHours\SourceArt\Creature\in" --out "C:\Users\james\Documents\Unreal Projects\QuietHours\SourceArt\Creature"
#
# Optional flags after "--":
#   --tmp <dir>     scratch folder for debug renders / .blend (default %TEMP%\creature_build)
#   --debug         also render build-scene checks (close-ups, stress pose) into --tmp
#   --no-preview    skip the preview renders
#
# What it does (see creature-report.json for the measured results):
#   1. imports SKM_Manny_Simple.fbx (cm scene, automatic_bone_orientation=False, leaf bones kept),
#      renames the armature object to "Armature" and restores the "root" bone that Blender's importer
#      turned into the armature object (Unreal exports it as an FBX 'Root' node).
#   2. scales rest pose + vertices so the dressed character is 215 cm, feet at z=0, root at origin.
#   3. lengthens both arms 6 % (pose-scale upperarm_l/r, bake mesh, apply pose as rest, re-add modifier).
#   4. builds hoodie (hood up, cuffs, hem band, kangaroo pocket) and trackpants as voxel-remeshed offset
#      shells, skinned by a Data Transfer modifier (nearest face interpolated) + weight smoothing;
#      socks/skin are slots on the body; covered body faces are deleted.
#   5. exports SKM_Understudy.fbx (cm, Z up, axis_forward='Y' = identical axis header to Unreal's export),
#      re-imports it next to the Manny FBX in a fresh scene to verify bones / height / facing,
#      renders previews and writes creature-report.json.

import bpy, bmesh, sys, os, json, math, time, argparse, traceback
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

# ----------------------------------------------------------------------------------------------
# settings
# ----------------------------------------------------------------------------------------------
TARGET_H = 215.0          # final dressed height, cm
ARM_SCALE = 1.06          # upperarm pose scale -> shoulder-to-wrist ratio
HOOD_TOP_GAP_GUESS = 5.8  # first guess of hood clearance above the scalp; corrected by a final rescale
VOXEL = 1.3               # voxel size (cm) of the clothing shells
SOCK_VOXEL = 0.6          # voxel size (cm) of the sock feet
SHELL_THICK = 0.5         # solidify thickness of clothing (cm)
BAND_THICK = 0.9          # thickness at cuffs / hem / hood rim
EXPORT_AXIS_FORWARD = 'Y'  # identity axis conversion: file header = UpAxis Z(+), FrontAxis Y(-), CoordAxis X(+), same as Unreal's own FBX
EXPORT_AXIS_UP = 'Z'
SLOT_COLORS = {'MI_QH_Hoodie': 0.05, 'MI_QH_Trackpants': 0.015, 'MI_QH_Socks': 0.8, 'MI_QH_Skin': 0.35}

LOG = []


def log(*a):
    s = ' '.join(str(x) for x in a)
    LOG.append(s)
    print('[creature] ' + s, flush=True)


def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument('--src', default=r'C:\Users\james\Documents\Unreal Projects\QuietHours\SourceArt\Creature\in')
    p.add_argument('--out', default=r'C:\Users\james\Documents\Unreal Projects\QuietHours\SourceArt\Creature')
    p.add_argument('--tmp', default=os.path.join(os.environ.get('TEMP', os.path.expanduser('~')), 'creature_build'))
    p.add_argument('--debug', action='store_true')
    p.add_argument('--no-preview', action='store_true')
    return p.parse_args(argv)


# ----------------------------------------------------------------------------------------------
# small helpers
# ----------------------------------------------------------------------------------------------
def reset_scene(cm=True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    if cm:
        sc.unit_settings.system = 'METRIC'
        sc.unit_settings.scale_length = 0.01
        sc.unit_settings.length_unit = 'CENTIMETERS'
    return sc


def set_active(o):
    for x in bpy.context.view_layer.objects:
        x.select_set(False)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)


def object_mode():
    o = bpy.context.view_layer.objects.active
    if o is not None and o.mode != 'OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')


def get_co(me):
    a = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', a)
    return a.reshape(-1, 3).astype(np.float64)


def set_co(me, co):
    me.vertices.foreach_set('co', np.ascontiguousarray(co, np.float32).ravel())
    me.update()


def get_normals(me):
    a = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('normal', a)
    return a.reshape(-1, 3).astype(np.float64)


def get_edges(me):
    e = np.empty(len(me.edges) * 2, np.int32)
    me.edges.foreach_get('vertices', e)
    return e.reshape(-1, 2).astype(np.int64)


def boundary_verts(me):
    le = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get('edge_index', le)
    cnt = np.bincount(le, minlength=len(me.edges))
    E = get_edges(me)
    m = np.zeros(len(me.vertices), bool)
    m[E[cnt == 1].ravel()] = True
    return m


def laplacian(co, E, n):
    deg = np.bincount(E.ravel(), minlength=n).astype(np.float64)
    deg[deg == 0] = 1
    S = np.zeros_like(co)
    for k in range(co.shape[1]):
        S[:, k] = (np.bincount(E[:, 0], weights=co[E[:, 1], k], minlength=n) +
                   np.bincount(E[:, 1], weights=co[E[:, 0], k], minlength=n))
    return S / deg[:, None] - co


def taubin(co, E, iters, lam=0.5, mu=-0.53, mask=None):
    n = len(co)
    for _ in range(iters):
        for f in (lam, mu):
            L = laplacian(co, E, n)
            if mask is not None:
                L *= mask[:, None]
            co = co + f * L
    return co


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def bvh_from(me, co=None):
    co = get_co(me) if co is None else co
    polys = [tuple(p.vertices) for p in me.polygons]
    return BVHTree.FromPolygons([tuple(c) for c in co], polys)


def nearest_info(co, bvh):
    """nearest body point, face normal, distance, inside flag for each row of co"""
    n = len(co)
    loc = np.zeros((n, 3)); nrm = np.zeros((n, 3)); dist = np.zeros(n); ok = np.zeros(n, bool)
    for i in range(n):
        r = bvh.find_nearest(Vector(co[i]))
        if r[0] is not None:
            loc[i] = r[0]; nrm[i] = r[1]; dist[i] = r[3]; ok[i] = True
    inside = np.einsum('ij,ij->i', co - loc, nrm) < 0
    return loc, nrm, dist, inside & ok


def enforce_clearance(co, bvh, dmin, mask=None):
    loc, nrm, dist, inside = nearest_info(co, bvh)
    dmin = np.broadcast_to(np.asarray(dmin, np.float64), (len(co),))
    bad = (dist < dmin) | inside
    if mask is not None:
        bad &= mask
    d = co - loc
    ln = np.linalg.norm(d, axis=1)
    dirv = np.where(((ln > 1e-6) & ~inside)[:, None], d / np.maximum(ln, 1e-9)[:, None], nrm)
    out = co.copy()
    out[bad] = loc[bad] + dirv[bad] * dmin[bad, None]
    return out, int(bad.sum())


def add_folds(co, nrm, center, axis_dir, side_dir, half_len, amp, wavelength, mask=None):
    """soft sinusoidal folds on the side `side_dir` of a limb around joint `center`"""
    rel = co - center
    t = rel @ axis_dir
    radial = rel - t[:, None] * axis_dir[None, :]
    rn = radial / np.maximum(np.linalg.norm(radial, axis=1), 1e-6)[:, None]
    c = rn @ side_dir
    w = smoothstep(0.25, 0.85, c) * (1 - smoothstep(0.55 * half_len, half_len, np.abs(t)))
    if mask is not None:
        w = w * mask
    return co + nrm * (amp * np.sin(2 * np.pi * t / wavelength) * w)[:, None]


def mesh_components_faces(bm):
    bm.faces.ensure_lookup_table()
    comp = {}
    cid = 0
    for f in bm.faces:
        if f in comp:
            continue
        st = [f]; comp[f] = cid
        while st:
            x = st.pop()
            for e in x.edges:
                for g in e.link_faces:
                    if g not in comp:
                        comp[g] = cid; st.append(g)
        cid += 1
    return comp, cid


def keep_largest_component(bm):
    comp, n = mesh_components_faces(bm)
    if n <= 1:
        return 1
    sizes = np.bincount(np.array(list(comp.values())), minlength=n)
    big = int(np.argmax(sizes))
    kill = [f for f, c in comp.items() if c != big]
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context='VERTS')
    return n


def iso_cut(bm, fn, region=None):
    """Cut the mesh along the zero set of fn (vectorised fn(co_array)->values) and delete the
    negative side.  region(co_array)->bool limits where cutting/deleting happens."""
    verts = list(bm.verts)
    co = np.array([v.co[:] for v in verts])
    vals = fn(co)
    vals = np.where(np.abs(vals) < 1e-5, 1e-5, vals)
    reg = np.ones(len(verts), bool) if region is None else region(co)
    val = {v: float(vals[i]) for i, v in enumerate(verts)}
    rg = {v: bool(reg[i]) for i, v in enumerate(verts)}
    cut_edges = [e for e in bm.edges
                 if val[e.verts[0]] * val[e.verts[1]] < 0 and rg[e.verts[0]] and rg[e.verts[1]]]
    newv = set()
    for e in cut_edges:
        a, b = e.verts
        fa, fb = val[a], val[b]
        t = fa / (fa - fb)
        pa, pb = a.co.copy(), b.co.copy()
        _ne, nv = bmesh.utils.edge_split(e, a, t)
        nv.co = pa.lerp(pb, t)
        val[nv] = 0.0; rg[nv] = True
        newv.add(nv)
    for f in list(bm.faces):
        vs = [v for v in f.verts if v in newv]
        if len(vs) == 2:
            a, b = vs
            adjacent = any({l.vert, l.link_loop_next.vert} == {a, b} for l in f.loops)
            if not adjacent:
                try:
                    bmesh.utils.face_split(f, a, b)
                except Exception:
                    pass
    kill = []
    for f in bm.faces:
        vv = [val.get(v, 1.0) for v in f.verts]
        if max(vv) <= 1e-9 and all(rg.get(v, False) for v in f.verts):
            kill.append(f)
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context='VERTS')
    # collapse the slivers a cut leaves next to existing vertices
    bmesh.ops.dissolve_degenerate(bm, dist=0.22 * VOXEL, edges=list(bm.edges))


def boundary_edges(me):
    le = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get('edge_index', le)
    cnt = np.bincount(le, minlength=len(me.edges))
    return get_edges(me)[cnt == 1]


def smooth_boundary(co, bE, project, iters=12, a=0.5):
    """1-D smoothing of the open edges along themselves, re-projected onto their cut surfaces"""
    if len(bE) == 0:
        return co
    n = len(co)
    vids = np.unique(bE)
    for _ in range(iters):
        S = np.zeros((n, 3))
        deg = np.bincount(bE.ravel(), minlength=n).astype(np.float64)
        for k in range(3):
            S[:, k] = (np.bincount(bE[:, 0], weights=co[bE[:, 1], k], minlength=n) +
                       np.bincount(bE[:, 1], weights=co[bE[:, 0], k], minlength=n))
        avg = S[vids] / np.maximum(deg[vids], 1)[:, None]
        co[vids] = (1 - a) * co[vids] + a * avg
        co[vids] = project(vids, co[vids])
    return co


def closest_on_polyline(P, pts):
    """closest point on polyline pts (k,3) for each row of P; returns point, param (segment idx + t)"""
    best_d = np.full(len(P), np.inf); best_p = np.zeros_like(P); best_t = np.zeros(len(P))
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]
        ab = b - a
        t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1)
        q = a + t[:, None] * ab
        d = np.linalg.norm(P - q, axis=1)
        m = d < best_d
        best_d[m] = d[m]; best_p[m] = q[m]; best_t[m] = i + t[m]
    return best_p, best_t


def weights_matrix(obj):
    me = obj.data
    names = [g.name for g in obj.vertex_groups]
    W = np.zeros((len(me.vertices), len(names)))
    for v in me.vertices:
        for g in v.groups:
            if g.group < len(names):
                W[v.index, g.group] = g.weight
    return names, W


def set_weights(obj, names, W, eps=1e-3):
    keep_extra = {}
    obj.vertex_groups.clear()
    for j, nm in enumerate(names):
        idx = np.nonzero(W[:, j] > eps)[0]
        if len(idx) == 0:
            continue
        g = obj.vertex_groups.new(name=nm)
        for i, wi in zip(idx.tolist(), W[idx, j].tolist()):
            g.add([i], wi, 'REPLACE')


def smooth_weights(W, E, n, iters, a=0.5):
    deg = np.bincount(E.ravel(), minlength=n).astype(np.float64)
    deg[deg == 0] = 1
    cols = np.nonzero(W.max(0) > 0)[0]
    for _ in range(iters):
        S = np.zeros((n, len(cols)))
        for k, j in enumerate(cols):
            S[:, k] = (np.bincount(E[:, 0], weights=W[E[:, 1], j], minlength=n) +
                       np.bincount(E[:, 1], weights=W[E[:, 0], j], minlength=n))
        W[:, cols] = (1 - a) * W[:, cols] + a * S / deg[:, None]
    return W


def limit_normalize(W, max_infl=8, floor=0.01):
    if W.shape[1] > max_infl:
        idx = np.argsort(-W, axis=1)[:, max_infl:]
        np.put_along_axis(W, idx, 0.0, axis=1)
    W[W < floor] = 0.0
    s = W.sum(1, keepdims=True)
    s[s == 0] = 1
    return W / s


def apply_modifier(obj, name):
    set_active(obj)
    with bpy.context.temp_override(object=obj, active_object=obj, selected_objects=[obj]):
        bpy.ops.object.modifier_apply(modifier=name)


def make_material(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    c = SLOT_COLORS[name]
    m.diffuse_color = (c, c, c, 1.0)
    try:
        if m.node_tree:
            bsdf = m.node_tree.nodes.get('Principled BSDF')
            if bsdf:
                bsdf.inputs['Base Color'].default_value = (c, c, c, 1.0)
                bsdf.inputs['Roughness'].default_value = 0.85
    except Exception:
        pass
    m.roughness = 0.85
    return m


def add_simple_uv(me, name='DiffuseUV'):
    uv = me.uv_layers.new(name=name)
    lv = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get('vertex_index', lv)
    co = get_co(me)[lv]
    u = (co[:, 0] + 75.0) / 150.0
    v = co[:, 2] / 220.0
    uv.data.foreach_set('uv', np.stack([u, v], 1).astype(np.float32).ravel())


def bone_heads(arm):
    return {b.name: np.array(arm.matrix_world @ b.head_local) for b in arm.data.bones}


# ----------------------------------------------------------------------------------------------
# primitives for the voxel union
# ----------------------------------------------------------------------------------------------
def add_ellipsoid(bm, c, r, seg=32, rings=16):
    M = Matrix.Translation(Vector(c)) @ Matrix.Diagonal(Vector((r[0], r[1], r[2], 1.0)))
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0, matrix=M)


def add_loft(bm, rings, seg=40):
    """rings: list of (z, cx, cy, rx, ry); closed elliptic loft with caps"""
    loops = []
    for (z, cx, cy, rx, ry) in rings:
        loop = []
        for k in range(seg):
            a = 2 * math.pi * k / seg
            loop.append(bm.verts.new((cx + rx * math.cos(a), cy + ry * math.sin(a), z)))
        loops.append(loop)
    for i in range(len(loops) - 1):
        A, B = loops[i], loops[i + 1]
        for k in range(seg):
            bm.faces.new((A[k], A[(k + 1) % seg], B[(k + 1) % seg], B[k]))
    bm.faces.new(list(reversed(loops[0])))
    bm.faces.new(loops[-1])


def convex_hull_2d(P):
    """monotone-chain convex hull of 2-D points (counter-clockwise)"""
    P = np.unique(np.round(P, 4), axis=0)
    if len(P) < 3:
        return P

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lower, upper = [], []
    for p in P:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0:
            lower.pop()
        lower.append(tuple(p))
    for p in P[::-1]:
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0:
            upper.pop()
        upper.append(tuple(p))
    return np.array(lower[:-1] + upper[:-1])


def hull_radii(hull, c, angles):
    """distance from c to the convex polygon boundary along each angle"""
    u = np.stack([np.cos(angles), np.sin(angles)], 1)
    p = hull - c
    e = np.roll(hull, -1, 0) - hull
    den = u[:, None, 0] * e[None, :, 1] - u[:, None, 1] * e[None, :, 0]
    tn = p[None, :, 0] * e[None, :, 1] - p[None, :, 1] * e[None, :, 0]
    sn = p[None, :, 0] * u[:, None, 1] - p[None, :, 1] * u[:, None, 0]
    with np.errstate(divide='ignore', invalid='ignore'):
        t = tn / den
        s = sn / den
    ok = (np.abs(den) > 1e-9) & (t > 0) & (s >= -1e-6) & (s <= 1 + 1e-6)
    t = np.where(ok, t, 0.0)
    r = t.max(1)
    return np.where(r > 0, r, np.linalg.norm(p, axis=1).max())


def add_loft_rings(bm, rings):
    """rings: list of (z, cx, cy, radii[nb], angles[nb]); closed loft with caps"""
    loops = []
    for (z, cx, cy, rad, angs) in rings:
        loops.append([bm.verts.new((cx + r * math.cos(a), cy + r * math.sin(a), z)) for r, a in zip(rad, angs)])
    seg = len(loops[0])
    for i in range(len(loops) - 1):
        A, B = loops[i], loops[i + 1]
        for k in range(seg):
            bm.faces.new((A[k], A[(k + 1) % seg], B[(k + 1) % seg], B[k]))
    bm.faces.new(list(reversed(loops[0])))
    bm.faces.new(loops[-1])


def add_loft2(bm, rings, seg=48):
    """rings: list of (z, cy, rx, ry_front, ry_back) - elliptic rings with different front (-Y) / back radii"""
    loops = []
    for (z, cy, rx, ryf, ryb) in rings:
        loop = []
        for k in range(seg):
            a = 2 * math.pi * k / seg
            sy = math.sin(a)
            loop.append(bm.verts.new((rx * math.cos(a), cy + sy * (ryb if sy > 0 else ryf), z)))
        loops.append(loop)
    for i in range(len(loops) - 1):
        A, B = loops[i], loops[i + 1]
        for k in range(seg):
            if A[0].co.z < B[0].co.z:
                bm.faces.new((A[k], A[(k + 1) % seg], B[(k + 1) % seg], B[k]))
            else:
                bm.faces.new((B[k], B[(k + 1) % seg], A[(k + 1) % seg], A[k]))
    lo, hi = (loops[0], loops[-1]) if loops[0][0].co.z < loops[-1][0].co.z else (loops[-1], loops[0])
    bm.faces.new(list(reversed(lo)))
    bm.faces.new(hi)


def add_egg(bm, c, rx, ryf, ryb, rzt, rzb, peak_dir=None, peak_amt=0.0, seg=64, rings=32):
    """ellipsoid with separate front/back and top/bottom radii, plus an optional soft peak bump"""
    ret = bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
    for v in ret['verts']:
        ux, uy, uz = v.co
        s = 1.0
        if peak_dir is not None:
            dd = max(0.0, ux * peak_dir[0] + uy * peak_dir[1] + uz * peak_dir[2])
            s += peak_amt * dd ** 6
        v.co = Vector((c[0] + ux * rx * s, c[1] + uy * (ryb if uy > 0 else ryf) * s,
                       c[2] + uz * (rzt if uz > 0 else rzb) * s))


def voxel_shell(name, base_co, src_me, extra_fn, voxel):
    me = src_me.copy()
    set_co(me, base_co)
    bm = bmesh.new()
    bm.from_mesh(me)
    if extra_fn:
        extra_fn(bm)
    me2 = bpy.data.meshes.new(name + '_vsrc')
    bm.to_mesh(me2)
    bm.free()
    bpy.data.meshes.remove(me)
    o = bpy.data.objects.new(name + '_vsrc', me2)
    bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new('vox', 'REMESH')
    m.mode = 'VOXEL'
    m.voxel_size = voxel
    m.adaptivity = 0.0
    dg = bpy.context.evaluated_depsgraph_get()
    out = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    out.name = name
    bpy.data.objects.remove(o)
    bpy.data.meshes.remove(me2)
    return out


# ----------------------------------------------------------------------------------------------
# rendering
# ----------------------------------------------------------------------------------------------
def setup_render(sc, res=(800, 1000)):
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = False
    sh = sc.display.shading
    sh.light = 'STUDIO'
    sh.color_type = 'MATERIAL'
    sh.show_object_outline = False
    try:
        sh.show_cavity = True
        sh.cavity_type = 'WORLD'
    except Exception:
        pass
    try:
        sc.display.render_aa = '16'
    except Exception:
        pass
    sc.view_settings.view_transform = 'Standard'
    if sc.world is None:
        sc.world = bpy.data.worlds.new('W')
    sc.world.color = (0.42, 0.43, 0.45)


def render_view(sc, objs, path, view, res=(800, 1000), zoom=None, pad=1.06):
    """view: front/back/side/side_r/threeq/threeq_back; zoom: (center, height) override, scene units"""
    pts = []
    dg = bpy.context.evaluated_depsgraph_get()
    for o in objs:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        mw = o.matrix_world
        a = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', a)
        a = a.reshape(-1, 3)
        M = np.array(mw)
        pts.append(a @ M[:3, :3].T + M[:3, 3])
        ev.to_mesh_clear()
    P = np.concatenate(pts)
    lo, hi = P.min(0), P.max(0)
    if zoom:
        center, height = Vector(zoom[0]), zoom[1]
    else:
        center = Vector(((lo + hi) / 2).tolist())
        height = (hi[2] - lo[2]) * pad
    dirs = {'front': (0, -1, 0), 'back': (0, 1, 0), 'side': (1, 0, 0), 'side_r': (-1, 0, 0),
            'threeq': (math.sin(math.radians(40)), -math.cos(math.radians(40)), 0.12),
            'threeq_back': (-0.6, 0.8, 0.1)}
    d = Vector(dirs[view]).normalized()
    cam_d = bpy.data.cameras.get('PreviewCam') or bpy.data.cameras.new('PreviewCam')
    cam_d.type = 'ORTHO'
    cam_d.ortho_scale = height * max(1.0, res[0] / res[1])
    cam_d.clip_start = 0.001 * height
    cam_d.clip_end = 100 * height
    cam = bpy.data.objects.get('PreviewCam') or bpy.data.objects.new('PreviewCam', cam_d)
    if cam.name not in sc.collection.objects:
        sc.collection.objects.link(cam)
    cam.location = center + d * height * 4
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


# ----------------------------------------------------------------------------------------------
# build
# ----------------------------------------------------------------------------------------------
def build(args, R):
    t0 = time.time()
    sc = reset_scene(cm=True)
    manny = os.path.join(args.src, 'SKM_Manny_Simple.fbx')
    bpy.ops.import_scene.fbx(filepath=manny, automatic_bone_orientation=False, ignore_leaf_bones=False,
                             primary_bone_axis='Y', secondary_bone_axis='X', use_anim=False)
    arm = next(o for o in sc.objects if o.type == 'ARMATURE')
    body = next(o for o in sc.objects if o.type == 'MESH')
    emp = arm.parent
    log('imported: armature object', arm.name, 'bones', len(arm.data.bones), 'mesh', body.name,
        'verts', len(body.data.vertices), 'parent empty', emp.name if emp else None)
    assert np.allclose(np.array(arm.matrix_world), np.eye(4), atol=1e-6), 'unexpected armature world matrix'

    # the FBX 'Root' node (bone "root") became the armature object; remember the input hierarchy
    root_name = arm.name  # "root"
    orig_parent = {root_name: None}
    for b in arm.data.bones:
        orig_parent[b.name] = b.parent.name if b.parent else root_name
    orig_heads = bone_heads(arm)
    orig_heads[root_name] = np.zeros(3)
    R['input_bone_count_fbx'] = len(orig_parent)
    body_co0 = get_co(body.data)
    top0, bot0 = body_co0[:, 2].max(), body_co0[:, 2].min()
    log('Manny mesh z range', round(bot0, 3), round(top0, 3))
    R['manny_mesh_top_cm'] = round(float(top0), 3)

    # ---- restructure: Armature object at identity, cm data, no empty -------------------------
    arm.parent = None
    arm.matrix_world = Matrix()
    if emp is not None:
        bpy.data.objects.remove(emp)
    body.parent = arm
    body.matrix_parent_inverse = Matrix()
    body.matrix_basis = Matrix()
    arm.name = 'Armature'
    arm.data.name = 'Armature'
    body.name = 'SKM_Understudy_Body'
    body.data.name = 'SKM_Understudy_Body'

    s = (TARGET_H - HOOD_TOP_GAP_GUESS) / (top0 - bot0)
    s_first = s
    log('uniform scale (first pass)', round(s, 5))

    set_active(arm)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.data.edit_bones
    rb = eb.new('root')
    rb.head = (0, 0, 0)
    rb.tail = (0, 15.0, 0)   # +Y with roll 0 -> identity bone matrix (matches the FBX Root node)
    rb.roll = 0.0
    for b in eb:
        if b.parent is None and b.name != 'root':
            b.use_connect = False
            b.parent = rb
    for b in eb:
        b.head = b.head * s
        b.tail = b.tail * s
    bpy.ops.object.mode_set(mode='OBJECT')
    set_co(body.data, get_co(body.data) * s)
    uni_heads = {k: v * s for k, v in orig_heads.items()}

    # ---- longer arms ------------------------------------------------------------------------
    for side in 'lr':
        log('inherit_scale', 'lowerarm_' + side, arm.data.bones['lowerarm_' + side].inherit_scale)
    set_active(arm)
    bpy.ops.object.mode_set(mode='POSE')
    for pb in arm.pose.bones:
        pb.scale = (1, 1, 1)
    for side in 'lr':
        arm.pose.bones['upperarm_' + side].scale = (ARM_SCALE,) * 3
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    ev = body.evaluated_get(dg)
    baked = np.empty(len(ev.data.vertices) * 3, np.float32)
    ev.data.vertices.foreach_get('co', baked)
    assert len(ev.data.vertices) == len(body.data.vertices)
    bpy.ops.pose.armature_apply(selected=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    for m in list(body.modifiers):
        if m.type == 'ARMATURE':
            body.modifiers.remove(m)
    set_co(body.data, baked.reshape(-1, 3))
    mod = body.modifiers.new('Armature', 'ARMATURE')
    mod.object = arm
    mod.use_vertex_groups = True
    mod.use_bone_envelopes = False

    # keep IK hand bones on the (moved) hands, as in Manny
    set_active(arm)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.data.edit_bones
    for ik, tgt in (('ik_hand_gun', 'hand_r'), ('ik_hand_r', 'hand_r'), ('ik_hand_l', 'hand_l')):
        if ik in eb and tgt in eb:
            d = eb[tgt].head - eb[ik].head
            eb[ik].head += d
            eb[ik].tail += d
    bpy.ops.object.mode_set(mode='OBJECT')

    H = bone_heads(arm)
    for side in 'lr':
        L_new = np.linalg.norm(H['hand_' + side] - H['upperarm_' + side])
        L_uni = np.linalg.norm(uni_heads['hand_' + side] - uni_heads['upperarm_' + side])
        log('arm', side, 'shoulder-wrist', round(L_new, 3), 'uniform', round(L_uni, 3), 'ratio', round(L_new / L_uni, 4))

    # ---- body source copy for weights / distances -----------------------------------------------
    src = body.copy()
    src.data = body.data.copy()
    src.name = 'BodySource'
    sc.collection.objects.link(src)
    src.modifiers.clear()
    src.parent = None
    src.matrix_world = Matrix()
    src.hide_render = True
    bco = get_co(src.data)
    bnrm = get_normals(src.data)
    gnames, Wb = weights_matrix(src)
    gidx = {nm: i for i, nm in enumerate(gnames)}

    def gw(*prefixes):
        r = np.zeros(len(bco))
        for nm, i in gidx.items():
            if any(nm.startswith(p) for p in prefixes):
                r += Wb[:, i]
        return np.clip(r, 0, 1)

    headw = gw('head', 'neck_02')
    neckw = gw('neck_01')
    armw = gw('upperarm', 'lowerarm')
    handw = gw('hand', 'index', 'middle', 'ring', 'pinky', 'thumb')
    thighw = gw('thigh')
    calfw = gw('calf')
    footw = gw('foot', 'ball')
    body_bvh = bvh_from(src.data, bco)

    # landmarks (final units)
    zf = H['foot_l'][2]
    z_hem = H['thigh_l'][2] - 2.0
    z_waist = H['spine_01'][2] + 3.5
    z_cuff = zf + 7.0      # trackpant cuff bottom: leaves a ribbed sock band visible above the foot
    z_band_lo = zf + 3.0   # ribbed sock cuff band, a few cm above the ankle joint ...
    z_sock = zf + 8.5      # ... up to the sock top, hidden under the trackpant cuff
    yc = float(np.mean([H[b][1] for b in ('pelvis', 'spine_02', 'spine_03', 'spine_04')]))
    head_top = float(bco[:, 2].max())
    z_hang_top = H['spine_04'][2] + 10.0
    log('landmarks: hem', round(z_hem, 1), 'waist', round(z_waist, 1), 'cuff', round(z_cuff, 1), 'sock', round(z_sock, 1),
        'yc', round(yc, 2), 'head top', round(head_top, 2))
    R['landmarks_cm'] = {'hoodie_hem_z': round(float(z_hem), 1), 'trackpants_waist_z': round(float(z_waist), 1),
                         'trackpants_cuff_z': round(float(z_cuff), 1), 'sock_band_bottom_z': round(float(z_band_lo), 1),
                         'sock_top_z': round(float(z_sock), 1),
                         'note': 'before the final <0.2 % height correction'}

    mats = {n: make_material(n) for n in SLOT_COLORS}

    # =========================================================================================
    # HOODIE  (v2: built from smooth proxies so no body definition survives)
    #   torso  = loft of per-slice convex hulls of the torso, hanging straight down from the chest,
    #            offset ~3 cm at the sides and ~4.6 cm front/back (more at the belly via the hang)
    #   hood   = egg-shaped volume 5-6 cm off the skull (soft peak at the back) + a drape loft that
    #            falls to the shoulders; the front is cut by a vertical plane forward of the face
    #   sleeves = inflated arms (looser than v1), unioned with the above by a voxel remesh
    # =========================================================================================
    hb = H['head']
    hpts = bco[headw > 0.5]
    head_hw = float(np.abs(hpts[:, 0]).max())
    head_yf = float(hpts[:, 1].min())          # face front (nose / brow / chin are all within ~1 cm)
    head_yb = float(hpts[:, 1].max())
    head_zt = float(hpts[:, 2].max())
    chin_z = float(hpts[hpts[:, 1] < head_yf + 4.0][:, 2].min())
    log('head: half-width', round(head_hw, 2), 'front y', round(head_yf, 2), 'back y', round(head_yb, 2),
        'top', round(head_zt, 2), 'chin z', round(chin_z, 2))

    # --- body copy: arms inflated (sleeves), the rest only slightly (covered by the proxies) ---
    off = 1.6 + 0.8 * armw
    co = bco + bnrm * off[:, None]
    for side, sx in (('l', 1), ('r', -1)):
        pts = np.array([H['upperarm_' + side], H['lowerarm_' + side], H['hand_' + side]])
        m = (armw > 0.05) & (handw < 0.5) & (np.sign(bco[:, 0]) == sx)
        q, tp = closest_on_polyline(co[m], pts)
        u = co[m] - q
        u /= np.maximum(np.linalg.norm(u, axis=1), 1e-6)[:, None]
        extra = 0.9 + 0.8 * np.clip(tp - 0.8, 0, 1)
        co[m] += u * (extra * armw[m])[:, None]

    # --- torso loft from convex hulls ---------------------------------------------------------
    tmask = (armw < 0.25) & (handw < 0.02) & (headw < 0.25) & (np.abs(bco[:, 0]) < 28)
    z_lo = z_hem - 8.0
    z_chest = H['spine_04'][2] + 9.0
    z_top_l = H['spine_05'][2] + 9.0
    zs = np.arange(z_lo, z_top_l + 0.01, 1.5)
    NBT = 72
    ang = np.linspace(-np.pi, np.pi, NBT, endpoint=False)
    c2 = np.array([0.0, yc])
    Rz = np.zeros((len(zs), NBT))
    for k, z in enumerate(zs):
        P = bco[tmask & (np.abs(bco[:, 2] - z) < 1.2)][:, :2]
        if len(P) < 8:
            Rz[k] = Rz[k - 1] if k else 8.0
            continue
        P = np.concatenate([P, P * np.array([-1.0, 1.0])])     # left/right symmetric
        hull = convex_hull_2d(P)
        Rz[k] = hull_radii(hull, c2, ang)
    kc = int(np.searchsorted(zs, z_chest))
    cm = np.maximum.accumulate(Rz[:kc + 1][::-1], axis=0)[::-1]   # max over [z, z_chest]
    fwd = -np.sin(ang)                                            # +1 front (-Y), -1 back
    fac = np.where(fwd >= -0.3, 1.0, 1.0 - 0.4 * ((-fwd - 0.3) / 0.7))
    Rh = Rz.copy()
    Rh[:kc + 1] = Rz[:kc + 1] + fac[None, :] * (cm - Rz[:kc + 1])
    offs = 2.9 + 1.7 * np.abs(np.sin(ang))
    taper = 1 - smoothstep(z_chest + 3.0, z_top_l, zs)
    Rf = Rh + 1.2 + (offs[None, :] - 1.2) * taper[:, None]
    for _ in range(6):
        Rf = (np.roll(Rf, 1, 1) + 2 * Rf + np.roll(Rf, -1, 1)) / 4
    for _ in range(4):
        Rp = np.concatenate([Rf[:1], Rf, Rf[-1:]])
        Rf = (Rp[:-2] + 2 * Rp[1:-1] + Rp[2:]) / 4
    torso_rings = [(float(z), c2[0], c2[1], Rf[k], ang) for k, z in enumerate(zs)]

    # --- hood proxies -------------------------------------------------------------------------
    hcy = 0.5 * (head_yf + head_yb)
    cy_e = hcy + 0.6
    cz_e = head_zt - 12.5
    rx_e = head_hw + 4.2
    ryb_e = (head_yb - cy_e) + 6.0              # ~6 cm of volume behind the skull
    rzt_e = (head_zt - cz_e) + 5.4              # ~5.4 cm above the scalp
    y_rim = head_yf - 2.8                       # rim plane, forward of the face
    open_hw = 9.2
    dd = math.sqrt(1 - (open_hw / rx_e) ** 2)
    ryf_e = (cy_e - y_rim) / dd
    z_open_bot = chin_z - 0.6
    rzb_e = (cz_e - z_open_bot) / math.sqrt(1 - dd ** 2)
    z_shl = H['spine_05'][2] + 2.0
    peak = np.array([0.0, 0.55, 0.83])
    peak /= np.linalg.norm(peak)
    hood_info = {'y_rim': y_rim, 'head_yf': head_yf, 'chin_z': chin_z, 'cz': cz_e}

    def hoodie_extras(bm):
        add_loft_rings(bm, torso_rings)
        add_egg(bm, (0.0, cy_e, cz_e), rx_e, ryf_e, ryb_e, rzt_e, rzb_e, peak, 0.09)
        add_loft2(bm, [(cz_e, cy_e + 0.5, rx_e * 0.92, (cy_e + 0.5) - (head_yf + 4.0), ryb_e * 0.9),
                       (chin_z, cy_e + 1.0, rx_e + 0.6, (cy_e + 1.0) - (head_yf - 1.6), ryb_e * 0.95),
                       (z_shl, cy_e + 1.5, 19.5, (cy_e + 1.5) - (head_yf - 1.4), ryb_e * 0.95 + 1.0)])

    me_h = voxel_shell('SKM_Understudy_Hoodie', co, src.data, hoodie_extras, VOXEL)
    bm = bmesh.new(); bm.from_mesh(me_h)
    iso_cut(bm, lambda c: c[:, 2] - z_hem)
    cuff_back = 0.6
    wrist = {}
    for side, sx in (('l', 1), ('r', -1)):
        d = H['hand_' + side] - H['lowerarm_' + side]
        d /= np.linalg.norm(d)
        pw = H['hand_' + side] - d * cuff_back
        wrist[side] = (pw, d)
        iso_cut(bm, lambda c, pw=pw, d=d: -((c - pw) @ d), region=lambda c, sx=sx: c[:, 0] * sx > 28)
    # face opening: vertical plane in front of the face
    iso_cut(bm, lambda c: c[:, 1] - y_rim,
            region=lambda c: (c[:, 2] > z_open_bot - 4.0) & (np.abs(c[:, 0]) < 20) & (c[:, 1] < y_rim + 4.0))
    ncomp = keep_largest_component(bm)
    bm.to_mesh(me_h); bm.free()
    log('hoodie shell: components before cleanup', ncomp, 'verts', len(me_h.vertices), 'faces', len(me_h.polygons))

    co = get_co(me_h)
    E = get_edges(me_h)
    bE = boundary_edges(me_h)
    bnd = boundary_verts(me_h)
    n = len(co)
    cut_vals = np.stack([np.abs(co[:, 2] - z_hem),
                         np.where(co[:, 0] > 0, np.abs((co - wrist['l'][0]) @ wrist['l'][1]), 1e9),
                         np.where(co[:, 0] < 0, np.abs((co - wrist['r'][0]) @ wrist['r'][1]), 1e9),
                         np.where(co[:, 2] > z_open_bot - 5.0, np.abs(co[:, 1] - y_rim), 1e9)], 1)
    blabel = np.argmin(cut_vals, axis=1)

    def proj_hoodie(ids, P):
        P = P.copy()
        lab = blabel[ids]
        P[lab == 0, 2] = z_hem
        for side, k in (('l', 1), ('r', 2)):
            pw, d = wrist[side]
            mm = lab == k
            P[mm] -= ((P[mm] - pw) @ d)[:, None] * d[None, :]
        P[lab == 3, 1] = y_rim
        return P

    co = smooth_boundary(co, bE, proj_hoodie, iters=14)
    # relax the slivers the oblique rim cut leaves in the hood surface
    rim0 = np.nonzero(bnd & (blabel == 3))[0]
    if len(rim0):
        kd0 = KDTree(len(rim0))
        for k, i in enumerate(rim0):
            kd0.insert(Vector(co[i]), k)
        kd0.balance()
        dr0 = np.array([kd0.find(Vector(c))[2] for c in co])
        co = taubin(co, E, 25, mask=(~bnd).astype(float) * np.clip(1.2 - dr0 / 6.0, 0, 1))
    hood_zone = smoothstep(z_open_bot - 8.0, z_open_bot, co[:, 2])
    smask = (~bnd).astype(float) * (1.0 - 0.5 * hood_zone)
    co = taubin(co, E, 40, mask=smask)
    co, nm1 = enforce_clearance(co, body_bvh, 1.6)
    co = taubin(co, E, 8, mask=smask)
    co, _ = enforce_clearance(co, body_bvh, 1.6)
    loc, nrm, dist, inside = nearest_info(co, body_bvh)
    thick = np.zeros(n)

    # wrist cuffs: tight band + blousing above it
    for side, sx in (('l', 1), ('r', -1)):
        pw, d = wrist[side]
        t = -((co - pw) @ d)
        axis_pt = pw[None, :] - t[:, None] * d[None, :]
        radial = co - axis_pt
        rr = np.linalg.norm(radial, axis=1)
        m = (co[:, 0] * sx > 28) & (t > -0.5) & (t < 20) & (rr < 16)
        u = radial / np.maximum(rr, 1e-6)[:, None]
        L = 5.5
        wb = 1 - smoothstep(L - 0.8, L + 1.2, t)
        tight = np.maximum(dist - 1.0, 0) * wb
        groove = 0.28 * np.exp(-((t - L) / 0.7) ** 2)
        blouse = 1.0 * np.sin(np.pi * np.clip((t - L - 0.6) / 10.0, 0, 1))
        newr = rr - tight - groove + blouse
        co[m] = axis_pt[m] + u[m] * newr[m, None]
        thick[m] = np.maximum(thick[m], wb[m])

    # hem band: gathers the loose body onto the hips over ~10 cm
    t = co[:, 2] - z_hem
    px, py = co[:, 0], co[:, 1] - yc
    rr = np.hypot(px, py)
    u = np.stack([px / np.maximum(rr, 1e-6), py / np.maximum(rr, 1e-6), np.zeros(n)], 1)
    m = (t < 20) & (np.abs(co[:, 0]) < 32)
    L = 6.0
    wb = 1 - smoothstep(L - 0.8, L + 1.2, t)
    wtight = 1 - smoothstep(L - 1.0, L + 9.0, t)
    target = np.maximum(3.0, 0.62 * dist)
    tight = np.maximum(dist - target, 0) * wtight
    groove = 0.22 * np.exp(-((t - L) / 0.7) ** 2)
    co[m] += u[m] * (-tight - groove)[m, None]
    thick[m] = np.maximum(thick[m], wb[m])

    # kangaroo pocket bulge on the belly
    zp0, zp1 = z_hem + 6.6, z_hem + 26.0
    hw = 16.0 - 3.5 * np.clip((co[:, 2] - zp0) / (zp1 - zp0), 0, 1)
    front = py < -4.0
    edge = np.minimum.reduce([hw - np.abs(co[:, 0]), co[:, 2] - zp0, zp1 - co[:, 2]])
    wpk = smoothstep(0.0, 1.8, edge) * front
    co += u * (1.0 * wpk)[:, None]

    # thicker rim band around the face opening
    rim_idx = np.nonzero(bnd & (blabel == 3))[0]
    if len(rim_idx):
        kd = KDTree(len(rim_idx))
        for k, i in enumerate(rim_idx):
            kd.insert(Vector(co[i]), k)
        kd.balance()
        dr = np.array([kd.find(Vector(c))[2] for c in co])
        thick = np.maximum(thick, np.clip(1 - dr / 3.0, 0, 1))
    else:
        log('WARNING: no hood rim vertices found')

    keep_band = thick * (co[:, 2] < z_open_bot - 6.0)     # cuffs / hem keep their shape, the rim gets smoothed
    co = taubin(co, E, 6, mask=(~bnd).astype(float) * (1 - 0.7 * keep_band))
    co, nm2 = enforce_clearance(co, body_bvh, 1.4)
    # soft folds at the inner elbows
    set_co(me_h, co)
    nr = get_normals(me_h)
    for side, sx in (('l', 1), ('r', -1)):
        el = H['lowerarm_' + side]
        a_dir = H['hand_' + side] - H['upperarm_' + side]
        a_dir /= np.linalg.norm(a_dir)
        inner = np.array([-sx * 0.35, -1.0, 0.0])
        inner -= (inner @ a_dir) * a_dir
        inner /= np.linalg.norm(inner)
        co = add_folds(co, nr, el, a_dir, inner, 7.5, 0.38, 3.8, mask=(co[:, 0] * sx > 25).astype(float))
    bids = np.nonzero(bnd)[0]
    co[bids] = proj_hoodie(bids, co[bids])
    set_co(me_h, co)
    log('hoodie clearance fixes', nm1, nm2)

    hoodie = bpy.data.objects.new('SKM_Understudy_Hoodie', me_h)
    sc.collection.objects.link(hoodie)
    hoodie.parent = arm
    me_h.materials.append(mats['MI_QH_Hoodie'])
    for p in me_h.polygons:
        p.use_smooth = True

    # =========================================================================================
    # TRACKPANTS
    # =========================================================================================
    legw = np.clip(thighw + calfw + footw, 0, 1)
    off = 2.0 + 0.35 * thighw + 1.0 * calfw
    co = bco + bnrm * off[:, None]
    # shins: fall straight from the knee / calf instead of following the ankle
    for side, sx in (('l', 1), ('r', -1)):
        knee, ank = H['calf_' + side], H['foot_' + side]
        m = (np.sign(bco[:, 0]) == sx) & (calfw > 0.3) & (bco[:, 2] < knee[2] + 2) & (bco[:, 2] > z_cuff - 4)
        idx = np.nonzero(m)[0]
        tz = co[idx, 2]
        f = np.clip((tz - ank[2]) / (knee[2] - ank[2]), 0, 1)
        ax_pt = ank[None, :] + f[:, None] * (knee - ank)[None, :]
        rel = co[idx] - ax_pt
        rel[:, 2] = 0
        r = np.linalg.norm(rel, axis=1)
        th = np.arctan2(rel[:, 1], rel[:, 0])
        nb = 36
        bins = ((th + math.pi) / (2 * math.pi) * nb).astype(int) % nb
        z0 = z_cuff - 4
        nz = int(knee[2] + 2 - z0) + 2
        zi = np.clip(np.round(tz - z0).astype(int), 0, nz - 1)
        Rg = np.zeros((nb, nz))
        np.maximum.at(Rg, (bins, zi), r)
        Rc = np.maximum.accumulate(Rg[:, ::-1], axis=1)[:, ::-1]
        Rc = (np.roll(Rc, 1, 0) + 2 * Rc + np.roll(Rc, -1, 0)) / 4
        push = np.clip(Rc[bins, zi] - r, 0, 2.2) * smoothstep(knee[2], knee[2] - 10, tz)
        co[idx] += (rel / np.maximum(r, 1e-6)[:, None]) * push[:, None]

    me_p = voxel_shell('SKM_Understudy_Trackpants', co, src.data, None, VOXEL)
    bm = bmesh.new(); bm.from_mesh(me_p)
    iso_cut(bm, lambda c: z_waist - c[:, 2])
    iso_cut(bm, lambda c: c[:, 2] - z_cuff, region=lambda c: c[:, 2] < 45)
    ncomp = keep_largest_component(bm)
    bm.to_mesh(me_p); bm.free()
    log('trackpants shell: components before cleanup', ncomp, 'verts', len(me_p.vertices))

    co = get_co(me_p)
    E = get_edges(me_p)
    bE = boundary_edges(me_p)
    bnd = boundary_verts(me_p)
    n = len(co)
    plabel = (np.abs(co[:, 2] - z_cuff) < np.abs(co[:, 2] - z_waist)).astype(int)   # 0 waist, 1 cuff

    def proj_pants(ids, P):
        P = P.copy()
        P[:, 2] = np.where(plabel[ids] == 1, z_cuff, z_waist)
        return P

    co = smooth_boundary(co, bE, proj_pants, iters=14)
    # crotch / seat: the body there is deleted, so smooth harder and allow a closer fit
    z_crotch = float(H['thigh_l'][2] - 10.0)
    crotch_w = ((1 - smoothstep(6.0, 11.0, np.abs(co[:, 0]))) *
                smoothstep(z_crotch - 14.0, z_crotch - 4.0, co[:, 2]))
    dmin_p = 1.9 - 0.9 * crotch_w
    co = taubin(co, E, 24, mask=(~bnd).astype(float))
    co = taubin(co, E, 35, mask=(~bnd).astype(float) * crotch_w)
    co, nm1 = enforce_clearance(co, body_bvh, dmin_p)
    co = taubin(co, E, 5, mask=(~bnd).astype(float))
    co, _ = enforce_clearance(co, body_bvh, dmin_p)
    loc, nrm, dist, inside = nearest_info(co, body_bvh)
    thick = np.zeros(n)
    for side, sx in (('l', 1), ('r', -1)):
        knee, ank = H['calf_' + side], H['foot_' + side]
        d = (knee - ank) / np.linalg.norm(knee - ank)
        pc = ank + d * ((z_cuff - ank[2]) / d[2])
        L = 4.5

        def leg_axis_at(z):   # point on the (slightly tilted) leg line at height z
            return ank[None, :] + ((z - ank[2]) / d[2])[:, None] * d[None, :]

        # leg profile over the band height (max radius per angle) -> the cuff is a clean tube
        bm_ = (np.sign(bco[:, 0]) == sx) & ((calfw + footw) > 0.3) & (bco[:, 2] > z_cuff - 1.0) & (bco[:, 2] < z_cuff + L + 1.0)
        rb = bco[bm_] - leg_axis_at(bco[bm_, 2])
        nbin = 24
        thb = np.arctan2(rb[:, 1], rb[:, 0])
        bi = ((thb + math.pi) / (2 * math.pi) * nbin).astype(int) % nbin
        prof = np.zeros(nbin)
        np.maximum.at(prof, bi, np.linalg.norm(rb, axis=1))
        for _ in range(3):
            prof = np.where(prof == 0, np.maximum(np.roll(prof, 1), np.roll(prof, -1)), prof)
        prof = (np.roll(prof, 1) + 2 * prof + np.roll(prof, -1)) / 4
        t = co[:, 2] - z_cuff          # the cut is horizontal, so measure the band vertically
        axis_pt = leg_axis_at(co[:, 2])
        radial = co - axis_pt
        rr = np.linalg.norm(radial, axis=1)
        m = (np.sign(co[:, 0]) == sx) & (t > -0.5) & (t < 22) & (rr < 20)
        u = radial / np.maximum(rr, 1e-6)[:, None]
        thv = np.arctan2(radial[:, 1], radial[:, 0])
        fb = (thv + math.pi) / (2 * math.pi) * nbin - 0.5
        i0 = np.floor(fb).astype(int) % nbin
        fr = fb - np.floor(fb)
        target = (1 - fr) * prof[i0] + fr * prof[(i0 + 1) % nbin] + 1.5
        wb = 1 - smoothstep(L - 0.7, L + 1.5, t)
        groove = 0.3 * np.exp(-((t - L) / 0.7) ** 2)
        env = np.sin(np.pi * np.clip((t - L - 0.5) / 13.0, 0, 1))
        blouse = 1.2 * env + 0.35 * env * np.sin(2 * np.pi * (t - L - 0.5) / 4.3)
        newr = rr + (target - rr) * wb - groove + blouse
        co[m] = axis_pt[m] + u[m] * newr[m, None]
        thick[m] = np.maximum(thick[m], wb[m])
    # elastic waistband
    t = z_waist - co[:, 2]
    px, py = co[:, 0], co[:, 1] - yc
    rr = np.hypot(px, py)
    u = np.stack([px / np.maximum(rr, 1e-6), py / np.maximum(rr, 1e-6), np.zeros(n)], 1)
    m = t < 8
    wb = 1 - smoothstep(3.5, 5.0, t)
    co[m] -= u[m] * (np.maximum(dist - 1.0, 0) * 0.7 * wb)[m, None]
    thick = np.maximum(thick, wb * m)
    # hidden under the hoodie: keep the trackpants snug so the hoodie hem can sit over them
    wu = smoothstep(z_hem - 5.0, z_hem + 1.5, co[:, 2])
    tow = (loc - co) / np.maximum(dist, 1e-6)[:, None]
    co += tow * (np.maximum(dist - 1.1, 0) * 0.85 * wu)[:, None]
    co = taubin(co, E, 3, mask=(~bnd).astype(float) * (1 - 0.7 * thick))
    co, nm2 = enforce_clearance(co, body_bvh, np.minimum(1.2, dmin_p))
    # soft folds behind the knees
    set_co(me_p, co)
    nr = get_normals(me_p)
    for side, sx in (('l', 1), ('r', -1)):
        kn = H['calf_' + side]
        a_dir = H['foot_' + side] - H['thigh_' + side]
        a_dir /= np.linalg.norm(a_dir)
        back = np.array([0.0, 1.0, 0.0])
        back -= (back @ a_dir) * a_dir
        back /= np.linalg.norm(back)
        co = add_folds(co, nr, kn + a_dir * 1.5, a_dir, back, 8.0, 0.38, 3.8,
                       mask=(np.sign(co[:, 0]) == sx).astype(float))
    bids = np.nonzero(bnd)[0]
    co[bids] = proj_pants(bids, co[bids])
    set_co(me_p, co)
    log('trackpants clearance fixes', nm1, nm2)
    pants = bpy.data.objects.new('SKM_Understudy_Trackpants', me_p)
    sc.collection.objects.link(pants)
    pants.parent = arm
    me_p.materials.append(mats['MI_QH_Trackpants'])
    for p in me_p.polygons:
        p.use_smooth = True

    # the hoodie must stay outside the trackpants where they overlap (hem .. pants waist),
    # with room for both solidify thicknesses
    pants_bvh = bvh_from(me_p)
    hco = get_co(me_h)
    hE = get_edges(me_h)
    hbnd = boundary_verts(me_h)
    zone = (hco[:, 2] < z_waist + 1.0) & (np.abs(hco[:, 0]) < 32)
    nfix_total = 0
    for _ in range(3):
        hco, nfix = enforce_clearance(hco, pants_bvh, 1.6, mask=zone)
        nfix_total += nfix
        zm = zone.astype(float) * (~hbnd)
        hco = taubin(hco, hE, 2, mask=zm)
    hco, nfix = enforce_clearance(hco, pants_bvh, 1.5, mask=zone)
    hids = np.nonzero(hbnd)[0]
    hco[hids] = proj_hoodie(hids, hco[hids])
    set_co(me_h, hco)
    log('hoodie pushed outside trackpants: vertex fixes', nfix_total + nfix)

    # =========================================================================================
    # SOCKS: soft sock feet (smoothed voxel shell -> no hard sole edge) + ribbed cuff band
    # =========================================================================================
    me_s = voxel_shell('SKM_Understudy_Socks', bco + bnrm * 0.3, src.data, None, SOCK_VOXEL)
    bm = bmesh.new(); bm.from_mesh(me_s)
    iso_cut(bm, lambda c: (z_band_lo + 1.2) - c[:, 2])
    comp, ncs = mesh_components_faces(bm)
    sizes = np.bincount(np.array(list(comp.values())), minlength=ncs)
    kill = [f for f, c in comp.items() if sizes[c] < 200]
    if kill:
        bmesh.ops.delete(bm, geom=kill, context='FACES')
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bm.to_mesh(me_s); bm.free()
    co = get_co(me_s)
    E = get_edges(me_s)
    bnd = boundary_verts(me_s)
    co = taubin(co, E, 25, mask=(~bnd).astype(float))
    zmin_s = co[:, 2].min()
    lift = co[:, 2] < 0.8                      # sole back onto z=0, keeping the rounded edge
    co[lift, 2] = 0.8 * (co[lift, 2] - zmin_s) / (0.8 - zmin_s)
    set_co(me_s, co)
    bm = bmesh.new(); bm.from_mesh(me_s)
    NBR, NRIB = 96, 30
    thr = np.linspace(-np.pi, np.pi, NBR, endpoint=False)
    zr = np.arange(z_band_lo, z_sock + 0.01, 0.45)
    for side, sx in (('l', 1), ('r', -1)):
        ank, knee = H['foot_' + side], H['calf_' + side]
        dl = (knee - ank) / np.linalg.norm(knee - ank)
        aps = [ank + dl * ((z - ank[2]) / dl[2]) for z in zr]
        prof_all = np.zeros((len(zr), NBR))
        for j, z in enumerate(zr):
            sel = (np.sign(bco[:, 0]) == sx) & ((calfw + footw) > 0.3) & (np.abs(bco[:, 2] - z) < 1.0)
            rel = bco[sel] - aps[j]
            nb = 32
            bi = ((np.arctan2(rel[:, 1], rel[:, 0]) + np.pi) / (2 * np.pi) * nb).astype(int) % nb
            prof = np.zeros(nb)
            np.maximum.at(prof, bi, np.hypot(rel[:, 0], rel[:, 1]))
            for _ in range(4):
                prof = np.where(prof == 0, np.maximum(np.roll(prof, 1), np.roll(prof, -1)), prof)
            for _ in range(2):
                prof = (np.roll(prof, 1) + 2 * prof + np.roll(prof, -1)) / 4
            fb = (thr + np.pi) / (2 * np.pi) * nb - 0.5
            i0 = np.floor(fb).astype(int) % nb
            fr = fb - np.floor(fb)
            prof_all[j] = (1 - fr) * prof[i0] + fr * prof[(i0 + 1) % nb]
        for _ in range(3):
            Pp = np.concatenate([prof_all[:1], prof_all, prof_all[-1:]])
            prof_all = (Pp[:-2] + 2 * Pp[1:-1] + Pp[2:]) / 4
        loops = []
        for j, z in enumerate(zr):
            if j == 0:
                rad = prof_all[j] + 0.05                     # tucked inside the sock foot
            else:
                rad = prof_all[j] + 0.5 + 0.11 * np.sin(NRIB * thr)
            ap = aps[j]
            loops.append([bm.verts.new((ap[0] + r * math.cos(a), ap[1] + r * math.sin(a), z))
                          for r, a in zip(rad, thr)])
        for j in range(len(loops) - 1):
            A, B = loops[j], loops[j + 1]
            for k in range(NBR):
                bm.faces.new((A[k], A[(k + 1) % NBR], B[(k + 1) % NBR], B[k]))
    bm.to_mesh(me_s); bm.free()
    socks = bpy.data.objects.new('SKM_Understudy_Socks', me_s)
    sc.collection.objects.link(socks)
    socks.parent = arm
    me_s.materials.append(mats['MI_QH_Socks'])
    for p in me_s.polygons:
        p.use_smooth = True
    add_simple_uv(me_s)
    log('socks: verts', len(me_s.vertices), 'faces', len(me_s.polygons))

    # =========================================================================================
    # skinning: Data Transfer (nearest face interpolated) + smoothing, then solidify
    # =========================================================================================
    for obj in (hoodie, pants, socks):
        mdt = obj.modifiers.new('DT', 'DATA_TRANSFER')
        mdt.object = src
        mdt.use_vert_data = True
        mdt.data_types_verts = {'VGROUP_WEIGHTS'}
        mdt.vert_mapping = 'POLYINTERP_NEAREST'
        mdt.layers_vgroup_select_src = 'ALL'
        mdt.layers_vgroup_select_dst = 'NAME'
        mdt.mix_mode = 'REPLACE'
        mdt.mix_factor = 1.0
        set_active(obj)
        with bpy.context.temp_override(object=obj, active_object=obj, selected_objects=[obj]):
            bpy.ops.object.datalayout_transfer(modifier='DT')
        apply_modifier(obj, 'DT')
        names, W = weights_matrix(obj)
        E = get_edges(obj.data)
        if obj is hoodie:
            # the hem should ride on the hips, not swing with the thighs
            pel = names.index('pelvis') if 'pelvis' in names else None
            for j, nm in enumerate(names):
                if nm.startswith('thigh') and pel is not None:
                    moved = W[:, j] * 0.7
                    W[:, j] -= moved
                    W[:, pel] += moved
            # the loose torso and the hood drape must not follow the arms (nearest faces can be on
            # the arm for verts several cm off the body): fade arm influence out inside the torso
            hc = get_co(obj.data)
            zone = (1 - smoothstep(18.0, 25.0, np.abs(hc[:, 0]))) * (hc[:, 2] > z_hem - 1.0)
            armcols = [j for j, nm in enumerate(names)
                       if nm.startswith(('upperarm', 'lowerarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb'))]
            W[:, armcols] *= (1 - zone)[:, None]
            empty = W.sum(1) < 1e-6
            if empty.any() and 'spine_04' in names:
                W[empty, names.index('spine_04')] = 1.0
        iters = 3 if obj is socks else 10
        W = smooth_weights(W, E, len(obj.data.vertices), iters=iters, a=0.5)
        W = limit_normalize(W, 8)
        set_weights(obj, names, W)
        am = obj.modifiers.new('Armature', 'ARMATURE')
        am.object = arm
        am.use_vertex_groups = True
        am.use_bone_envelopes = False
    if args.debug:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(args.tmp, 'understudy_presolidify.blend'), copy=True)
    # thickness groups were computed above per garment; rebuild them from geometry tags
    for obj, zone_fn in ((hoodie, 'hoodie'), (pants, 'pants')):
        co = get_co(obj.data)
        bnd = boundary_verts(obj.data)
        kd = KDTree(int(bnd.sum()))
        for k, i in enumerate(np.nonzero(bnd)[0]):
            kd.insert(Vector(co[i]), int(i))
        kd.balance()
        dmin = np.array([kd.find(Vector(c))[2] for c in co])
        band_len = 5.5 if zone_fn == 'hoodie' else 4.5
        w = 1 - smoothstep(band_len - 1.0, band_len + 0.5, dmin)
        g = obj.vertex_groups.new(name='_thick')
        for i in np.nonzero(w > 0.01)[0].tolist():
            g.add([i], float(w[i]), 'REPLACE')
        so = obj.modifiers.new('Solidify', 'SOLIDIFY')
        so.thickness = BAND_THICK
        so.offset = -1.0
        so.use_rim = True
        so.use_even_offset = True
        so.use_quality_normals = True
        so.vertex_group = '_thick'
        so.thickness_vertex_group = SHELL_THICK / BAND_THICK
        # tag the rim faces through a temporary slot so they can be flat-shaded afterwards
        # (smooth rim faces bend the outer shell's normals near the open edges -> light streaks)
        obj.data.materials.append(obj.data.materials[0])
        so.material_offset_rim = 1
        # solidify must run before the armature modifier when applied
        bpy.context.view_layer.objects.active = obj
        with bpy.context.temp_override(object=obj, active_object=obj):
            bpy.ops.object.modifier_move_to_index(modifier='Solidify', index=0)
        apply_modifier(obj, 'Solidify')
        obj.vertex_groups.remove(obj.vertex_groups['_thick'])
        add_simple_uv(obj.data)
        for p in obj.data.polygons:
            p.use_smooth = p.material_index == 0
            p.material_index = 0
        obj.data.materials.pop(index=1)

    # =========================================================================================
    # body: delete faces hidden under clothing, socks / skin slots
    # =========================================================================================
    def garment_bvh_and_openings(obj):
        me = obj.data
        co = get_co(me)
        bvh = bvh_from(me, co)
        bnd = boundary_verts(me)
        return bvh, co[bnd]

    # openings of the single-layer shells (before solidify the boundary is the opening; after solidify
    # the rim faces close it, so use edges where the shell thickness wraps: approximate with original cuts)
    openings = {
        'hoodie': [lambda c: np.abs(c[:, 2] - z_hem),
                   lambda c: np.where(c[:, 0] > 0, np.abs((c - wrist['l'][0]) @ wrist['l'][1]), 1e9),
                   lambda c: np.where(c[:, 0] < 0, np.abs((c - wrist['r'][0]) @ wrist['r'][1]), 1e9),
                   lambda c: np.where((c[:, 1] < hb[1]) & (c[:, 2] > z_open_bot - 8), 0.0, 1e9)],
        'pants': [lambda c: np.abs(z_waist - c[:, 2]), lambda c: np.abs(c[:, 2] - z_cuff)],
    }
    me_b = body.data
    vco = get_co(me_b)
    vno = get_normals(me_b)
    nv = len(vco)
    delete_v = np.zeros(nv, bool)
    hit_any = np.zeros(nv, bool)
    for obj, key in ((hoodie, 'hoodie'), (pants, 'pants')):
        bvh = bvh_from(obj.data)
        hit = np.zeros(nv, bool)
        for i in range(nv):
            o = Vector(vco[i] + vno[i] * 0.05)
            r = bvh.ray_cast(o, Vector(vno[i]), 25.0)
            hit[i] = r[0] is not None
        dopen = np.min(np.stack([f(vco) for f in openings[key]]), axis=0)
        delete_v |= hit & (dopen > 4.5)
        hit_any |= hit
    protect = (headw > 0.2) | (neckw > 0.2) | (handw > 0.05)
    delete_v &= ~protect
    # the original mannequin feet / ankles are replaced by the sock geometry
    delete_v |= ((calfw + footw) > 0.2) & (vco[:, 2] < z_sock - 0.3) & ~protect
    bm = bmesh.new(); bm.from_mesh(me_b)
    bm.verts.ensure_lookup_table()
    oid = bm.verts.layers.int.new('oid')
    for v in bm.verts:
        v[oid] = v.index
    kill = [f for f in bm.faces if all(delete_v[v.index] for v in f.verts)]
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    # leftover body islands that sit entirely under the clothing
    comp, ncomp = mesh_components_faces(bm)
    groups = {}
    for f, c in comp.items():
        groups.setdefault(c, []).append(f)
    kill2 = []
    for c, fs in groups.items():
        vs = {v[oid] for f in fs for v in f.verts}
        vi = np.fromiter(vs, int)
        if not protect[vi].any() and hit_any[vi].mean() > 0.5:
            kill2.extend(fs)
    if kill2:
        bmesh.ops.delete(bm, geom=kill2, context='FACES')
    log('body: removed hidden islands faces', len(kill2))
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bm.verts.layers.int.remove(oid)
    bm.to_mesh(me_b); bm.free()
    log('body: deleted covered faces', len(kill), 'remaining faces', len(me_b.polygons))
    me_b.materials.clear()
    me_b.materials.append(mats['MI_QH_Skin'])
    me_b.materials.append(mats['MI_QH_Socks'])
    vco = get_co(me_b)
    for p in me_b.polygons:
        zs = [vco[i][2] for i in p.vertices]
        p.material_index = 1 if max(zs) < z_sock else 0
    # sock geometry joins the body object (slot MI_QH_Socks)
    set_active(body)
    socks.select_set(True)
    with bpy.context.temp_override(active_object=body, object=body, selected_objects=[body, socks],
                                   selected_editable_objects=[body, socks]):
        bpy.ops.object.join()
    log('body + socks: faces', len(body.data.polygons), 'slots', [m.name for m in body.data.materials])

    # =========================================================================================
    # final height correction (uniform about the origin -> feet stay on z=0, root at origin)
    # =========================================================================================
    meshes = [body, hoodie, pants]

    def bounds():
        allco = np.concatenate([get_co(o.data) for o in meshes])
        return allco[:, 2].min(), allco[:, 2].max()

    zmin, zmax = bounds()
    Hc = zmax - zmin
    f = TARGET_H / Hc
    log('dressed height before correction', round(Hc, 3), 'correction', round(f, 5))
    if abs(Hc - TARGET_H) > 0.05:
        set_active(arm)
        bpy.ops.object.mode_set(mode='EDIT')
        for b in arm.data.edit_bones:
            b.head = b.head * f
            b.tail = b.tail * f
        bpy.ops.object.mode_set(mode='OBJECT')
        for o in meshes:
            set_co(o.data, get_co(o.data) * f)
        uni_heads = {k: v * f for k, v in uni_heads.items()}
        s *= f
    zmin, zmax = bounds()
    R['uniform_scale_vs_manny'] = round(s, 5)
    R['total_height_cm'] = round(float(zmax - zmin), 3)
    R['mesh_lowest_z_cm'] = round(float(zmin), 3)
    R['mesh_highest_z_cm'] = round(float(zmax), 3)
    bco_f = get_co(body.data)
    bz = bco_f[:, 2]
    R['body_top_z_cm'] = round(float(bz.max()), 3)
    # hood rim vs face: the rim is the vertical plane y = y_rim; the face must sit behind it
    def _hood_back_y():
        hc = get_co(hoodie.data)
        return hc[hc[:, 2] > (head_zt - 15.0) * (s / s_first), 1].max()

    sf = s / s_first
    rim_y = y_rim * sf
    face_sel = (bz > chin_z * sf - 1.0) & (np.abs(bco_f[:, 0]) < 12.0)
    face_front_y = float(bco_f[face_sel, 1].min())
    R['hood'] = {'rim_plane_y_cm': round(rim_y, 3), 'face_front_y_cm (nose/brow/chin)': round(face_front_y, 3),
                 'face_recess_behind_rim_cm': round(face_front_y - rim_y, 3),
                 'volume_above_scalp_cm': round(float(zmax - bz.max()), 2),
                 'volume_behind_skull_cm': round(float(_hood_back_y() - head_yb * sf), 2)}
    log('hood:', R['hood'])
    H = bone_heads(arm)
    # the head bone joint sits at the skull base; also report the Blender tail z and the highest joint
    R['armature_highest_joint_z_cm'] = round(float(max(v[2] for v in H.values())), 3)
    R['armature_head_bone_head_z_cm'] = round(float(H['head'][2]), 3)
    R['armature_head_bone_tail_z_cm'] = round(float((arm.matrix_world @ arm.data.bones['head'].tail_local)[2]), 3)
    R['root_bone_head'] = [round(float(x), 4) for x in H['root']]
    ar = {}
    for side in 'lr':
        L_new = float(np.linalg.norm(H['hand_' + side] - H['upperarm_' + side]))
        L_uni = float(np.linalg.norm(uni_heads['hand_' + side] - uni_heads['upperarm_' + side]))
        ar[side] = {'shoulder_to_wrist_cm': round(L_new, 3), 'uniform_scaled_manny_cm': round(L_uni, 3),
                    'ratio': round(L_new / L_uni, 4)}
    R['arm_length'] = ar
    log('final: height', R['total_height_cm'], 'arm ratios', ar['l']['ratio'], ar['r']['ratio'], 'scale', R['uniform_scale_vs_manny'])

    # =========================================================================================
    # checks on the build scene and cleanup
    # =========================================================================================
    bone_names = {b.name: (b.parent.name if b.parent else None) for b in arm.data.bones}
    R['build_bone_count'] = len(bone_names)
    R['build_hierarchy_matches_input'] = (bone_names == orig_parent) if root_name == 'root' else None
    if args.debug:
        debug_renders(args, sc, arm, meshes, hood_info, H)
    bpy.data.objects.remove(src)
    for m in list(bpy.data.meshes):
        if m.users == 0:
            bpy.data.meshes.remove(m)
    # stats
    objs = {}
    for o in meshes:
        me = o.data
        tris = sum(len(p.vertices) - 2 for p in me.polygons)
        slots = {}
        for p in me.polygons:
            nm = me.materials[p.material_index].name
            slots[nm] = slots.get(nm, 0) + 1
        objs[o.name] = {'vertices': len(me.vertices), 'faces': len(me.polygons), 'triangles': tris,
                        'material_slots': [m.name for m in me.materials], 'faces_per_slot': slots,
                        'vertex_groups': len(o.vertex_groups),
                        'max_influences': int(max((len(v.groups) for v in me.vertices), default=0))}
    R['objects'] = objs
    R['armature_object'] = arm.name
    # unreferenced vertex groups (must all be bones)
    bn = set(bone_names)
    for o in meshes:
        bad = [g.name for g in o.vertex_groups if g.name not in bn]
        if bad:
            log('WARNING non-bone vertex groups on', o.name, bad)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(args.tmp, 'understudy_build.blend'))
    log('build time', round(time.time() - t0, 1), 's')
    return orig_parent


def debug_renders(args, sc, arm, meshes, hood_info, H):
    setup_render(sc)
    d = args.tmp
    for v in ('front', 'side', 'back', 'threeq'):
        render_view(sc, meshes, os.path.join(d, 'dbg_' + v + '.png'), v)
    hz = H['head'][2] + 4
    render_view(sc, meshes, os.path.join(d, 'dbg_head_front.png'), 'front', res=(800, 800), zoom=((0, 0, hz), 45))
    render_view(sc, meshes, os.path.join(d, 'dbg_head_threeq.png'), 'threeq', res=(800, 800), zoom=((0, 0, hz), 45))
    render_view(sc, meshes, os.path.join(d, 'dbg_head_side.png'), 'side', res=(800, 800), zoom=((0, 0, hz), 45))
    # stress pose
    stress_pose(arm, H)
    for v in ('front', 'side', 'threeq', 'back'):
        render_view(sc, meshes, os.path.join(d, 'dbg_stress_' + v + '.png'), v)
    set_active(arm)
    bpy.ops.object.mode_set(mode='POSE')
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix()
    bpy.ops.object.mode_set(mode='OBJECT')


def rotate_bone_world(arm, name, axis, deg):
    pb = arm.pose.bones[name]
    h = Vector(pb.matrix.translation)
    Rm = Matrix.Rotation(math.radians(deg), 4, axis)
    pb.matrix = Matrix.Translation(h) @ Rm @ Matrix.Translation(-h) @ pb.matrix
    bpy.context.view_layer.update()


def stress_pose(arm, H):
    set_active(arm)
    bpy.ops.object.mode_set(mode='POSE')
    rotate_bone_world(arm, 'upperarm_l', 'Y', 32)
    rotate_bone_world(arm, 'upperarm_r', 'Y', -20)
    rotate_bone_world(arm, 'upperarm_r', 'X', -50)
    rotate_bone_world(arm, 'lowerarm_l', 'X', -80)
    rotate_bone_world(arm, 'lowerarm_r', 'X', -70)
    rotate_bone_world(arm, 'hand_l', 'X', -40)
    rotate_bone_world(arm, 'thigh_l', 'X', -55)
    rotate_bone_world(arm, 'calf_l', 'X', 95)
    rotate_bone_world(arm, 'thigh_r', 'X', 20)
    rotate_bone_world(arm, 'calf_r', 'X', 35)
    rotate_bone_world(arm, 'foot_r', 'X', -25)
    rotate_bone_world(arm, 'spine_03', 'Z', 20)
    rotate_bone_world(arm, 'head', 'Z', 45)
    rotate_bone_world(arm, 'neck_01', 'X', 15)
    bpy.ops.object.mode_set(mode='OBJECT')


# ----------------------------------------------------------------------------------------------
# export / verify / previews
# ----------------------------------------------------------------------------------------------
def export_fbx(path, R):
    kw = dict(filepath=path, use_selection=False, use_visible=False, use_active_collection=False,
              object_types={'ARMATURE', 'MESH'}, global_scale=1.0, apply_unit_scale=True,
              apply_scale_options='FBX_SCALE_UNITS', use_space_transform=True, bake_space_transform=False,
              axis_forward=EXPORT_AXIS_FORWARD, axis_up=EXPORT_AXIS_UP,
              use_mesh_modifiers=False, mesh_smooth_type='FACE', use_subsurf=False, use_mesh_edges=False,
              use_tspace=False, use_triangles=False, use_custom_props=False, add_leaf_bones=False,
              primary_bone_axis='Y', secondary_bone_axis='X', use_armature_deform_only=False,
              armature_nodetype='NULL', bake_anim=False, path_mode='AUTO', embed_textures=False,
              batch_mode='OFF', colors_type='SRGB')
    props = bpy.ops.export_scene.fbx.get_rna_type().properties.keys()
    kw = {k: v for k, v in kw.items() if k in props}
    bpy.ops.export_scene.fbx(**kw)
    R['export_settings'] = {k: (sorted(v) if isinstance(v, set) else v) for k, v in kw.items() if k != 'filepath'}
    R['fbx_size_mb'] = round(os.path.getsize(path) / 1e6, 2)
    log('exported', path, R['fbx_size_mb'], 'MB')


def fbx_header(path):
    sys.path.insert(0, os.path.join(os.path.dirname(bpy.app.binary_path), '%d.%d' % bpy.app.version[:2], 'scripts', 'addons_core'))
    from io_scene_fbx import parse_fbx
    root, ver = parse_fbx.parse(path)
    out = {'version': ver}
    for e in root.elems:
        if e.id == b'GlobalSettings':
            for p in e.elems:
                if p.id == b'Properties70':
                    for pp in p.elems:
                        k = pp.props[0].decode()
                        if k in ('UpAxis', 'UpAxisSign', 'FrontAxis', 'FrontAxisSign', 'CoordAxis', 'CoordAxisSign', 'UnitScaleFactor'):
                            out[k] = pp.props[4]
        if e.id == b'Objects':
            for o in e.elems:
                if o.id == b'Model' and o.props[2] in (b'Null', b'Root'):
                    nm = o.props[1].split(b'\x00')[0].decode()
                    tr = {}
                    for p in o.elems:
                        if p.id == b'Properties70':
                            for pp in p.elems:
                                if pp.props[0] in (b'Lcl Translation', b'Lcl Rotation', b'Lcl Scaling'):
                                    tr[pp.props[0].decode()] = [round(float(x), 5) for x in pp.props[4:]]
                    out.setdefault('null_nodes', {})[nm] = tr
    return out


def import_check(path):
    reset_scene(cm=False)
    bpy.ops.import_scene.fbx(filepath=path, automatic_bone_orientation=False, ignore_leaf_bones=False,
                             primary_bone_axis='Y', secondary_bone_axis='X')
    sc = bpy.context.scene
    arm = next(o for o in sc.objects if o.type == 'ARMATURE')
    meshes = [o for o in sc.objects if o.type == 'MESH']
    hier = {b.name: (b.parent.name if b.parent else None) for b in arm.data.bones}
    mw = arm.matrix_world
    rot = {b.name: (mw.to_3x3().normalized() @ b.matrix_local.to_3x3()).normalized() for b in arm.data.bones}
    heads = {b.name: np.array(mw @ b.head_local) for b in arm.data.bones}
    if 'root' not in hier:   # Unreal's FBX: the Root node became the armature object
        for k, v in list(hier.items()):
            if v is None:
                hier[k] = 'root'
        hier['root'] = None
        rot['root'] = mw.to_3x3().normalized()
        heads['root'] = np.array(mw.translation)
    P = np.concatenate([np.array([o.matrix_world @ v.co for v in o.data.vertices]) for o in meshes])
    fwd = heads['ball_l'] - heads['foot_l']
    fwd[2] = 0
    fwd /= np.linalg.norm(fwd)
    up = heads['head'] - heads['pelvis']
    up /= np.linalg.norm(up)
    face_axis = 'Y-' if fwd[1] < -0.7 else 'Y+' if fwd[1] > 0.7 else 'X?'
    info = {'armature_object': arm.name, 'bones': len(hier), 'hier': hier, 'rot': rot, 'heads': heads,
            'height_cm': float((P[:, 2].max() - P[:, 2].min()) * 100.0), 'forward': fwd.round(3).tolist(),
            'up': up.round(3).tolist(), 'facing_blender': face_axis,
            'meshes': sorted(o.name for o in meshes),
            'materials': sorted({m.name for o in meshes for m in o.data.materials if m})}
    return info


def verify(args, out_fbx, R, orig_parent):
    manny = os.path.join(args.src, 'SKM_Manny_Simple.fbx')
    A = import_check(manny)
    B = import_check(out_fbx)
    same_names = set(A['hier']) == set(B['hier'])
    same_parents = same_names and all(A['hier'][k] == B['hier'][k] for k in A['hier'])
    maxang = 0.0
    worst = None
    for k in A['rot']:
        if k in B['rot']:
            d = (A['rot'][k].transposed() @ B['rot'][k]).to_quaternion()
            ang = math.degrees(2 * math.acos(min(1.0, abs(d.w))))
            if ang > maxang:
                maxang, worst = ang, k
    ratios = []
    for k in ('head', 'foot_l', 'thigh_r', 'spine_05', 'clavicle_l', 'ball_r'):
        a, b = np.linalg.norm(A['heads'][k]), np.linalg.norm(B['heads'][k])
        ratios.append(round(float(b / a), 5))
    hA, hB = fbx_header(manny), fbx_header(out_fbx)
    axis_keys = ('UpAxis', 'UpAxisSign', 'FrontAxis', 'FrontAxisSign', 'CoordAxis', 'CoordAxisSign', 'UnitScaleFactor')
    V = {
        'input_fbx_bone_count': A['bones'], 'output_fbx_bone_count': B['bones'],
        'bone_names_match': same_names, 'bone_parents_match': same_parents,
        'missing_in_output': sorted(set(A['hier']) - set(B['hier'])),
        'extra_in_output': sorted(set(B['hier']) - set(A['hier'])),
        'max_bone_rest_orientation_diff_deg': round(maxang, 4), 'worst_bone': worst,
        'bone_position_scale_ratios_sample': ratios,
        'reimported_height_cm': round(B['height_cm'], 3), 'manny_reimported_height_cm': round(A['height_cm'], 3),
        'forward_manny_blender': A['forward'], 'forward_output_blender': B['forward'],
        'up_manny_blender': A['up'], 'up_output_blender': B['up'],
        'facing_matches': A['facing_blender'] == B['facing_blender'] and np.dot(A['forward'], B['forward']) > 0.99,
        'up_matches': np.dot(A['up'], B['up']) > 0.99,
        'output_armature_object_name': B['armature_object'],
        'output_meshes': B['meshes'], 'output_materials': B['materials'],
        'fbx_axis_header_manny': {k: hA.get(k) for k in axis_keys},
        'fbx_axis_header_output': {k: hB.get(k) for k in axis_keys},
        'fbx_axis_header_identical': all(abs(float(hA.get(k)) - float(hB.get(k))) < 1e-6 for k in axis_keys),
        'output_null_nodes': hB.get('null_nodes'),
    }
    V['facing_matches'] = bool(V['facing_matches'])
    V['up_matches'] = bool(V['up_matches'])
    R['verification'] = V
    log('verify:', json.dumps({k: v for k, v in V.items() if k not in ('output_null_nodes',)}, default=str))
    return B


def retarget_idle_frame(arm_dst, arm_src, frame):
    """pose arm_dst like arm_src at frame by matching armature-space bone rotations (same rest
    orientations), keeping arm_dst's own proportions; pelvis offset scaled by the height ratio."""
    sc = bpy.context.scene
    sc.frame_set(frame)
    bpy.context.view_layer.update()
    src_rot = {pb.name: pb.matrix.to_3x3().normalized() for pb in arm_src.pose.bones}
    src_rest = {b.name: b.matrix_local.copy() for b in arm_src.data.bones}
    src_pos = {pb.name: pb.matrix.translation.copy() for pb in arm_src.pose.bones}
    ratio = arm_dst.data.bones['head'].head_local.length / max(1e-6, arm_src.data.bones['head'].head_local.length)
    Q = {}
    for b in arm_dst.data.bones:   # parents come before children
        pb = arm_dst.pose.bones[b.name]
        Rb = b.matrix_local
        if b.parent is None:
            Qp = Matrix()
            rel = Rb
        else:
            Qp = Q[b.parent.name]
            rel = b.parent.matrix_local.inverted() @ Rb
        if b.name in src_rot:
            want = src_rot[b.name]
        else:
            want = (Qp.to_3x3() @ rel.to_3x3()).normalized()
        base = Qp @ rel
        if b.name == 'pelvis' and 'pelvis' in src_pos:
            off = (src_pos['pelvis'] - src_rest['pelvis'].translation) * ratio
            loc = base.translation + off
        else:
            loc = base.translation
        Qb = Matrix.Translation(loc) @ want.to_4x4()
        Q[b.name] = Qb
        pb.matrix_basis = base.inverted() @ Qb
    bpy.context.view_layer.update()


def previews(args, R):
    out = os.path.join(args.out, 'preview')
    os.makedirs(out, exist_ok=True)
    sc = bpy.context.scene
    arm = next(o for o in sc.objects if o.type == 'ARMATURE')
    meshes = [o for o in sc.objects if o.type == 'MESH']
    for o in meshes:
        for m in o.data.materials:
            if m and m.name.split('.')[0] in SLOT_COLORS:
                c = SLOT_COLORS[m.name.split('.')[0]]
                m.diffuse_color = (c, c, c, 1)
    setup_render(sc)
    files = []
    for v, nm in (('front', 'front'), ('side', 'side'), ('back', 'back'), ('threeq', 'three_quarter')):
        p = os.path.join(out, 'understudy_rest_%s.png' % nm)
        render_view(sc, meshes, p, v)
        files.append(p)
    # close views of the head in the hood
    hb_w = arm.matrix_world @ arm.data.bones['head'].head_local
    hsize = 0.58 * (arm.matrix_world.to_scale()[0] * 100.0) if arm.matrix_world.to_scale()[0] < 0.1 else 58.0
    for v, nm in (('front', 'head_front'), ('side', 'head_side'), ('threeq', 'head_three_quarter')):
        p = os.path.join(out, 'understudy_%s.png' % nm)
        cy_off = -0.06 * hsize if v == 'side' else 0.0
        render_view(sc, meshes, p, v, res=(1000, 1000),
                    zoom=((hb_w.x, hb_w.y + cy_off, hb_w.z + hsize * 0.12), hsize))
        files.append(p)
    # idle
    idle_path = os.path.join(args.src, 'MM_Idle.fbx')
    idle_ok = False
    try:
        before = set(sc.objects)
        bpy.ops.import_scene.fbx(filepath=idle_path, automatic_bone_orientation=False, ignore_leaf_bones=False,
                                 primary_bone_axis='Y', secondary_bone_axis='X', use_anim=True)
        new = [o for o in sc.objects if o not in before]
        src_arm = next(o for o in new if o.type == 'ARMATURE')
        for o in new:
            o.hide_render = True
        act = src_arm.animation_data.action if src_arm.animation_data else None
        fr = act.frame_range if act else (1, 1)
        frame = int(round(fr[0] + 0.35 * (fr[1] - fr[0])))
        set_active(arm)
        bpy.ops.object.mode_set(mode='POSE')
        retarget_idle_frame(arm, src_arm, frame)
        bpy.ops.object.mode_set(mode='OBJECT')
        for v, nm in (('threeq', 'three_quarter'), ('front', 'front'), ('side', 'side')):
            p = os.path.join(out, 'understudy_idle_%s.png' % nm)
            render_view(sc, meshes, p, v)
            files.append(p)
        idle_ok = True
        R['idle_preview'] = {'action': act.name if act else None, 'frame': frame, 'frame_range': list(fr)}
        for o in new:
            bpy.data.objects.remove(o)
    except Exception as e:
        log('idle preview failed:', repr(e))
        traceback.print_exc()
        R['idle_preview'] = {'error': repr(e)}
    R['previews'] = files
    return idle_ok


def main():
    args = parse_args()
    os.makedirs(args.tmp, exist_ok=True)
    os.makedirs(args.out, exist_ok=True)
    R = {'tool': 'build_creature.py (Blender %s)' % bpy.app.version_string,
         'source_fbx': os.path.join(args.src, 'SKM_Manny_Simple.fbx')}
    orig_parent = build(args, R)
    out_fbx = os.path.join(args.out, 'SKM_Understudy.fbx')
    export_fbx(out_fbx, R)
    verify(args, out_fbx, R, orig_parent)
    if not args.no_preview:
        previews(args, R)
    # json report
    V = R['verification']
    rep = {
        'asset': 'SKM_Understudy',
        'fbx': out_fbx,
        'total_height_cm': R['total_height_cm'],
        'reimported_height_cm': V['reimported_height_cm'],
        'mesh_lowest_z_cm': R['mesh_lowest_z_cm'],
        'mesh_highest_z_cm': R['mesh_highest_z_cm'],
        'body_top_z_cm (scalp, under hood)': R['body_top_z_cm'],
        'armature_height_cm': {'head_bone_joint_z': R['armature_head_bone_head_z_cm'],
                               'highest_joint_z': R['armature_highest_joint_z_cm'],
                               'note': 'Unreal joints have no length; the head joint sits at the skull base. '
                                       'Scalp (body top) is body_top_z_cm, hood top is mesh_highest_z_cm.'},
        'uniform_scale_vs_manny': R['uniform_scale_vs_manny'],
        'arm_length_shoulder_to_wrist': R['arm_length'],
        'arm_ratio_vs_uniform_scaled_manny': round((R['arm_length']['l']['ratio'] + R['arm_length']['r']['ratio']) / 2, 4),
        'bones': {'count_output': V['output_fbx_bone_count'], 'count_input_fbx': V['input_fbx_bone_count'],
                  'names_match_input': 'yes' if V['bone_names_match'] else 'no',
                  'parents_match_input': 'yes' if V['bone_parents_match'] else 'no',
                  'max_rest_orientation_diff_deg': V['max_bone_rest_orientation_diff_deg'],
                  'root_bone_head': R['root_bone_head']},
        'objects': R['objects'],
        'armature_object': R['armature_object'],
        'material_slots': sorted({s for o in R['objects'].values() for s in o['material_slots']}),
        'faces_per_material_slot': {},
        'totals': {'vertices': sum(o['vertices'] for o in R['objects'].values()),
                   'triangles': sum(o['triangles'] for o in R['objects'].values())},
        'export_axis_settings': R['export_settings'],
        'fbx_size_mb': R['fbx_size_mb'],
        'verification': {k: v for k, v in V.items()},
        'landmarks_cm': R['landmarks_cm'],
        'hood': R.get('hood'),
        'idle_preview': R.get('idle_preview'),
        'previews': R.get('previews'),
        'known_issues': [
            'Bone count: SKM_Manny_Simple.fbx contains 89 bones (88 LimbNodes + the Root node "root"), not 161. '
            'The 161 in manny_bones.json are the SK_Mannequin skeleton asset, which adds 72 corrective/helper bones '
            '(e.g. upperarm_bicep_l, thigh_fwd_l, wrist_inner_l, weapon_l) that the Simple mesh does not have. '
            'The output keeps exactly the input FBX skeleton (89 bones, same names, parents and rest orientations); no bones were invented.',
            'Blender\'s FBX importer turns Unreal\'s FBX "Root" node into the armature object, so the script re-creates "root" as a real bone '
            '(origin, identity orientation) and re-parents pelvis, ik_foot_root, ik_hand_root, interaction and center_of_mass to it; '
            'the armature object is named "Armature" so Unreal skips it.',
            'ignore_leaf_bones=True would drop real Manny leaf bones (head, ball_l/r, finger _03 bones, ik bones), so import and export both keep leaf bones '
            '(import ignore_leaf_bones=False, export add_leaf_bones=False).',
            'FBX UnitScaleFactor is written as 0.99999998 (float32 rounding of scene unit scale 0.01 x 100); it is centimetres, identical in practice to Unreal\'s 1.0.',
            'The 6 % arm lengthening is a uniform pose scale on upperarm_l/r, so forearms and hands are also 6 % thicker/bigger. ik_hand_gun/ik_hand_r/ik_hand_l were '
            'moved onto the new hand positions (orientation unchanged), as they sit on the hands in Manny.',
            'Body faces fully covered by the clothing are deleted (not just hidden), and the mannequin feet are replaced by the sock geometry, '
            'so the body is not usable undressed.',
            'Hoodie cuffs/hem and trackpant cuffs/waistband are smooth thicker bands with a groove line (no modelled ribs); the sock cuff band has '
            'modelled vertical ribs (30 around, 0.11 cm deep), which may shimmer slightly at a distance.',
            'The hoodie torso is deliberately loose (about 3 cm at the sides, 4.6 cm front/back, more at the belly). With the arms hanging straight '
            'down, the sleeves can pass slightly into the hoodie sides at the armpits (no cloth simulation). Arm weights are faded out inside the torso '
            'and hood drape so the loose body does not follow the arms.',
            'The hood front is a vertical rim plane in front of the face (see hood.face_recess_behind_rim_cm), so the side silhouette of the hood front is straight.',
            'No cloth simulation: in extreme poses (deep squats, arms raised overhead) the shells can self-intersect at armpits, elbows and crotch. '
            'A stress pose (95-degree knee, 80-degree elbows, 45-degree head turn) showed no tearing or spikes.',
            'Manny\'s mechanical face and neck panel lines remain visible inside the hood opening (the body mesh is unchanged there).',
            'The sock soles are flattened onto z = 0 with a rounded edge; the root bone is exactly at the origin.',
            'The idle preview is posed by matching MM_Idle bone rotations frame-for-frame (preview only, not exported).',
        ],
        'log': LOG,
    }
    for o in R['objects'].values():
        for k, v in o['faces_per_slot'].items():
            rep['faces_per_material_slot'][k] = rep['faces_per_material_slot'].get(k, 0) + v
    with open(os.path.join(args.out, 'creature-report.json'), 'w') as f:
        json.dump(rep, f, indent=2, default=str)
    log('report written')


if __name__ == '__main__':
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.exit(1)
