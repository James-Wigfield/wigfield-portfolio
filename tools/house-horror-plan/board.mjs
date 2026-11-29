#!/usr/bin/env node
/* board.mjs — building.json (the house, read only) -> house-board.json (a clean 2D plan dataset) + analysis.json
   (opening table, room graph, sight lines, counts) for the horror-level audit.

     node board.mjs <path/to/building.json> <outDir>

   Frame: plan metres, x = east, y = plan z (south-positive, screen-down; building.json's [x, z]).
   geo.north = bearing of plan-up (-z) clockwise from true north.
   Nothing in the source folder is written. */

import fs from 'node:fs';
import path from 'node:path';

const [src, outDir] = process.argv.slice(2);
if (!src || !outDir) { console.error('usage: node board.mjs <building.json> <outDir>'); process.exit(2); }
const B = JSON.parse(fs.readFileSync(src, 'utf8'));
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
  // distances outside (for the creature)
  const dist = outN ? {
    toBackFence: r3(mid[1] - lotY0), toStreet: r3(lotY1 - mid[1]),
    toNearestTree: r3(Math.min(...trees.map((t) => len(sub(t.at, mid))))), nearestTree: trees.reduce((m, t) => (len(sub(t.at, mid)) < len(sub(m.at, mid)) ? t : m), trees[0])?.id,
  } : null;
  return { id: o.id, type: o.type, level: w.level, wall: w.id, a: P3(a), b: P3(b), mid: P3(mid), width: o.width, height: r3(o.height), sill: r3(sill),
    sillAbs: r3(sillAbs), headAbs: r3(sillAbs + o.height), area: r3(o.width * o.height), exterior, roomA: inside, roomB: other, zone, facing, cls, reach, dist,
    planLabel: PLAN_LABEL[o.id] ?? null, swing: o.swing ?? null };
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
// ── house-board.json ────────────────────────────────────────────────────────
const houseBox = bbox(walls.filter((w) => w.envelope).flatMap((w) => [w.a, w.b]));
const siteBox = bbox(B.site.lot);
const board = {
  meta: {
    name: 'house board', source: 'building.json v1 (Memory Rooms trace of the builder plans A.04/A.05)', units: 'm',
    frame: 'plan frame: x = east, y = plan z = SOUTH-positive (screen-down, like SVG). building.json [x, z] copied straight; no rotation.',
    north: { bearingOfPlanUp: B.geo?.north ?? 0, note: 'plan-up (-y) points 14 deg east of true north; plan-east ~ 104 deg (E/ESE), plan-south ~ 194 deg (S/SSW, the street), plan-west ~ 284 deg (W/WNW).' },
    levels: levels.map((l) => ({ id: l.id, name: l.name, elevation: l.elevation, height: l.height, slab: l.slab ?? null })),
    wallFields: 'exterior = one face looks outside (no room, or an outdoor room) OR building.json exterior flag; envelope = the building.json flag; kind full|low|pier',
    openingFields: 'a/b = the opening span on the wall centreline; roomA = the inside room (or the room on the wall\'s right for internal), roomB = other room / outdoor room / "outside"',
    generatedBy: 'board.mjs', checks: issues.length ? issues : ['all openings land on their walls', 'all room outlines resolve to nodes and are simple'],
  },
  bounds: { house: houseBox, site: siteBox, all: bbox([...B.site.lot, ...walls.flatMap((w) => [w.a, w.b])]) },
  levels: levels.map((l) => ({
    id: l.id, name: l.name, elevation: l.elevation,
    rooms: rooms.filter((r) => r.level === l.id).map((r) => ({ id: r.id, name: r.name, level: r.level, kind: r.kind ?? 'room', polygon: r.poly.map(P3), area: r3(area(r.poly)) })),
    walls: walls.filter((w) => w.level === l.id).map((w) => ({ id: w.id, a: P3(w.a), b: P3(w.b), exterior: w.exterior, envelope: w.envelope, thickness: w.thickness, height: r3(w.height), kind: w.kind, left: w.rooms.left, right: w.rooms.right })),
    openings: openings.filter((o) => o.level === l.id).map((o) => ({ id: o.id, type: o.type, level: o.level, wall: o.wall, a: o.a, b: o.b, exterior: o.exterior, roomA: o.roomA, roomB: o.roomB, zone: o.zone, sill: o.sill, height: o.height, width: o.width, facing: o.facing?.compass ?? null, gameplay: o.cls })),
    voids: rooms.filter((r) => r.level === l.id && r.kind === 'void').map((r) => ({ id: r.id, polygon: r.poly.map(P3), over: 'foyer', note: 'double-height: no floor on this level; the foyer below is open to the first-floor ceiling' })),
  })),
  stairs: stairs.map((s) => ({ id: s.id, from: s.from, to: s.to, dir: s.dir, finish: s.finish ?? null, footprint: s.footprint.map(P3), foot: P3(s.foot), head: P3(s.head), footRoom: s.footRoom, footArea: s.footArea, headRoom: s.headRoom, steps: s.steps })),
  site: {
    lot: B.site.lot.map(P3),
    areas: (B.site.areas || []).map((a) => ({ id: a.id, kind: a.kind, polygon: a.outline.map(P3) })),
    fences: (B.site.fences || []).map((f) => ({ id: f.id, a: P3(f.line[0]), b: P3(f.line[1]), height: f.height, kind: f.kind })),
    trees: trees.map((t) => ({ id: t.id, at: P3(t.at), height: t.height, spread: t.spread })),
    structures: (B.site.features || []).filter((f) => ['canopy', 'retaining'].includes(f.id) || f.id.startsWith('pergola-post')).map((f) => ({ id: f.id, box: [P3([f.at[0] - f.size[0] / 2, f.at[1] - f.size[2] / 2]), P3([f.at[0] + f.size[0] / 2, f.at[1] + f.size[2] / 2])], bottom: f.y ?? 0, top: r3((f.y ?? 0) + f.size[1]) })),
    lowRoofs: lowRoofs.map((r) => ({ level: r.level, box: [r.min, r.max] })),
    planMarks: [{ id: 'meter-box', at: [0.315, 28.5], note: 'approx. "COMB. METERBOX" on A.04/A.06: outside face of the foyer west wall beside the entry (front)' },
      { id: 'manhole', at: [4.5, 27.2], level: 'first', note: 'approx. "MH" ceiling hatch on the landing (A.05)' },
      { id: 'laundry-chute', at: [2.2, 15.3], level: 'both', note: 'approx. "LDRY CHUTE": library hallway cupboard (first) -> laundry (ground)' }],
  },
};

const analysis = { issues, compassConvention: board.meta.north, zoneTotals, zoneLinks: ZONE_LINKS, openings, rooms: roomTable, openEdges: [...seenOE], edges, loops, paths, stairs: board.stairs, sight, counts, facadeTotals, canopyBox, lowRoofs };
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'house-board.json'), JSON.stringify(board, null, 1));
fs.writeFileSync(path.join(outDir, 'analysis.json'), JSON.stringify(analysis, null, 1));
console.log(`issues: ${issues.length ? issues.join('; ') : 'none'}`);
console.log(`rooms ${rooms.length}, walls ${walls.length}, openings ${openings.length}, stairs ${stairs.length}`);
