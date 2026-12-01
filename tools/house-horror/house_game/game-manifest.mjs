#!/usr/bin/env node
/* game-manifest.mjs — a copy of tools/house-horror-plan/board.mjs, extended for the game (QuietHours M1 "House").

     node game-manifest.mjs <path/to/building.json> <path/to/content.js> <outDir>
     -> <outDir>/game-manifest.json  (the single source of truth for gameplay and for joinery placement)

   board.mjs's analysis (opening table, room graph, sight lines, reach, zones) is kept as it was; the game part is
   added below it: game wall thicknesses, rooms with game inner bounds + director groups + graph node ids, every
   opening with its game class and joinery spec (hinge / swing / tracks / pockets / sections / sashes), the graph with
   lengths and sound hints, hide spots, sight + climbs, nav test points.

   Frames: plan metres, x = east, z = SOUTH-positive (building.json's [x, z]).
   UE (used for every "ue" value): UE cm = (100 x, 100 z, 100 height). Blender: (x, -z, height) m.
   Privacy: the building's title, notes and geo position are never written (only a derived compass for facing).
   Nothing in the source folders is written. */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [src, contentPath, outDir] = process.argv.slice(2);
if (!src || !contentPath || !outDir) { console.error('usage: node game-manifest.mjs <building.json> <content.js> <outDir>'); process.exit(2); }
const B = JSON.parse(fs.readFileSync(src, 'utf8'));
const CONTENT = await import(pathToFileURL(path.resolve(contentPath)).href);
const r3 = (v) => Math.round(v * 1000) / 1000;
const P3 = (p) => [r3(p[0]), r3(p[1])];
const issues = [];

// ── geometry helpers ────────────────────────────────────────────────────────
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
const len = (v) => Math.hypot(v[0], v[1]);
const signedArea = (poly) => { let s = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const area = (poly) => Math.abs(signedArea(poly));
function pip(p, poly) { // point in polygon (ray cast)
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function segDist(p, a, b) {
  const ab = sub(b, a), t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / (ab[0] ** 2 + ab[1] ** 2 || 1)));
  return [len(sub(p, add(a, ab, t))), t];
}
function segIntersect(p1, p2, q1, q2) { // returns t along p1->p2 or null
  const r = sub(p2, p1), s = sub(q2, q1), den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-12) return null;
  const qp = sub(q1, p1);
  const t = (qp[0] * s[1] - qp[1] * s[0]) / den, u = (qp[0] * r[1] - qp[1] * r[0]) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}
const bbox = (pts) => { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); return { min: [r3(Math.min(...xs)), r3(Math.min(...ys))], max: [r3(Math.max(...xs)), r3(Math.max(...ys))] }; };

// compass: plan vector -> true bearing (CONTRACTS 6.2: e = x cos t - z sin t, n = -x sin t - z cos t)
const T = ((B.geo?.north ?? 0) * Math.PI) / 180;
function bearingOf(v) {
  const e = v[0] * Math.cos(T) - v[1] * Math.sin(T), n = -v[0] * Math.sin(T) - v[1] * Math.cos(T);
  return ((Math.atan2(e, n) * 180) / Math.PI + 360) % 360;
}
const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const compass16 = (deg) => COMPASS[Math.round(deg / 22.5) % 16];
function planSide(v) { // which plan side a normal points to
  if (Math.abs(v[0]) >= Math.abs(v[1])) return v[0] > 0 ? 'plan-east' : 'plan-west';
  return v[1] > 0 ? 'plan-south' : 'plan-north';
}
const FACADE = { 'plan-north': 'back (rear yard)', 'plan-south': 'front (street)', 'plan-east': 'east (alfresco / courtyard / boundary)', 'plan-west': 'west (side alley)' };

// ── levels, walls, rooms ────────────────────────────────────────────────────
const levels = B.levels.map((l) => ({ ...l, nodeMap: Object.fromEntries(l.nodes.map((n) => [n.id, n.at])) }));
const levelById = Object.fromEntries(levels.map((l) => [l.id, l]));
const rooms = B.rooms.map((r) => {
  const lv = levelById[r.level];
  const poly = r.outline.map((id) => lv.nodeMap[id]);
  if (poly.some((p) => !p)) issues.push(`room ${r.id}: outline references a missing node`);
  return { ...r, poly };
});
const roomById = Object.fromEntries(rooms.map((r) => [r.id, r]));
const isOutdoor = (rid) => rid && roomById[rid]?.kind === 'outdoor';
const isVoid = (rid) => rid && roomById[rid]?.kind === 'void';
function roomAt(levelId, p) {
  return rooms.find((r) => r.level === levelId && pip(p, r.poly))?.id ?? null;
}

// outside zones (ground plane) for the creature / director: a point outside the house -> a named yard
function outsideZone(p, levelId = 'ground') {
  const below = rooms.find((r) => r.level === 'ground' && r.kind !== 'outdoor' && pip(p, r.poly));
  if (levelId !== 'ground' && below) return `roof over ${below.id}`;
  if (p[1] < 0.829) return 'back-yard';
  if (p[1] >= 28.7) return 'front';
  if (p[0] < 0.315) return 'west-alley';
  if (p[0] > 5.2) return 'east-yard';
  return 'unknown';
}
const walls = [];
const wallById = {};
for (const lv of levels) {
  for (const w of lv.walls) {
    const pa = lv.nodeMap[w.a], pb = lv.nodeMap[w.b];
    const d0 = sub(pb, pa), L = len(d0), d = [d0[0] / L, d0[1] / L];
    const left = [d[1], -d[0]]; // building_io: looking a->b, left = [d.z, -d.x]
    const t = w.thickness ?? (w.exterior ? 0.25 : 0.1);
    const mid = add(pa, d0, 0.5);
    const probe = (k) => roomAt(lv.id, add(mid, left, k * (t / 2 + 0.15)));
    const roomsLR = { left: probe(1), right: probe(-1) };
    const outsideLeft = !roomsLR.left || isOutdoor(roomsLR.left);
    const outsideRight = !roomsLR.right || isOutdoor(roomsLR.right);
    const H = w.height ?? lv.height;
    const kind = /pier/.test(w.id) ? 'pier' : H < lv.height - 0.01 ? 'low' : 'full';
    const rec = { id: w.id, level: lv.id, a: pa, b: pb, nodes: [w.a, w.b], length: L, dir: d, left, thickness: t, height: H, kind,
      envelope: !!w.exterior, rooms: roomsLR, outsideLeft, outsideRight, exterior: !!w.exterior || outsideLeft || outsideRight };
    walls.push(rec);
    wallById[w.id] = rec;
  }
}

// rooms close? every outline vertex is a node (checked) and polygon is simple-ish: check area > 0.5 and no self-crossing
for (const r of rooms) {
  const n = r.poly.length;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    const t = segIntersect(r.poly[i], r.poly[(i + 1) % n], r.poly[j], r.poly[(j + 1) % n]);
    if (t !== null && t > 1e-6 && t < 1 - 1e-6) issues.push(`room ${r.id}: outline self-crosses (edges ${i}, ${j})`);
  }
  if (area(r.poly) < 0.5) issues.push(`room ${r.id}: area ${area(r.poly)}`);
}

// room edges: wall or open, and what is on the other side
function roomEdges(r) {
  const lv = levelById[r.level];
  const n = r.outline.length, sgn = Math.sign(signedArea(r.poly));
  const out = [];
  for (let i = 0; i < n; i++) {
    const ia = r.outline[i], ib = r.outline[(i + 1) % n];
    const a = lv.nodeMap[ia], b = lv.nodeMap[ib];
    const w = walls.find((x) => x.level === r.level && ((x.nodes[0] === ia && x.nodes[1] === ib) || (x.nodes[0] === ib && x.nodes[1] === ia)));
    const d0 = sub(b, a), L = len(d0);
    // outward normal: for a positive (counter-clockwise in x/y-up maths) polygon, outward = [dy, -dx]; our y is plan z
    const outN = sgn > 0 ? [d0[1] / L, -d0[0] / L] : [-d0[1] / L, d0[0] / L];
    const mid = add(a, d0, 0.5);
    const beyond = roomAt(r.level, add(mid, outN, (w ? w.thickness / 2 : 0) + 0.15));
    out.push({ from: ia, to: ib, a, b, length: L, wall: w?.id ?? null, beyond, outN });
  }
  return out;
}

// ── openings ────────────────────────────────────────────────────────────────
// What the plan JPEGs call each opening (A.04 / A.05 labels), for gameplay classes the data's `type` can't carry.
const PLAN_LABEL = {
  'mp-stacker': 'SPEC x 5810 stacker door, recessed sill', 'mp-slider': '28x2410 SD (sliding door)', 'mp-pass': '970 C/S (cavity sliding door)',
  'pass-sd1': '28x4810 SD (sliding door)', 'pass-sd2': '28x4810 SD (sliding door)', 'b3-win': '25x2010 window', 'bath-win': '15x1510 OBS window',
  'pdr1-win': '14x610 A OBS (awning, obscure)', 'ldry-door': '850 glazed door', 'b2-win': '28x2010 window', 'entry-door': '1200 glazed entry door',
  'entry-side': 'glazed sidelight (fixed)', 'garage-side': '850 glazed door', 'garage-door': 'sectional garage door (motorised)', 'garage-pdoor': '820 door',
  'store-door': '820 door', 'fam-stacker': 'SPEC x 6610 stacker door, recessed sill, low-E', 'fam-court': '28x2010 A (tall awning)', 'hall-court': '13x3010 A (awning)',
  'study-court': '28x2010 A (tall awning)', 'ens-obs1': '17x610 A OBS', 'ens-obs2': '17x1910 A OBS', 'wc-obs': '17x610 A OBS', 'scull-win': '8x2210 F (fixed, splashback)',
  'pdr2-win': '17x610 A OBS', 'void-win': '13x3210 F (fixed)', 'void-front': '24x2050 F (fixed)', 'ms-front': '24xSPEC A (awning)', 'ms-west': '24xSPEC A (awning)',
  'bal-side': 'opening in the balcony east privacy wall (sill 1 m)', 'hall-fam': '2x870 C/S (pair of cavity sliding doors)', 'scull-way': 'open doorway (no door drawn)',
  'dresser-arch': 'open archway to the walk-in robe', 'store-ff-door': 'bi-fold cupboard doors (1.6 m)', 'wc-door': '720 door, lift-off hinges', 'pdr1-door': '820 door, lift-off hinges',
  'pdr2-door': '820 door, lift-off hinges',
};
const GLAZED_DOORS = new Set(['mp-stacker', 'mp-slider', 'pass-sd1', 'pass-sd2', 'fam-stacker']);
const CAVITY_SLIDERS = new Set(['mp-pass', 'hall-fam']);
const GLAZED_SWING = new Set(['ldry-door', 'garage-side', 'entry-door']);

// reach: features / low roofs to climb from (plan frame boxes) for first-floor openings
const canopy = (B.site?.features || []).find((f) => f.id === 'canopy');
const canopyBox = canopy ? { min: [canopy.at[0] - canopy.size[0] / 2, canopy.at[1] - canopy.size[2] / 2], max: [canopy.at[0] + canopy.size[0] / 2, canopy.at[1] + canopy.size[2] / 2], top: (canopy.y ?? 0) + canopy.size[1] } : null;
const lowRoofs = (B.roof?.parts || []).filter((p) => p.level && p.level !== B.roof.level).map((p) => ({ ...bbox(p.outline), level: p.level }));
const inBox = (p, bx) => p[0] >= bx.min[0] - 1e-6 && p[0] <= bx.max[0] + 1e-6 && p[1] >= bx.min[1] - 1e-6 && p[1] <= bx.max[1] + 1e-6;
const stairs = (B.stairs || []).map((s) => {
  const D = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] }[s.dir];
  const r = [-D[1], D[0]], h = s.width / 2;
  const foot = s.start, head = add(s.start, D, s.length);
  const fp = [add(foot, r, -h), add(foot, r, h), add(head, r, h), add(head, r, -h)];
  return { ...s, D, foot, head, footprint: fp };
});
const balcony = rooms.find((r) => r.id === 'balcony');
const lotY1 = Math.max(...B.site.lot.map((p) => p[1])), lotY0 = Math.min(...B.site.lot.map((p) => p[1]));
const trees = B.site.trees || [];

const openings = B.openings.map((o) => {
  const w = wallById[o.wall];
  if (!w) { issues.push(`opening ${o.id}: no wall ${o.wall}`); return null; }
  const lv = levelById[w.level];
  const sill = o.sill ?? (o.type === 'window' ? 0.9 : 0);
  if (o.offset < -1e-6 || o.offset + o.width > w.length + 1e-3) issues.push(`opening ${o.id}: runs off wall ${w.id} (${o.offset}+${o.width} > ${r3(w.length)})`);
  if (sill + o.height > w.height + 1e-3) issues.push(`opening ${o.id}: top ${r3(sill + o.height)} above wall height ${w.height}`);
  const a = add(w.a, w.dir, o.offset), b = add(w.a, w.dir, o.offset + o.width), mid = add(w.a, w.dir, o.offset + o.width / 2);
  // land-on-wall check: distance of span ends to the wall segment
  const [da] = segDist(a, w.a, w.b), [db] = segDist(b, w.a, w.b);
  if (da > 1e-6 || db > 1e-6) issues.push(`opening ${o.id}: not on its wall`);
  const probe = (k) => roomAt(w.level, add(mid, w.left, k * (w.thickness / 2 + 0.15)));
  const L = probe(1), R = probe(-1);
  const outL = !L || isOutdoor(L), outR = !R || isOutdoor(R);
  const exterior = outL || outR;
  let inside, other, outN;
  if (outL && !outR) { inside = R; other = L ?? 'outside'; outN = w.left; }
  else if (outR && !outL) { inside = L; other = R ?? 'outside'; outN = [-w.left[0], -w.left[1]]; }
  else if (outL && outR) { // both faces outside (a balcony wall): the outdoor room is "inside", the bare side is outside
    inside = L ?? R ?? 'outside'; other = L ? (R ?? 'outside') : 'outside'; outN = L ? [-w.left[0], -w.left[1]] : w.left;
  }
  else { inside = L; other = R; outN = null; }
  let facing = null;
  if (outN) { const brg = bearingOf(outN); facing = { planSide: planSide(outN), bearing: Math.round(brg), compass: compass16(brg), facade: FACADE[planSide(outN)] }; }
  // gameplay class
  let cls;
  if (o.type === 'garage') cls = 'garage door';
  else if (CAVITY_SLIDERS.has(o.id)) cls = 'cavity slider (data: opening; plan: 970 / 2x870 C/S sliding door, can be shut)';
  else if (o.type === 'opening') cls = 'cased opening (no door, cannot be shut)';
  else if (o.type === 'door' && o.id === 'store-ff-door') cls = 'cupboard door (bi-fold, hide spot)';
  else if (o.type === 'door') cls = exterior ? (GLAZED_SWING.has(o.id) ? 'exterior door, glazed (lockable, glass breakable)' : 'exterior door (lockable)') : 'internal door (lockable / holdable)';
  else if (GLAZED_DOORS.has(o.id)) cls = 'glazed sliding/stacker door (lockable, breakable, walk-through when open)';
  else cls = 'window (breakable)';
  // reach from outside
  const elevAbs = lv.elevation;
  const sillAbs = elevAbs + sill;
  let reach = null;
  if (exterior && o.type !== 'opening') {
    const outPt = outN ? add(mid, outN, w.thickness / 2 + 0.4) : mid;
    if (w.level === 'ground') reach = sill <= 1.3 ? 'ground: reachable standing outside' : 'ground: high sill, needs a step';
    else if (other === 'balcony') reach = sill <= 1.3 ? 'first: from the balcony (external stair!)' : 'first: balcony clerestory, out of reach';
    else if (canopyBox && inBox(outPt, canopyBox) && sillAbs - canopyBox.top < 1.3) reach = `first: from the porch canopy slab (top ${r3(canopyBox.top)} m, sill ${r3(sillAbs)} m)`;
    else if (lowRoofs.some((rb) => inBox(outPt, rb))) reach = 'first: from the garage low roof strip (east boundary)';
    else reach = sill > 2 ? 'first: clerestory, unreachable without a ladder + roof' : 'first: needs a ladder / climb';
  }
  const zonePt = outN ? add(mid, outN, w.thickness / 2 + 0.4) : null;
  const zone = !exterior ? null : inside === 'balcony' ? outsideZone(zonePt, w.level) : other === 'balcony' ? 'balcony' : other === 'porch' ? 'front' : other === 'alfresco' ? 'east-yard' : outsideZone(zonePt, w.level);
  // distances outside (for the creature). game: the trees are not built, so no tree distances
  const dist = outN ? { toBackFence: r3(mid[1] - lotY0), toStreet: r3(lotY1 - mid[1]) } : null;
  return { id: o.id, type: o.type, level: w.level, wall: w.id, a: P3(a), b: P3(b), mid: P3(mid), width: o.width, height: r3(o.height), sill: r3(sill),
    sillAbs: r3(sillAbs), headAbs: r3(sillAbs + o.height), area: r3(o.width * o.height), exterior, roomA: inside, roomB: other, zone, facing, cls, reach, dist,
    planLabel: PLAN_LABEL[o.id] ?? null, swing: o.swing ?? null, outN, offset: o.offset };
}).filter(Boolean);

// ── room graph ──────────────────────────────────────────────────────────────
const edges = []; // {a, b, via, kind, passable}
for (const o of openings) {
  const kind = o.type === 'window' ? (GLAZED_DOORS.has(o.id) ? 'glazed-door' : 'window') : o.type;
  const b2 = o.roomB === 'outside' ? (o.zone ?? 'outside') : o.roomB;
  edges.push({ a: o.roomA, b: b2, via: o.id, kind, level: o.level, walk: kind !== 'window' && !(o.id === 'bal-side') && !(o.level !== 'ground' && o.roomB === 'outside') });
}
const openEdges = [];
for (const r of rooms) {
  for (const e of roomEdges(r)) {
    if (e.wall) continue;
    const key = [r.id, e.beyond ?? 'outside'].sort().join('|') + `@${e.from}-${e.to}`;
    const mid = add(e.a, sub(e.b, e.a), 0.5);
    const zone = e.beyond ? null : outsideZone(add(mid, e.outN, 0.3), r.level);
    openEdges.push({ room: r.id, beyond: e.beyond ?? zone, outside: !e.beyond, from: e.from, to: e.to, length: r3(e.length), key, level: r.level });
  }
}
// dedupe open edges (shared edges seen from both rooms)
const seenOE = new Set();
for (const oe of openEdges) {
  const k = [oe.room, oe.beyond].sort().join('|') + '@' + [oe.from, oe.to].sort().join('-');
  if (seenOE.has(k)) continue; seenOE.add(k);
  const voidEdge = isVoid(oe.room) || isVoid(oe.beyond);
  const drop = oe.outside && oe.level !== 'ground';
  edges.push({ a: oe.room, b: oe.beyond, via: `open edge ${oe.from}-${oe.to} (${oe.length} m)`, kind: voidEdge ? 'void-edge (look/drop, not walk)' : drop ? 'drop edge (first-floor edge to the yard below)' : 'open', level: roomById[oe.room].level, walk: !voidEdge && !drop });
}
for (const s of stairs) {
  const footRoom = roomAt(s.from, add(s.foot, s.D, -0.3)) ?? outsideZone(add(s.foot, s.D, -0.3));
  const headRoom = roomAt(s.to, add(s.head, s.D, 0.3)) ?? 'outside';
  s.footRoom = footRoom; s.headRoom = headRoom;
  s.footArea = (B.site.areas || []).find((ar) => pip(add(s.foot, s.D, -0.3), ar.outline))?.id ?? null;
  edges.push({ a: footRoom, b: headRoom, via: `stair ${s.id}`, kind: 'stair', level: `${s.from}->${s.to}`, walk: true });
}
// how the yards join each other at ground level (from the site data: fences, the garage on the east boundary)
const ZONE_LINKS = [
  ['back-yard', 'west-alley', 'open: side-west path runs the full west side (fence on the boundary only)'],
  ['back-yard', 'east-yard', 'open: side-east path (x 8.79-10.01, z 0.83-14.49) to the alfresco/courtyard'],
  ['west-alley', 'front', 'OPEN IN DATA: the west fence stops at z 28.8 and no gate is modelled (open question)'],
];
for (const [a, b, why] of ZONE_LINKS) edges.push({ a, b, via: why, kind: 'yard', level: 'ground', walk: true });
const adj = {};
for (const e of edges) {
  if (!e.walk) continue;
  (adj[e.a] ||= []).push({ to: e.b, via: e.via, kind: e.kind });
  (adj[e.b] ||= []).push({ to: e.a, via: e.via, kind: e.kind });
}
const roomTable = rooms.map((r) => {
  const conns = edges.filter((e) => e.a === r.id || e.b === r.id).map((e) => ({ to: e.a === r.id ? e.b : e.a, via: e.via, kind: e.kind, walk: e.walk }));
  const walkIndoor = conns.filter((c) => c.walk);
  const exits = new Set(walkIndoor.map((c) => c.to));
  return { id: r.id, name: r.name, level: r.level, kind: r.kind ?? 'room', area: r3(area(r.poly)), bbox: bbox(r.poly), connections: conns,
    walkExits: [...exits], deadEnd: exits.size <= 1 && !['outdoor', 'void'].includes(r.kind), furnishedInWeb: !!r.spotIds?.length };
});

// cycles: find whether the indoor-only walk graph (no outside, no glazed doors) has cycles; then with glazed doors; then with outside
function hasCycleInfo(filter) {
  const nodes = new Set(), E = [];
  for (const e of edges) if (e.walk && filter(e)) { nodes.add(e.a); nodes.add(e.b); E.push(e); }
  // cyclomatic number per component: E - V + C
  const parent = {}; const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  for (const n of nodes) parent[n] = n;
  const cycleEdges = [];
  for (const e of E) { const ra = find(e.a), rb = find(e.b); if (ra === rb) cycleEdges.push(e.via); else parent[ra] = rb; }
  return { nodes: nodes.size, edges: E.length, independentLoops: cycleEdges.length, closingEdges: cycleEdges };
}
const isRoom = (x) => !!roomById[x];
const indoorOnly = (e) => isRoom(e.a) && isRoom(e.b) && !isOutdoor(e.a) && !isOutdoor(e.b) && e.kind !== 'glazed-door';
const loops = {
  indoorDoorsOnly: hasCycleInfo(indoorOnly),
  withGlazedDoorsAndOutdoorRooms: hasCycleInfo((e) => isRoom(e.a) && isRoom(e.b)),
  withYards: hasCycleInfo(() => true),
  withYardsNoGlazedDoors: hasCycleInfo((e) => e.kind !== 'glazed-door'),
};

// shortest paths (BFS) for a few interesting pairs
function bfs(from, to, filter = () => true) {
  const prev = { [from]: null }, q = [from];
  while (q.length) {
    const u = q.shift();
    if (u === to) break;
    for (const n of adj[u] || []) { if (!filter(n) || n.to in prev) continue; prev[n.to] = { u, via: n.via }; q.push(n.to); }
  }
  if (!(to in prev)) return null;
  const pathOut = []; let c = to;
  while (prev[c]) { pathOut.unshift(`${prev[c].u} -[${prev[c].via}]-> ${c}`); c = prev[c].u; }
  return pathOut;
}
const paths = {
  'front -> upstairs-living (fewest hops, any)': bfs('front', 'upstairs-living'),
  'front -> upstairs-living without the internal stair': bfs('front', 'upstairs-living', (n) => n.via !== 'stair internal'),
  'back-yard -> foyer without the external stair (no glazed doors)': bfs('back-yard', 'foyer', (n) => n.kind !== 'glazed-door' && n.via !== 'stair external'),
  'balcony -> foyer without the internal stair': bfs('balcony', 'foyer', (n) => n.via !== 'stair internal'),
  'east-yard -> front (no west-alley gate)': bfs('east-yard', 'front', (n) => !String(n.via).startsWith('OPEN IN DATA')),
  'garage -> foyer': bfs('garage', 'foyer'),
  'master-bedroom -> front (no glazed doors)': bfs('master-bedroom', 'front', (n) => n.kind !== 'glazed-door'),
  'james-bedroom -> balcony': bfs('james-bedroom', 'balcony'),
  'wc -> passage-ff': bfs('wc', 'passage-ff'),
};

// ── sight lines: foyer floor <-> first-floor landing through the void ───────
const G = levelById.ground, F = levelById.first;
const gCeil = G.elevation + G.height;                  // 2.843
const fFloor = F.elevation, fSlabBot = F.elevation - (F.slab ?? 0.25);
const foyer = roomById.foyer, voidR = roomById['void-entry'], landing = roomById['passage-ff'];
const intStair = stairs.find((s) => s.id === 'internal');
const firstWalls = walls.filter((w) => w.level === 'first');
const groundWalls = walls.filter((w) => w.level === 'ground');
function grid(poly, step, exclude = []) {
  const bb = bbox(poly), pts = [];
  for (let x = bb.min[0] + step / 2; x < bb.max[0]; x += step) for (let y = bb.min[1] + step / 2; y < bb.max[1]; y += step) {
    const p = [x, y];
    if (!pip(p, poly)) continue;
    if (poly.some((_, i) => segDist(p, poly[i], poly[(i + 1) % poly.length])[0] < 0.3)) continue; // keep off walls
    if (exclude.some((ex) => pip(p, ex))) continue;
    pts.push(p);
  }
  return pts;
}
function visible(V, vy, Tt, ty) {
  // segment V(x,z,vy) -> T(x,z,ty); returns true if not blocked
  const N = 60;
  for (let i = 1; i < N; i++) {
    const t = i / N, x = V[0] + (Tt[0] - V[0]) * t, z = V[1] + (Tt[1] - V[1]) * t, y = vy + (ty - vy) * t, p = [x, z];
    if (y < gCeil - 1e-6) { // in the ground-floor storey: must stay in the foyer
      if (!pip(p, foyer.poly)) return false;
    } else if (y <= fFloor + 1e-6) { // crossing the ceiling/slab band: must be in the void
      if (!pip(p, voidR.poly)) return false;
    } else { // first-floor storey: must stay in the void or landing
      if (!pip(p, voidR.poly) && !pip(p, landing.poly)) return false;
    }
  }
  // first-floor walls crossed above the floor (e.g. the 1.1 m low wall f-void-e) and ground walls below the ceiling
  for (const w of [...firstWalls, ...groundWalls]) {
    const t = segIntersect(V, Tt, w.a, w.b);
    if (t === null) continue;
    const y = vy + (ty - vy) * t;
    const base = w.level === 'first' ? fFloor : G.elevation;
    if (y >= base - 1e-6 && y <= base + w.height + 1e-6) return false;
  }
  return true;
}
const footprintStair = intStair.footprint;
const foyerPts = grid(foyer.poly, 0.25, [footprintStair]);
const landingPts = grid(landing.poly, 0.25);
const EYE = 1.6;
const POSTURE = { standingHead: 1.65, chest: 1.25, crouchHead: 1.0 };
const sight = { method: 'grid 0.25 m, eye 1.6 m above the foyer floor; targets on the landing at head 1.65 / chest 1.25 / crouched head 1.0 m; blockers = foyer walls + ground ceiling (2.843) + first-floor slab outside the void + every first-floor wall to its height (f-void-e = 1.1 m). The steel stair (open treads) and the BCA balustrade on the void edge (not in building.json; plan draws one) are treated as see-through.',
  foyerSamples: foyerPts.length, landingSamples: landingPts.length, postures: {} };
for (const [pname, h] of Object.entries(POSTURE)) {
  let seen = 0; const seenNorth = [0, 0], seenEast = [0, 0];
  const hidden = [];
  for (const L of landingPts) {
    let any = false, count = 0;
    for (const V of foyerPts) if (visible(V, G.elevation + EYE, L, F.elevation + h)) { any = true; count++; }
    const north = L[1] < 22.104; // north strip over the foyer's north end vs east strip beside the void
    if (north) { seenNorth[1]++; if (any) seenNorth[0]++; } else { seenEast[1]++; if (any) seenEast[0]++; }
    if (any) seen++; else hidden.push(P3(L));
  }
  sight.postures[pname] = { landingCellsVisibleFromSomewhereInFoyer: `${seen}/${landingPts.length}`, northStrip: `${seenNorth[0]}/${seenNorth[1]}`, eastStrip: `${seenEast[0]}/${seenEast[1]}` };
}
// a few named viewpoints
const named = {
  'inside front door (1.4, 28.2)': [1.4, 28.2], 'foyer centre (1.4, 24.5)': [1.4, 24.5], 'stair foot (3.15, 27.3)': [3.15, 27.3], 'foyer north end under landing (1.8, 21.0)': [1.8, 21.0],
};
const targets = { 'landing at stair head (3.15, 21.6)': [3.15, 21.6], 'landing NW corner by powder room (1.0, 20.8)': [1.0, 20.8], 'east strip by study door (4.6, 23.0)': [4.6, 23.0], 'east strip by master door (4.6, 28.2)': [4.6, 28.2] };
sight.named = {};
for (const [vn, V] of Object.entries(named)) {
  sight.named[vn] = {};
  for (const [tn, Tt] of Object.entries(targets)) {
    sight.named[vn][tn] = Object.fromEntries(Object.entries(POSTURE).map(([pn, h]) => [pn, visible(V, G.elevation + EYE, Tt, F.elevation + h)]));
  }
}

// ── counts ──────────────────────────────────────────────────────────────────
const counts = {};
for (const o of openings) {
  const k = `${o.level}`;
  counts[k] ||= { exterior: {}, internal: {} };
  const bucket = o.exterior ? counts[k].exterior : counts[k].internal;
  bucket[o.type] = (bucket[o.type] || 0) + 1;
}
const facadeTotals = {};
for (const o of openings.filter((x) => x.exterior && x.facing)) {
  const k = `${o.level} ${o.facing.planSide}`;
  facadeTotals[k] ||= { openings: 0, area: 0, groundGlassSill0: 0, ids: [] };
  facadeTotals[k].openings++; facadeTotals[k].area = r3(facadeTotals[k].area + o.area); facadeTotals[k].ids.push(o.id);
  if (o.sill < 0.05 && o.level === 'ground' && o.type !== 'garage') facadeTotals[k].groundGlassSill0 = r3(facadeTotals[k].groundGlassSill0 + o.area);
}

const zoneTotals = {};
for (const o of openings.filter((x) => x.exterior && x.type !== 'opening')) {
  const k = `${o.level} | ${o.zone}`;
  zoneTotals[k] ||= { openings: 0, area: 0, sill0Area: 0, ids: [] };
  zoneTotals[k].openings++; zoneTotals[k].area = r3(zoneTotals[k].area + o.area); zoneTotals[k].ids.push(o.id);
  if (o.sill < 0.05) zoneTotals[k].sill0Area = r3(zoneTotals[k].sill0Area + o.area);
}
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
// GAME EXTENSION (QuietHours M1 "House"). Everything below is new; the board analysis above is board.mjs's own
// (minus its house-board.json / analysis.json outputs, the trees' distances and the meter-box plan mark).
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════
const rulesLog = [];
const rule = (m) => rulesLog.push(m);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const neg = (v) => [-v[0], -v[1]];
const unit = (v) => { const l = len(v) || 1; return [v[0] / l, v[1] / l]; };
const r1 = (v) => Math.round(v * 10) / 10;
const r4 = (v) => Math.round(v * 1e4) / 1e4;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DEG = Math.PI / 180;
const UEpt = (p, h = 0) => [r1(p[0] * 100), r1(p[1] * 100), r1(h * 100)];          // plan [x, z] + height (m) -> UE cm
const UEdir = (v) => [r4(v[0]), r4(v[1]), 0];                                        // plan direction -> UE XY direction
const UEbox = (bb, z0, z1) => ({ min: [r1(bb.min[0] * 100), r1(bb.min[1] * 100), r1(z0 * 100)], max: [r1(bb.max[0] * 100), r1(bb.max[1] * 100), r1(z1 * 100)] });
const edgeOut = (a, b, sign = 1) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [sign * dz / l, -sign * dx / l]; };
function lineIntersect(a1, a2, b1, b2) {
  const d1 = sub(a2, a1), d2 = sub(b2, b1), den = d1[0] * d2[1] - d1[1] * d2[0];
  if (Math.abs(den) < 1e-9 * ((len(d1) * len(d2)) || 1)) return null;
  const t = ((b1[0] - a1[0]) * d2[1] - (b1[1] - a1[1]) * d2[0]) / den;
  return [a1[0] + t * d1[0], a1[1] + t * d1[1]];
}
// polygon2d.inset_edges / inset_polygon (the kit's room_inner_polygon), ported
function insetEdges(pts, dists, sign) {
  const n = pts.length;
  sign ??= signedArea(pts) >= 0 ? 1 : -1;
  const lines = pts.map((a, i) => { const b = pts[(i + 1) % n], o = edgeOut(a, b, sign), d = dists[i] || 0; return [[a[0] - o[0] * d, a[1] - o[1] * d], [b[0] - o[0] * d, b[1] - o[1] * d]]; });
  const corner = (i) => {
    const l1 = lines[(i - 1 + n) % n], l2 = lines[i];
    const hit = lineIntersect(l1[0], l1[1], l2[0], l2[1]);
    const reach = 10 * Math.max(Math.abs(dists[(i - 1 + n) % n] || 0), Math.abs(dists[i] || 0)) + 0.05;
    return hit && len(sub(hit, pts[i])) <= reach ? [hit, hit] : [l1[1], l2[0]];
  };
  const corners = pts.map((_, i) => corner(i));
  return pts.map((_, i) => ({ start: corners[i][1], end: corners[(i + 1) % n][0] }));
}
function insetPolygon(pts, dists, sign) {
  const out = [];
  const push = (p) => { if (!out.length || len(sub(out[out.length - 1], p)) > 1e-6) out.push(p); };
  for (const e of insetEdges(pts, dists, sign)) { push(e.start); push(e.end); }
  if (out.length > 1 && len(sub(out[out.length - 1], out[0])) <= 1e-6) out.pop();
  return out;
}
const distToBoundary = (p, poly) => Math.min(...poly.map((_, i) => segDist(p, poly[i], poly[(i + 1) % poly.length])[0]));
function polyCentroid(pts) {
  const a = signedArea(pts);
  if (Math.abs(a) < 1e-9) return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
  let cx = 0, cz = 0;
  for (let i = 0; i < pts.length; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[(i + 1) % pts.length], f = x1 * z2 - x2 * z1; cx += (x1 + x2) * f; cz += (z1 + z2) * f; }
  return [cx / (6 * a), cz / (6 * a)];
}
// the point farthest from the outline (grid, 5 cm): a room's "interior point" (an L or a corridor's centroid can be outside it)
function interiorPointOf(poly) {
  const bb = bbox(poly), c = polyCentroid(poly);
  let best = null, bd = -1;
  for (let x = bb.min[0] + 0.025; x < bb.max[0]; x += 0.05) for (let z = bb.min[1] + 0.025; z < bb.max[1]; z += 0.05) {
    const p = [x, z];
    if (!pip(p, poly)) continue;
    const d = distToBoundary(p, poly) - 1e-4 * len(sub(p, c));
    if (d > bd) { bd = d; best = p; }
  }
  return best ?? c;
}

// ── game walls: 12 cm minimum ───────────────────────────────────────────────────────────────────────────────
const MIN_T = 0.12;
for (const w of walls) {
  w.dataThickness = w.thickness;
  w.gameThickness = Math.max(MIN_T, w.thickness);
  w.centreShift = 0;
  w.growth = 'none';
  const grow = r4(w.gameThickness - w.dataThickness);
  if (grow <= 0) continue;
  if (w.envelope && w.outsideLeft !== w.outsideRight) {   // building.json's exterior flag (the envelope)
    w.growth = 'inward';
    w.centreShift = r4((w.outsideLeft ? -1 : 1) * grow / 2);
    rule(`wall ${w.id}: exterior, ${w.dataThickness} -> ${MIN_T} m grown INWARD only: its centreline moves ${w.centreShift} m along its left normal (into ${w.outsideLeft ? w.rooms.right : w.rooms.left}); its outside face stays put`);
  } else {
    w.growth = 'symmetric';
    rule(`wall ${w.id}: ${w.dataThickness} -> ${MIN_T} m, grown symmetrically about its centreline`);
  }
}
const inwardWalls = walls.filter((w) => w.growth === 'inward').map((w) => w.id);
if (inwardWalls.join(',') !== 'g-ga-n2w') issues.push(`thin exterior walls grown inward: [${inwardWalls}] (expected only g-ga-n2w)`);
const faceOffset = (w, n) => w.gameThickness / 2 + w.centreShift * dot(w.left, n); // data centreline -> the game face toward n
const gameCentre = (w) => [add(w.a, w.left, w.centreShift), add(w.b, w.left, w.centreShift)];

// ── site heights (the kit's area_tops) and the low roofs ────────────────────────────────────────────────────
const GROUND_Y = -0.13, AREA_RISE = { lawn: 0.015, garden: 0.02, water: 0.02, path: 0.03, paving: 0.03, pool: 0.03, drive: 0.04 }, AREA_STEP = 0.012;
const rectOverlap = (a, b, tol = 0.01) => { const A = bbox(a), Bb = bbox(b); return !(A.max[0] <= Bb.min[0] + tol || Bb.max[0] <= A.min[0] + tol || A.max[1] <= Bb.min[1] + tol || Bb.max[1] <= A.min[1] + tol); };
const siteAreas = [];
for (const a of B.site.areas || []) {
  let top = a.kind === 'deck' ? 0 : GROUND_Y + (AREA_RISE[a.kind] ?? 0.03);
  if (a.kind !== 'deck') for (const p of siteAreas) if (p.top !== 0 && rectOverlap(a.outline, p.outline)) top = Math.max(top, p.top + AREA_STEP);
  siteAreas.push({ id: a.id, kind: a.kind, outline: a.outline, top: r4(top) });
}
function groundAt(p) {
  let best = null;
  for (const a of siteAreas) if (pip(p, a.outline) && (!best || a.top >= best.top)) best = a;
  if (best) return { z: best.top, where: `site:${best.id}` };
  return { z: GROUND_Y, where: pip(p, B.site.lot) ? 'site:lot' : null };
}
const roofOver = B.roof?.overhang ?? 0.4;
const roofParts = (B.roof?.parts || []).map((p) => {
  const lv = levelById[p.level ?? B.roof.level], bb = bbox(p.outline);
  return { ...p, levelId: lv.id, z0: lv.elevation + lv.height, low: p.low ?? B.roof.low, pitch: (p.pitch ?? B.roof.pitch) * DEG, x0: bb.min[0] - roofOver, x1: bb.max[0] + roofOver, q0: bb.min[1] - roofOver, q1: bb.max[1] + roofOver, bb };
});
const skillionAt = (rp, p) => rp.z0 + Math.tan(rp.pitch) * ({ west: p[0] - rp.x0, east: rp.x1 - p[0], north: p[1] - rp.q0, south: rp.q1 - p[1] }[rp.low]);
const lowRoof = roofParts.find((rp) => rp.levelId !== (B.roof.level ?? 'first'));

// ── rooms: game inner outline, interior point, group, graph node ────────────────────────────────────────────
const GROUPS = {
  'james-dungeon': 'gf-living', 'james-bedroom': 'gf-west-bedrooms', 'spare-bedroom': 'gf-west-bedrooms',
  'downstairs-bathroom': 'gf-wet', 'downstairs-toilet': 'gf-wet', laundry: 'gf-wet', 'passage-gf': 'gf-hall', foyer: 'gf-hall',
  'store-gf': 'garage', garage: 'garage', alfresco: 'outside-east', porch: 'outside-front',
  'upstairs-living': 'ff-living', scullery: 'ff-living', balcony: 'outside-balcony',
  'library-hallway': 'ff-hall', pdr2: 'ff-hall', 'passage-ff': 'ff-hall', 'void-entry': 'ff-hall', office: 'ff-office',
  ensuite: 'ff-master', wc: 'ff-master', dresser: 'ff-master', 'master-bedroom': 'ff-master', 'store-ff': 'ff-master',
};
const ZONE_GROUP = { 'back-yard': 'outside-back', 'west-alley': 'outside-west', 'east-yard': 'outside-east', front: 'outside-front' };
const GROUP_NOTES = {
  'gf-living': 'the den (James\' Dungeon): ground-floor living, back of the house, the big stacker and the alfresco slider',
  'gf-west-bedrooms': 'the two west bedrooms off the ground passage (your room, the spare room)',
  'gf-wet': 'ground wet rooms on the west side (bathroom, toilet, laundry with the outside door)',
  'gf-hall': 'the ground passage and the double-height foyer (entry, internal stair)',
  garage: 'garage + its store (roller door, side door)',
  'ff-living': 'upstairs living + scullery (balcony stacker, hi-lites)',
  'ff-hall': 'library hallway, powder room, landing and the void over the foyer',
  'ff-office': 'the office/study off the landing',
  'ff-master': 'master suite: bedroom, dresser (walk-in robe), ensuite, WC, store cupboard',
  'outside-*': 'yards / outdoor rooms by side (back, west alley, east incl. alfresco + courtyard, front incl. porch, balcony, roof strips)',
};
const roomInfo = {};
rooms.forEach((r, i) => {
  const lv = levelById[r.level];
  const sgn = signedArea(r.poly) >= 0 ? 1 : -1;
  const n = r.outline.length;
  const dists = [];
  const edgeWalls = [];
  for (let k = 0; k < n; k++) {
    const ia = r.outline[k], ib = r.outline[(k + 1) % n];
    const w = walls.find((x) => x.level === r.level && ((x.nodes[0] === ia && x.nodes[1] === ib) || (x.nodes[0] === ib && x.nodes[1] === ia)));
    edgeWalls.push(w?.id ?? null);
    if (!w) { dists.push(0); continue; }
    const inward = neg(edgeOut(lv.nodeMap[ia], lv.nodeMap[ib], sgn));
    dists.push(faceOffset(w, inward));
  }
  let inner = insetPolygon(r.poly, dists, sgn);
  if (signedArea(inner) < 0) inner = [...inner].reverse();
  const c = r.ceiling || {};
  const ceilH = c.height ?? lv.height;
  const ip = interiorPointOf(inner);
  const kind = r.kind ?? 'room';
  const group = GROUPS[r.id] ?? (kind === 'outdoor' ? 'outside-other' : `${r.level === 'ground' ? 'gf' : 'ff'}-other`);
  if (!GROUPS[r.id]) issues.push(`room ${r.id}: no director group in GROUPS, used ${group}`);
  const topH = c.shape === 'skillion' && c.peak != null ? c.peak : ceilH;
  roomInfo[r.id] = {
    id: r.id, name: r.name, level: r.level, kind, node: i + 1, group,
    polygon: r.poly.map(P3), area: r3(area(r.poly)), centroid: P3(polyCentroid(r.poly)), interiorPoint: P3(ip),
    interiorPointUE: UEpt(ip, lv.elevation), floorZ: lv.elevation, floorZUE: r1(lv.elevation * 100), hasFloor: kind !== 'void',
    ceiling: { shape: c.shape ?? 'flat', height: ceilH, peak: c.peak ?? null, low: c.low ?? null, built: c.show !== false },
    ceilingZ: r3(lv.elevation + ceilH),
    innerPolygonGame: inner.map(P3), innerAreaGame: r3(area(inner)), innerBoundsGame: bbox(inner),
    innerBoundsGameUE: UEbox(bbox(inner), lv.elevation, lv.elevation + topH),
    edgeWalls,
  };
});

// ── openings: game class + joinery ──────────────────────────────────────────────────────────────────────────
const LIFT_OFF = new Set(['wc-door', 'pdr1-door', 'pdr2-door']);
const AWAY_FROM_GARAGE = new Set(['garage-pdoor', 'store-door']);
const isHall = (id) => roomById[id]?.kind === 'hall';
const isWet = (id) => roomById[id]?.kind === 'wet';
const roomArea = (id) => (roomById[id] ? area(roomById[id].poly) : Infinity);
const isReachable = (reach) => !!reach && !/out of reach|unreachable|needs a ladder/.test(reach);
const specOf = Object.fromEntries(B.openings.map((o) => [o.id, o]));
function gameClass(o) {
  if (o.type === 'garage') return 'garage';
  if (CAVITY_SLIDERS.has(o.id)) return 'cavity';
  if (o.type === 'opening') return 'cased';
  if (o.id === 'store-ff-door') return 'bifold';
  if (o.type === 'door') return o.exterior ? 'door-ext' : 'door';
  if (GLAZED_DOORS.has(o.id)) return 'slider';
  return isReachable(o.reach) ? 'window' : 'window-high';
}
// a wall's game footprint as a rectangle (square ends grown by half its thickness), for the door sweep test
function wallRect(w) {
  const [c0, c1] = gameCentre(w), h = w.gameThickness / 2 - 0.001;
  const e0 = add(c0, w.dir, -h), e1 = add(c1, w.dir, h);
  return [add(e0, w.left, h), add(e1, w.left, h), add(e1, w.left, -h), add(e0, w.left, -h)];
}
function convexOverlap(P, Q) {
  for (const poly of [P, Q]) for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], ax = [-(b[1] - a[1]), b[0] - a[0]];
    let pmin = Infinity, pmax = -Infinity, qmin = Infinity, qmax = -Infinity;
    for (const p of P) { const d = dot(p, ax); pmin = Math.min(pmin, d); pmax = Math.max(pmax, d); }
    for (const q of Q) { const d = dot(q, ax); qmin = Math.min(qmin, d); qmax = Math.max(qmax, d); }
    if (pmax <= qmin + 1e-9 || qmax <= pmin + 1e-9) return false;
  }
  return true;
}
// the leaf at angle th (0 = closed, + = into the room): X = hinge -> latch, N = into the swing room, the leaf's
// thickness behind its room face (toward -N when closed)
function leafPoly(pivot, X, N, W, T, th) {
  const c = Math.cos(th), s = Math.sin(th);
  const L = [c * X[0] + s * N[0], c * X[1] + s * N[1]], Tt = [s * X[0] - c * N[0], s * X[1] - c * N[1]];
  return [pivot, add(pivot, L, W), add(add(pivot, L, W), Tt, T), add(pivot, Tt, T)];
}
function sweepLimit(w, pivot, X, N, W, T, limit = 95) {
  const obstacles = walls.filter((x) => x.level === w.level && x.id !== w.id).map((x) => ({ id: x.id, poly: wallRect(x) }));
  for (const s of stairs) if (s.from === w.level) obstacles.push({ id: `stair ${s.id}`, poly: s.footprint });
  let last = 0, hit = null;
  for (let deg = 0.5; deg <= limit + 1e-9; deg += 0.5) {
    const h = obstacles.find((ob) => convexOverlap(leafPoly(pivot, X, N, W + 0.004, T + 0.004, deg * DEG), ob.poly));
    if (h) { hit = { atDeg: deg, by: h.id }; break; }
    last = deg;
  }
  return { maxAngle: Math.floor(last), blockedBy: hit };
}
// solid wall run beside an opening end, along its wall and on through straight-on (collinear) walls
function pocketRun(w, spec, side) {
  let cur = w, sgn = side === 'b' ? 1 : -1, uFrom = side === 'b' ? spec.offset + spec.width : spec.offset;
  let total = 0, clean = null;
  const crosses = [];
  for (let guard = 0; guard < 8; guard++) {
    let stop = null, stopId = null;
    for (const x of B.openings) {
      if (x.wall !== cur.id || x.id === spec.id) continue;
      if (sgn > 0 && x.offset >= uFrom - 1e-6 && (stop === null || x.offset < stop)) { stop = x.offset; stopId = x.id; }
      if (sgn < 0 && x.offset + x.width <= uFrom + 1e-6 && (stop === null || x.offset + x.width > stop)) { stop = x.offset + x.width; stopId = x.id; }
    }
    if (stop !== null) { total += Math.abs(stop - uFrom); clean ??= total; return { clean: r3(clean), extended: r3(total), stoppedBy: `opening ${stopId}`, crosses }; }
    total += sgn > 0 ? cur.length - uFrom : uFrom;
    const node = sgn > 0 ? cur.nodes[1] : cur.nodes[0];
    const dirOut = sgn > 0 ? cur.dir : neg(cur.dir);
    const atNode = walls.filter((x) => x.level === cur.level && x !== cur && x.nodes.includes(node));
    const straight = atNode.find((x) => dot(x.nodes[0] === node ? x.dir : neg(x.dir), dirOut) > 0.999);
    const across = atNode.filter((x) => x !== straight);
    const face = Math.max(0, ...across.map((x) => x.gameThickness / 2));
    if (across.length || !straight) clean ??= total - face;   // the clean run ends at the first junction's face
    if (!straight) { total -= face; return { clean: r3(clean), extended: r3(total), stoppedBy: `corner ${node}`, crosses }; }
    crosses.push(`${node} (${across.length ? `T: ${across.map((x) => x.id).join(', ')}` : 'straight joint'}, into ${straight.id})`);
    cur = straight;
    const fwd = straight.nodes[0] === node;
    sgn = fwd ? 1 : -1;
    uFrom = fwd ? 0 : straight.length;
  }
  return { clean: r3(clean ?? total), extended: r3(total), stoppedBy: 'guard', crosses };
}

// openings the thickened walls would cut into: slide them along their wall so they keep the data's clearance
// (the kit's validator rule: an opening may not start inside another wall's half thickness at its node)
const nodeClear = (w, node, key) => Math.max(0, ...walls.filter((x) => x.level === w.level && x.id !== w.id && x.nodes.includes(node)).map((x) => x[key] / 2));
const gameOffsetOf = {};
for (const o of openings) {
  const w = wallById[o.wall], spec = specOf[o.id];
  const caD = nodeClear(w, w.nodes[0], 'dataThickness'), cbD = nodeClear(w, w.nodes[1], 'dataThickness');
  const caG = nodeClear(w, w.nodes[0], 'gameThickness'), cbG = nodeClear(w, w.nodes[1], 'gameThickness');
  let off = spec.offset;
  const endGap = w.length - (spec.offset + spec.width);
  if (off < caG - 1e-6) off = caG + Math.max(0, spec.offset - caD);
  else if (endGap < cbG - 1e-6) off = w.length - spec.width - (cbG + Math.max(0, endGap - cbD));
  gameOffsetOf[o.id] = r4(off);
  if (Math.abs(off - spec.offset) > 1e-6) {
    rule(`${o.id}: the 12 cm walls at its wall's ${off > spec.offset ? 'a' : 'b'} end would cut ${r3(Math.abs(off - spec.offset) * 1000)} mm into the hole: slid along ${w.id} from offset ${spec.offset} to ${r4(off)} m (keeps the data's ${r3(1000 * (off > spec.offset ? spec.offset - caD : endGap - cbD))} mm clearance) [invented]`);
    o.a = P3(add(w.a, w.dir, off)); o.b = P3(add(w.a, w.dir, off + spec.width)); o.mid = P3(add(w.a, w.dir, off + spec.width / 2));
  }
}
for (const id of Object.keys(specOf)) specOf[id] = { ...specOf[id], dataOffset: specOf[id].offset, offset: gameOffsetOf[id] ?? specOf[id].offset };

const openingsOut = [];
const doorSweeps = {};
for (const o of openings) {
  const w = wallById[o.wall], spec = specOf[o.id], lv = levelById[w.level];
  const elev = lv.elevation;
  const cls = gameClass(o);
  const n = o.outN ? unit(o.outN) : neg(w.left); // roomA -> roomB / outside
  const gapA = spec.offset, gapB = w.length - (spec.offset + spec.width);
  const rec = {
    id: o.id, type: o.type, cls, level: o.level, wall: o.wall, offset: r4(spec.offset), dataOffset: spec.dataOffset, width: o.width, height: o.height, sill: o.sill,
    sillAbs: o.sillAbs, headAbs: o.headAbs, a: o.a, b: o.b, mid: o.mid, wallLength: r3(w.length), gapToWallEnd: { a: r3(gapA), b: r3(gapB) },
    wallDir: P3(w.dir), wallLeft: P3(w.left), wallGameThickness: w.gameThickness, wallCentreShift: w.centreShift,
    normal: P3(n), normalSide: dot(n, w.left) > 0 ? 'left' : 'right',
    ue: { a: UEpt(o.a, elev), b: UEpt(o.b, elev), mid: UEpt(o.mid, elev), floorZ: r1(elev * 100), sillZ: r1(o.sillAbs * 100), headZ: r1(o.headAbs * 100), normal: UEdir(n) },
    roomA: o.roomA, roomB: o.roomB, exterior: o.exterior, zone: o.zone, reach: o.reach, reachable: o.exterior ? isReachable(o.reach) : null,
    facing: o.facing, planLabel: o.planLabel, boardClass: o.cls, dataSwing: o.swing, dist: o.dist,
    color: spec.color ?? null,
  };
  if (cls === 'door' || cls === 'door-ext') {
    const why = [];
    let into;
    if (o.exterior) { into = o.roomA; why.push(`exterior door: swings into the inside room (${into})`); }
    else if (AWAY_FROM_GARAGE.has(o.id)) { into = o.roomA === 'garage' ? o.roomB : o.roomA; why.push(`garage rule: swings away from the garage, into ${into}`); }
    else if (LIFT_OFF.has(o.id)) { into = isWet(o.roomA) ? o.roomA : o.roomB; why.push(`lift-off hinges: swings into the wet room (${into})`); }
    else if (isHall(o.roomA) !== isHall(o.roomB)) { into = isHall(o.roomA) ? o.roomB : o.roomA; why.push(`internal door: swings into the room that is not a hall (${into})`); }
    else {
      into = roomArea(o.roomA) <= roomArea(o.roomB) ? o.roomA : o.roomB;
      why.push(`neither side is a hall: swings into the smaller room (${o.roomA} ${r3(roomArea(o.roomA))} m2, ${o.roomB} ${r3(roomArea(o.roomB))} m2 -> ${into})`);
    }
    const nInto = into === o.roomB ? n : neg(n);
    let hinge = gapA <= gapB ? 'a' : 'b';
    why.push(`hinge default: the end nearer its wall's end (gap a ${r3(gapA)} m, b ${r3(gapB)} m) -> ${hinge}`);
    if (o.swing) {
      const f = neg(nInto), right = [-f[1], f[0]];
      const rightEnd = dot(w.dir, right) > 0 ? 'b' : 'a';
      const want = o.swing === 'right' ? rightEnd : rightEnd === 'a' ? 'b' : 'a';
      why.push(`data swing '${o.swing}': hinge on the ${o.swing}-hand side seen from ${into} (facing the door) -> ${want}${want === hinge ? ' (agrees with the default)' : ' (overrides the default)'}`);
      hinge = want;
    }
    const leafT = o.exterior ? 0.045 : 0.035;
    const leafW = r3(o.width - 0.006), leafH = r3(o.height - 0.003 - 0.008);
    const hingePt = hinge === 'a' ? o.a : o.b, X = hinge === 'a' ? w.dir : neg(w.dir);
    const fo = faceOffset(w, nInto);
    const pivot = add(add(hingePt, X, 0.003), nInto, fo);
    const sw = sweepLimit(w, pivot, X, nInto, leafW, leafT);
    why.push(sw.blockedBy ? `maxAngle ${sw.maxAngle} deg: at ${sw.blockedBy.atDeg} deg the leaf would hit ${sw.blockedBy.by}` : 'maxAngle 95 deg (default): nothing in the way');
    for (const m of why) rule(`${o.id}: ${m}`);
    doorSweeps[o.id] = sw;
    rec.joinery = {
      kind: 'swing', hinge, swingInto: into, swingSide: dot(nInto, w.left) > 0 ? 'left' : 'right', leafT, leafW, leafH,
      gaps: { side: 0.003, head: 0.003, undercut: 0.008 }, glazed: cls === 'door-ext' && GLAZED_SWING.has(o.id),
      maxAngle: sw.maxAngle, blockedBy: sw.blockedBy, faceOffsetFromCentreline: r4(fo),
      pivot: P3(pivot), pivotUE: UEpt(pivot, elev), latchDir: P3(X), latchDirUE: UEdir(X), intoNormal: P3(nInto), intoNormalUE: UEdir(nInto),
      handle: { height: 1.0, fromLatchEdge: 0.07, kind: 'lever both sides' }, rules: why,
    };
    rec.glazed = rec.joinery.glazed;
  } else if (cls === 'slider') {
    const W = o.width, np = clamp(Math.round(W / 1.5), 2, 4), ov = 0.05, gap = 0.003;
    const stackEnd = gapA <= gapB ? 'a' : 'b';
    const pw = (W - 2 * gap + (np - 1) * ov) / np;
    const outN = n, faceOut = faceOffset(w, outN);
    const panels = [];
    for (let i = 0; i < np; i++) {
      const k = stackEnd === 'a' ? i : np - 1 - i;   // order from the stack end (0 = the fixed panel)
      const u0 = spec.offset + gap + i * (pw - ov);
      const trackInset = r4(0.03 + 0.045 * k);
      const trackW = r4(faceOut - trackInset);       // track centre: along `normal` (outward) from the data centreline
      const corner = add(add(w.a, w.dir, u0), outN, trackW);
      panels.push({ index: i, fromStack: k, fixed: k === 0, u0: r4(u0), u1: r4(u0 + pw), width: r4(pw), track: k, trackInsetFromOutside: trackInset,
        travel: r4(k * (pw - ov)), pivot: P3(corner), pivotUE: UEpt(corner, elev) });
    }
    const openDir = stackEnd === 'a' ? neg(w.dir) : w.dir;
    rule(`${o.id}: slider, ${np} panels (round(${W}/1.5) clamped 2-4), stack end ${stackEnd} (gap a ${r3(gapA)} m, b ${r3(gapB)} m), fixed panel ${panels.find((p) => p.fixed).index}`);
    rec.joinery = { kind: 'slider', panels: np, overlap: ov, gaps: { side: gap, bottom: 0.005, head: 0.005 }, stackEnd, fixedPanel: panels.find((p) => p.fixed).index,
      panelWidth: r4(pw), trackStep: 0.045, firstTrackInset: 0.03, panelDepth: 0.035, glassT: 0.010, openDir: P3(openDir), openDirUE: UEdir(openDir),
      outsideNormal: P3(outN), lockable: true, breakable: true, walkThrough: true, panelList: panels, glazed: true };
  } else if (cls === 'cavity') {
    const leaves = o.id === 'hall-fam' ? 2 : 1;
    const gap = 0.003;
    const runA = pocketRun(w, spec, 'a'), runB = pocketRun(w, spec, 'b');
    let pocketEnd;
    const leafW = leaves === 2 ? r4((o.width - 2 * gap - gap) / 2) : r4(o.width - 2 * gap);
    if (leaves === 2) pocketEnd = 'both';
    else pocketEnd = (runA.clean >= leafW) !== (runB.clean >= leafW) ? (runA.clean >= leafW ? 'a' : 'b') : (runA.extended >= runB.extended ? 'a' : 'b');
    const checks = [];
    for (const [side, run] of [['a', runA], ['b', runB]]) {
      if (pocketEnd !== 'both' && pocketEnd !== side) continue;
      const ok = run.clean >= leafW - 1e-6;
      const okExt = run.extended >= leafW - 1e-6;
      checks.push({ side, leafW, cleanRun: run.clean, extendedRun: run.extended, crosses: run.crosses, stoppedBy: run.stoppedBy, ok, okThroughStraightJunctions: okExt });
      const msg = `${o.id}: pocket side ${side}: clean solid wall ${run.clean} m${run.crosses.length ? `, ${run.extended} m on through ${run.crosses.join('; ')}` : ''} vs leaf ${leafW} m -> ${ok ? 'ok' : okExt ? 'SHORT in its own wall, ok only through a straight-on junction' : 'SHORT'}`;
      rule(msg);
      if (!ok) issues.push(msg);
    }
    const leafList = [];
    for (let k = 0; k < leaves; k++) {
      const end = leaves === 2 ? (k === 0 ? 'a' : 'b') : pocketEnd;
      const u0 = leaves === 2 ? (k === 0 ? spec.offset + gap : spec.offset + gap + leafW + gap) : spec.offset + gap;
      const dirToPocket = end === 'a' ? neg(w.dir) : w.dir;
      const corner = add(w.a, w.dir, u0);  // on the (game) centre plane: + centreShift along left (0 for these walls)
      leafList.push({ index: k, pocket: end, u0: r4(u0), u1: r4(u0 + leafW), width: leafW, travel: r4(leafW - 0.04), dir: P3(dirToPocket), dirUE: UEdir(dirToPocket), pivot: P3(corner), pivotUE: UEpt(corner, elev) });
    }
    rec.joinery = { kind: 'cavity', leaves, pocketEnd, leafW, leafH: r3(o.height - 0.011), leafT: 0.035, gaps: { side: gap, head: 0.003, undercut: 0.008 },
      pocketCheck: checks, leafList, note: 'leaves run on the wall centre plane; travel leaves 40 mm proud for the finger pull' };
  } else if (cls === 'bifold') {
    const into = roomById[o.roomA]?.id === 'store-ff' ? o.roomB : o.roomA;
    const nInto = into === o.roomB ? n : neg(n);
    const gap = 0.003, lw = r4((o.width - 2 * gap - 3 * gap) / 4), fo = faceOffset(w, nInto);
    const list = [];
    for (let k = 0; k < 4; k++) {
      const u0 = spec.offset + gap + k * (lw + gap), u1 = u0 + lw;
      const atJamb = k === 0 || k === 3;
      const hingeU = k === 0 ? u0 : k === 1 ? u0 : k === 2 ? u1 : u1;   // l0 at jamb a, l1 at l0/l1, l2 at l2/l3, l3 at jamb b
      const X = k < 2 ? w.dir : neg(w.dir);
      const pivot = add(add(w.a, w.dir, hingeU), nInto, fo);
      list.push({ index: k, role: atJamb ? 'jamb' : 'follower', foldsTo: k < 2 ? 'a' : 'b', u0: r4(u0), u1: r4(u1), hingeU: r4(hingeU), X: P3(X), XUE: UEdir(X), pivot: P3(pivot), pivotUE: UEpt(pivot, elev) });
    }
    rule(`store-ff-door: bi-fold (4 leaves, 2 fold to each jamb), folds out of the cupboard into ${into}`);
    rec.joinery = { kind: 'bifold', leaves: 4, leafW: lw, leafH: r3(o.height - 0.011), leafT: 0.022, foldInto: into, intoNormal: P3(nInto), intoNormalUE: UEdir(nInto),
      gaps: { side: gap, between: gap, head: 0.003, undercut: 0.008 }, maxAngle: 85, leafList: list };
  } else if (cls === 'garage') {
    const nIn = neg(n);  // into the garage
    const ceil = lv.height, trackTop = r3(ceil - 0.10);
    const gaps = { side: 0.005, bottom: 0.003, head: 0.005 };
    const secH = r4((o.height - gaps.bottom - gaps.head) / 5);
    const fo = faceOffset(w, nIn);
    rec.joinery = { kind: 'garage', sections: 5, sectionH: secH, sectionW: r4(o.width - 2 * gaps.side), sectionT: 0.04, gaps,
      mount: 'behind the wall\'s inside face, in the garage (5 mm clear of it)', insideFaceOffset: r4(fo), intoGarage: P3(nIn), intoGarageUE: UEdir(nIn),
      track: { riseM: trackTop, backDir: P3(nIn), backDirUE: UEdir(nIn), travelOpenM: r3(o.height + 0.05), note: 'straight up the opening to riseM above the floor (0.10 m under the garage ceiling), then back horizontally under the ceiling' } };
    rule(`garage-door: 5 sections, track rises ${trackTop} m then runs back into the garage`);
  } else if (cls === 'window' || cls === 'window-high') {
    const label = o.planLabel ?? '';
    let operable, why;
    if (/OBS/.test(label)) { operable = 'awning'; why = 'OBS (obscure) -> awning'; }
    else if (/ A\b/.test(label)) { operable = 'awning'; why = 'plan label " A" -> awning'; }
    else if (/ F\b/.test(label)) { operable = 'fixed'; why = 'plan label " F" -> fixed'; }
    else if (/\bfixed\b/.test(label)) { operable = 'fixed'; why = 'plan label says fixed (sidelight) -> fixed [invented: not one of the " A"/" F"/"window" forms]'; }
    else if (/window/.test(label)) { operable = 'sliding'; why = 'plain "window" label -> sliding'; }
    else { operable = 'fixed'; why = 'no plan label (a hi-lite clerestory) -> fixed [invented]'; }
    rule(`${o.id}: ${why}`);
    const outN = n, t = w.gameThickness;
    const glassFromOutside = r4(0.45 * t);
    const gl = { operable, obscure: /OBS/.test(label), frame: { width: 0.04, depth: 0.05, material: 'aluminium' }, glassFromOutsideFace: glassFromOutside, glassT: 0.006, outsideNormal: P3(outN), outsideNormalUE: UEdir(outN) };
    if (operable === 'sliding') {
      const stackEnd = gapA <= gapB ? 'a' : 'b';
      gl.sliding = { panes: 2, overlap: 0.04, fixedEnd: stackEnd, trackOffsets: [-0.0125, 0.0125], note: 'fixed pane on the outer track at the end nearer a wall corner; the sash slides toward it' };
    }
    if (operable === 'awning') gl.awning = { hingeAt: 'top', opensOutward: true, maxAngle: 35 };
    rec.joinery = { kind: 'window', ...gl, latches: cls === 'window', breakable: true };
  } else if (cls === 'cased') {
    rec.joinery = { kind: 'cased', note: 'no door: cannot be shut' };
  }
  openingsOut.push(rec);
}

// counts vs HOUSE_FACTS
const byCls = (c) => openingsOut.filter((o) => o.cls === c).length;
const ours = { sliders: byCls('slider'), reachableWindows: byCls('window'), outOfReach: byCls('window-high'), outsideDoors: byCls('door-ext'), roller: byCls('garage'),
  insideDoors: byCls('door') + byCls('cavity') + byCls('bifold'), gaps: byCls('cased'), total: openingsOut.length };
const factText = (CONTENT.HOUSE_FACTS || []).map((f) => `${f.t}. ${f.d}`).join(' ');
const num = (re) => { const m = factText.match(re); return m ? +m[1] : null; };
const facts = { total: num(/(\d+) openings/), sliders: num(/(\d+) glass sliders/), reachableWindows: num(/(\d+) windows it can reach/), outOfReach: num(/(\d+) out of reach/),
  outsideDoors: num(/(\d+) outside doors/), roller: /and the roller/.test(factText) ? 1 : null, insideDoors: num(/(\d+) inside doors/), gaps: num(/(\d+) gaps/),
  indoorRooms: num(/(\d+) rooms joined/), indoorLinks: num(/joined by (\d+) links/) };
const factCheck = {};
for (const k of Object.keys(ours)) factCheck[k] = { manifest: ours[k], houseFacts: facts[k], agree: ours[k] === facts[k] };
factCheck.indoorTree = { manifest: { rooms: loops.indoorDoorsOnly.nodes, links: loops.indoorDoorsOnly.edges, loops: loops.indoorDoorsOnly.independentLoops }, houseFacts: { rooms: facts.indoorRooms, links: facts.indoorLinks },
  agree: loops.indoorDoorsOnly.nodes === facts.indoorRooms && loops.indoorDoorsOnly.edges === facts.indoorLinks && loops.indoorDoorsOnly.independentLoops === 0 };
for (const [k, v] of Object.entries(factCheck)) if (!v.agree) issues.push(`HOUSE_FACTS disagreement on ${k}: manifest ${JSON.stringify(v.manifest)} vs ${JSON.stringify(v.houseFacts)}`);

// ── graph ───────────────────────────────────────────────────────────────────────────────────────────────────
const ZONE_ORDER = ['back-yard', 'west-alley', 'east-yard', 'front'];
const zoneSet = new Set();
for (const e of edges) for (const x of [e.a, e.b]) if (!roomById[x]) zoneSet.add(x);
const zones = [...ZONE_ORDER.filter((z) => zoneSet.has(z)), ...[...zoneSet].filter((z) => !ZONE_ORDER.includes(z)).sort()];
const ZONE_ANCHOR = { 'back-yard': [4.345, -0.885], 'west-alley': [-0.56, 14.8], 'east-yard': [9.4, 7.66], front: [2.0, 37.0] };
const zoneInfo = {};
zones.forEach((z, i) => {
  let p = ZONE_ANCHOR[z], h;
  const roofOverRoom = z.startsWith('roof over ') ? z.slice(10) : null;
  if (roofOverRoom) {
    // the stretch of roof outside the first-floor windows / edges that named it
    const pts = openingsOut.filter((o) => o.zone === z).map((o) => add(o.mid, o.normal, o.wallGameThickness / 2 + 0.4));
    const ept = [];
    for (const oe of openEdges) if (oe.beyond === z) { const lvl = levelById[oe.level]; const a = lvl.nodeMap[oe.from], b = lvl.nodeMap[oe.to]; ept.push(add(a, sub(b, a), 0.5)); }
    const all = [...pts, ...ept];
    p = all.length ? [all.reduce((s, q) => s + q[0], 0) / all.length, all.reduce((s, q) => s + q[1], 0) / all.length] : roomInfo[roofOverRoom]?.interiorPoint;
    h = lowRoof && inBox(p, lowRoof.bb) ? skillionAt(lowRoof, p) : G.elevation + G.height;
  } else h = groundAt(p).z;
  zoneInfo[z] = { id: z, node: 101 + i, kind: roofOverRoom ? 'roof' : 'yard', group: ZONE_GROUP[z] ?? (roofOverRoom ? 'outside-roof' : 'outside-other'), anchor: P3(p), anchorZ: r3(h), anchorUE: UEpt(p, h), anchorGuess: true };
});
const nodeOf = (id) => roomInfo[id]?.node ?? zoneInfo[id]?.node ?? null;
const anchorOf = (id) => (roomInfo[id] ? { p: roomInfo[id].interiorPoint, z: roomInfo[id].floorZ } : zoneInfo[id] ? { p: zoneInfo[id].anchor, z: zoneInfo[id].anchorZ } : null);
const SOUND = {
  door: { open: 1.0, closed: 0.4 }, 'door-ext': { open: 1.0, closed: 0.4 }, garage: { open: 1.0, closed: 0.4 }, bifold: { open: 1.0, closed: 0.4 }, cavity: { open: 1.0, closed: 0.4 },
  slider: { open: 1.0, closed: 0.8 }, window: { open: 1.0, closed: 0.8 }, 'window-high': { open: 1.0, closed: 0.8 }, cased: { open: 1.0 },
};
const graphEdges = [];
const opById = Object.fromEntries(openingsOut.map((o) => [o.id, o]));
for (const e of edges) {
  const A = anchorOf(e.a), Bn = anchorOf(e.b);
  const ge = { a: e.a, b: e.b, aNode: nodeOf(e.a), bNode: nodeOf(e.b), via: e.via, kind: e.kind, level: e.level, walk: e.walk };
  const op = opById[e.via];
  if (op) {
    ge.opening = op.id; ge.cls = op.cls; ge.soundFactor = SOUND[op.cls];
    ge.lenM = A && Bn ? r3(len(sub(A.p, op.mid)) + len(sub(op.mid, Bn.p))) : null;
  } else if (e.kind === 'stair') {
    const s = stairs.find((x) => `stair ${x.id}` === e.via);
    const rise = levelById[s.to].elevation - levelById[s.from].elevation;
    ge.stair = s.id; ge.soundFactor = { open: 1.0 };
    ge.lenM = A && Bn ? r3(len(sub(A.p, s.foot)) + Math.hypot(s.length, rise) + len(sub(s.head, Bn.p))) : null;
  } else if (e.kind === 'yard') {
    ge.soundFactor = { open: 1.0 };
    ge.lenM = A && Bn ? r3(len(sub(A.p, Bn.p))) : null;
    ge.note = 'yard link: the length is anchor to anchor (a straight line; the anchors are guesses)';
  } else {
    // open edges: interior point -> edge midpoint -> interior point
    const m = e.via.match(/open edge (\S+)-(\S+) /);
    const lvl = levelById[roomById[e.a]?.level ?? 'ground'];
    const pa = lvl.nodeMap[m[1]], pb = lvl.nodeMap[m[2]], mid = add(pa, sub(pb, pa), 0.5);
    ge.edge = { from: m[1], to: m[2], mid: P3(mid), midUE: UEpt(mid, lvl.elevation), length: r3(len(sub(pb, pa))) };
    ge.soundFactor = { open: 1.0 };
    ge.lenM = A && Bn ? r3(len(sub(A.p, mid)) + len(sub(mid, Bn.p))) : null;
  }
  graphEdges.push(ge);
}
// sound-only links
{
  const f = roomInfo.foyer, v = roomInfo['void-entry'];
  graphEdges.push({ a: 'foyer', b: 'void-entry', aNode: f.node, bNode: v.node, via: 'void (double height, open)', kind: 'sound', link: 'void', walk: false, vertical: true,
    soundFactor: { open: 1.0 }, lenM: r3(Math.hypot(len(sub(f.interiorPoint, v.interiorPoint)), F.elevation - G.elevation)) });
  const chute = [2.2, 15.3];
  const lib = roomInfo['library-hallway'], ldry = roomInfo.laundry;
  if (!pip(chute, roomById['library-hallway'].poly) || !pip(chute, roomById.laundry.poly)) issues.push('laundry chute mark is not inside both the library hallway and the laundry');
  graphEdges.push({ a: 'library-hallway', b: 'laundry', aNode: lib.node, bNode: ldry.node, via: 'laundry chute (library-hallway cupboard -> laundry)', kind: 'sound', link: 'laundry-chute', walk: false, vertical: true,
    at: chute, atUE: { top: UEpt(chute, F.elevation), bottom: UEpt(chute, G.elevation + 1.2) }, soundFactor: { open: 1.0, closed: 0.5 },
    note: 'position approximate (the plan\'s "LDRY CHUTE" mark); closed = its hatch shut [invented factor]',
    lenM: r3(len(sub(lib.interiorPoint, chute)) + (F.elevation - G.elevation) + len(sub(chute, ldry.interiorPoint))) });
  const s = stairs.find((x) => x.id === 'internal'), pf = roomInfo['passage-ff'];
  graphEdges.push({ a: 'foyer', b: 'passage-ff', aNode: f.node, bNode: pf.node, via: 'stair well (the internal stair, open treads)', kind: 'sound', link: 'stair-well', walk: false, vertical: true,
    soundFactor: { open: 1.0 }, lenM: r3(len(sub(f.interiorPoint, s.foot)) + Math.hypot(s.length, F.elevation - G.elevation) + len(sub(s.head, pf.interiorPoint))) });
}
rule('graph sound hints: closed door 0.4, glass pane (window / slider) 0.8, open 1.0; laundry chute closed 0.5 [invented]');

// ── hide spots ──────────────────────────────────────────────────────────────────────────────────────────────
const wallHasOpening = new Set(B.openings.map((o) => o.wall));
const hideSpots = [];
for (const h of CONTENT.BOARD_MARKS?.hide || []) {
  const ri = roomInfo[h.room];
  if (!ri) { issues.push(`hide spot room ${h.room} not in building.json`); continue; }
  const poly = ri.innerPolygonGame;
  h.spots.forEach((kind, k) => {
    let p, why;
    if (kind === 'bed' || /^store/.test(h.room)) { p = ri.interiorPoint; why = kind === 'bed' ? 'the room\'s interior point (bed in the middle of the room)' : 'the store is the cupboard: its interior point'; }
    else {
      // the longest inner edge on a wall with no openings, 0.35 m in from it (a robe / cupboard against a blank wall)
      let best = null;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], L = len(sub(b, a));
        const mid = add(a, sub(b, a), 0.5);
        const wid = ri.edgeWalls.find((wid2) => { const w = wallById[wid2]; return w && segDist(mid, w.a, w.b)[0] < w.gameThickness / 2 + 0.05; });
        const score = (wid && !wallHasOpening.has(wid) ? 100 : 0) + L;
        if (!best || score > best.score) best = { score, a, b, mid };
      }
      const inward = neg(edgeOut(best.a, best.b, 1));
      p = add(best.mid, inward, 0.35);
      if (!pip(p, poly)) p = ri.interiorPoint;
      why = 'against the longest blank wall, 0.35 m in from its face';
    }
    hideSpots.push({ id: `${h.room}__${kind}${h.spots.filter((s) => s === kind).length > 1 ? k : ''}`, room: h.room, spot: kind, level: ri.level, group: ri.group, node: ri.node,
      at: P3(p), atUE: UEpt(p, ri.floorZ), positionGuess: true, guess: why, checked: false, note: 'not yet checked in the real house' });
  });
}

// ── sight + climbs ──────────────────────────────────────────────────────────────────────────────────────────
const sm = CONTENT.BOARD_MARKS?.sight;
const sightOut = {
  ...sight,
  eyeHeight: EYE, postures: { ...sight.postures }, postureHeights: POSTURE,
  boardMarks: sm ? { ...sm, note: 'content.js BOARD_MARKS.sight: from = the viewer in the foyer (plotted on the first-floor plan), seen = landing points it sees, hidden = behind the 1.1 m void wall',
    fromUE: UEpt(sm.from, G.elevation + EYE), seenUE: sm.seen.map((p) => UEpt(p, F.elevation)), hiddenUE: sm.hidden.map((p) => UEpt(p, F.elevation)) } : null,
  lowVoidWall: { wall: 'f-void-e', height: wallById['f-void-e'].height, topZ: r3(F.elevation + wallById['f-void-e'].height) },
};
const canopyOut = canopyBox ? { id: 'canopy', planBox: { min: P3(canopyBox.min), max: P3(canopyBox.max) }, topM: r3(canopyBox.top), ueBox: UEbox(canopyBox, canopyBox.top - 0.6, canopyBox.top) } : null;
const lowRoofOut = lowRoof ? { id: 'garage-low-roof', planBox: { min: P3(lowRoof.bb.min), max: P3(lowRoof.bb.max) }, eavesZ: r3(lowRoof.z0), low: lowRoof.low, pitchDeg: r3(lowRoof.pitch / DEG),
  topAtWestEdge: r3(skillionAt(lowRoof, lowRoof.bb.min)), topAtEastEdge: r3(skillionAt(lowRoof, lowRoof.bb.max)), ueBox: UEbox(lowRoof.bb, lowRoof.z0, skillionAt(lowRoof, lowRoof.bb.min)) } : null;
const climbs = (CONTENT.BOARD_MARKS?.routes?.climbs || []).map((c) => {
  if (c.stair) {
    const s = stairs.find((x) => x.id === c.stair);
    return { id: `stair-${s.id}`, label: c.label, kind: 'stair', stair: s.id, foot: P3(s.foot), head: P3(s.head), footUE: UEpt(s.foot, levelById[s.from].elevation), headUE: UEpt(s.head, levelById[s.to].elevation),
      from: s.footRoom, to: s.headRoom, reaches: openingsOut.filter((o) => o.roomA === s.headRoom || o.roomB === s.headRoom).map((o) => o.id) };
  }
  const o = opById[c.id];
  const viaCanopy = /canopy/.test(o.reach ?? ''), viaLow = /low roof/.test(o.reach ?? '');
  const stand = add(o.mid, o.normal, o.wallGameThickness / 2 + 0.4);
  const top = viaCanopy ? canopyBox.top : viaLow ? skillionAt(lowRoof, stand) : null;
  return { id: c.id, label: c.label, kind: 'climb', opening: c.id, reach: o.reach, platform: viaCanopy ? canopyOut : viaLow ? lowRoofOut : null,
    standAt: P3(stand), standZ: top === null ? null : r3(top), standUE: top === null ? null : UEpt(stand, top), sillAbove: top === null ? null : r3(o.sillAbs - top) };
});
const otherClimbable = openingsOut.filter((o) => /canopy|low roof/.test(o.reach ?? '') && !climbs.some((c) => c.opening === o.id)).map((o) => ({ opening: o.id, reach: o.reach }));

// ── nav tests ───────────────────────────────────────────────────────────────────────────────────────────────
function floorAt(levelId, p) {
  const r = rooms.find((rr) => rr.level === levelId && pip(p, rr.poly));
  if (r) return { z: r.kind === 'void' ? null : levelById[levelId].elevation, where: r.id, ok: r.kind !== 'void' };
  if (levelId === 'ground') { const g = groundAt(p); return { z: g.z, where: g.where, ok: !!g.where }; }
  return { z: null, where: null, ok: false };
}
const navTests = [];
function navPair(label, kind, levelA, pA, levelB, pB, width, extra = {}) {
  const fa = floorAt(levelA, pA), fb = floorAt(levelB, pB);
  const flag = !fa.ok || !fb.ok;
  navTests.push({ label, kind, width, ...extra,
    a: { plan: P3(pA), level: levelA, in: fa.where, ue: fa.z === null ? [...UEpt(pA, 0).slice(0, 2), null] : UEpt(pA, fa.z) },
    b: { plan: P3(pB), level: levelB, in: fb.where, ue: fb.z === null ? [...UEpt(pB, 0).slice(0, 2), null] : UEpt(pB, fb.z) },
    flag: flag ? `point outside any room/yard: ${!fa.ok ? 'a' : ''}${!fb.ok ? 'b' : ''}` : null });
  if (flag) issues.push(`nav test ${label}: a point lands outside any room/yard`);
}
const WALK_CLS = new Set(['door', 'door-ext', 'slider', 'cavity', 'garage']);
for (const o of openingsOut) {
  if (!(WALK_CLS.has(o.cls) || (o.cls === 'cased' && ['scull-way', 'dresser-arch'].includes(o.id)))) continue;
  navPair(o.id, o.cls, o.level, add(o.mid, o.normal, -0.7), o.level, add(o.mid, o.normal, 0.7), o.width, { opening: o.id, rooms: [o.roomA, o.roomB === 'outside' ? o.zone : o.roomB] });
}
for (const e of graphEdges) {
  if (!e.edge || !e.walk) continue;
  const lv = roomById[e.a].level, lvl = levelById[lv];
  const pa = lvl.nodeMap[e.edge.from], pb = lvl.nodeMap[e.edge.to], mid = add(pa, sub(pb, pa), 0.5);
  // the edge normal pointing from e.a into e.b
  let nrm = unit([-(pb[1] - pa[1]), pb[0] - pa[0]]);
  if (pip(add(mid, nrm, 0.3), roomById[e.a].poly)) nrm = neg(nrm);
  navPair(`open ${e.edge.from}-${e.edge.to} (${e.a} | ${e.b})`, 'open-edge', lv, add(mid, nrm, -0.7), lv, add(mid, nrm, 0.7), e.edge.length, { rooms: [e.a, e.b] });
}
for (const s of stairs) {
  navPair(`stair ${s.id}`, 'stair', s.from, add(s.foot, s.D, -0.8), s.to, add(s.head, s.D, 0.8), s.width, { stair: s.id, rooms: [s.footRoom, s.headRoom] });
}

// ── stairs ──────────────────────────────────────────────────────────────────────────────────────────────────
const stairsOut = stairs.map((s) => {
  const rise = levelById[s.to].elevation - levelById[s.from].elevation, n = s.steps, e0 = levelById[s.from].elevation;
  return { id: s.id, from: s.from, to: s.to, dir: s.dir, finish: s.finish ?? 'timber', width: s.width, length: s.length, steps: n, rise: r3(rise), riser: r4(rise / n), going: r4(s.length / Math.max(1, n - 1)),
    foot: P3(s.foot), head: P3(s.head), footprint: s.footprint.map(P3), footRoom: s.footRoom, headRoom: s.headRoom, footArea: s.footArea, walls: s.walls ?? 'none',
    footUE: UEpt(s.foot, e0), headUE: UEpt(s.head, e0 + rise), dirUE: UEdir(s.D),
    nosingLine: { atFoot: r4(rise / n), atHead: r3(rise), note: 'height above the from-level floor; the ramp collision is a convex wedge under this line' } };
});

// ── assemble ────────────────────────────────────────────────────────────────────────────────────────────────
const manifest = {
  meta: {
    name: 'QuietHours house game manifest', generatedBy: 'tools/house-horror/house_game/game-manifest.mjs (a copy of house-horror-plan/board.mjs, extended)',
    sources: { building: 'memory-rooms-work/b-001c25b7-.../building.json (read only)', content: 'house-horror-plan/content.js BOARD_MARKS + HOUSE_FACTS (read only)' },
    units: { plan: 'm', ue: 'cm', angles: 'deg' },
    frames: {
      plan: 'x = east, z = SOUTH-positive (building.json [x, z]); heights absolute (m) from the ground datum',
      blender: 'Blender world (bx, by, bz) m = plan (x, -z, height)',
      ue: 'UE cm = (100 x, 100 z, 100 height): UE X = plan x (east), UE Y = plan z (south), Z up. Every "ue"/"UE" value in this file uses it.',
      compass: `facing.bearing = true bearing of the outward normal (plan-up is ${B.geo?.north ?? 0} deg east of true north)`,
    },
    levels: levels.map((l) => ({ id: l.id, name: l.name, elevation: l.elevation, height: l.height, slab: l.slab ?? null, floorZUE: r1(l.elevation * 100), ceilingZUE: r1((l.elevation + l.height) * 100) })),
    wallRule: 'game thickness = max(0.12, data); interior walls grow symmetrically about the centreline, exterior walls grow inward only (centreShift, m, along the wall\'s left normal = [d.z, -d.x] looking a -> b)',
    openingFields: 'a/b/mid on the wall centreline (plan); normal = unit plan vector from roomA (inside) into roomB / outside; ue.normal the same in UE XY; hinge a|b = which end of the span (along the wall a -> b) carries the hinges',
    groups: GROUP_NOTES,
    nodeIds: 'rooms 1..25 in building.json order; outside zones 101+ (back-yard, west-alley, east-yard, front, then roof zones alphabetically)',
    counts: { rooms: rooms.length, walls: walls.length, openings: openingsOut.length, stairs: stairs.length, hideSpots: hideSpots.length, navTests: navTests.length, graphEdges: graphEdges.length },
    factCheck, issues, rulesLog,
  },
  walls: walls.map((w) => ({ id: w.id, level: w.level, a: P3(w.a), b: P3(w.b), nodes: w.nodes, length: r3(w.length), dir: P3(w.dir), left: P3(w.left),
    dataThickness: w.dataThickness, gameThickness: w.gameThickness, growth: w.growth, centreShift: w.centreShift, height: r3(w.height), kind: w.kind,
    exterior: w.exterior, envelope: w.envelope, rooms: w.rooms, outsideLeft: w.outsideLeft, outsideRight: w.outsideRight,
    gameCentre: gameCentre(w).map(P3), ue: { a: UEpt(gameCentre(w)[0], levelById[w.level].elevation), b: UEpt(gameCentre(w)[1], levelById[w.level].elevation) } })),
  rooms: rooms.map((r) => roomInfo[r.id]),
  openings: openingsOut,
  graph: {
    nodes: [...rooms.map((r) => ({ id: r.id, node: roomInfo[r.id].node, kind: 'room', roomKind: roomInfo[r.id].kind, level: r.level, group: roomInfo[r.id].group, anchor: roomInfo[r.id].interiorPoint, anchorUE: roomInfo[r.id].interiorPointUE })),
      ...zones.map((z) => ({ ...zoneInfo[z], level: 'ground' }))],
    edges: graphEdges,
    soundFactorKey: 'per edge {open, closed?}: multiply a sound crossing the link by the factor for its current state (closed door 0.4, glass pane 0.8, open 1.0)',
    loops, paths, zoneLinks: ZONE_LINKS,
  },
  stairs: stairsOut,
  hideSpots,
  sight: sightOut,
  climbs: { list: climbs, alsoReachableFromPlatforms: otherClimbable, canopy: canopyOut, lowRoof: lowRoofOut },
  creatureTests: (CONTENT.BOARD_MARKS?.routes?.tests || []).map((t) => ({ ...t, cls: opById[t.id]?.cls ?? null, midUE: opById[t.id]?.ue.mid ?? null })),
  navTests: { method: 'per walkable link: two floor points 0.7 m each side of the opening mid along its normal (stairs: 0.8 m beyond the foot and the head); z = the floor of the room the point is in (or the site area / lot top outside)', list: navTests },
  site: { lot: B.site.lot.map(P3), groundZ: GROUND_Y, areas: siteAreas.map((a) => ({ id: a.id, kind: a.kind, polygon: a.outline.map(P3), top: a.top })),
    planMarks: [{ id: 'manhole', at: [4.5, 27.2], level: 'first', note: 'approx. "MH" ceiling hatch on the landing (A.05)' },
      { id: 'laundry-chute', at: [2.2, 15.3], level: 'both', note: 'approx. "LDRY CHUTE": library hallway cupboard (first) -> laundry (ground)' }] },
  analysis: { zoneTotals, facadeTotals, counts },
};
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'game-manifest.json'), JSON.stringify(manifest, null, 1));
console.log(`issues: ${issues.length ? '\n  ' + issues.join('\n  ') : 'none'}`);
console.log(`rooms ${rooms.length}, walls ${walls.length}, openings ${openingsOut.length}, stairs ${stairs.length}, hide ${hideSpots.length}, nav ${navTests.length}, edges ${graphEdges.length}`);
console.log('fact check', JSON.stringify(Object.fromEntries(Object.entries(factCheck).map(([k, v]) => [k, v.agree ? 'ok' : `${JSON.stringify(v.manifest)} vs ${JSON.stringify(v.houseFacts)}`]))));
