import { useId, useMemo } from 'react';
import { BOARD } from './houseBoard';
import { OPENING_STYLE, NC, curvePath, valueAt } from './boardMath';

/* ============================================================================
   HOUSE HORROR · PLAN — data diagrams: the house as the board, the night's
   tension curve and the sound score. Text lives in HTML around them so it
   stays readable on a phone; the SVGs carry shape, light and colour only
   (plus room names on the board, which scrolls sideways on a phone).
   ========================================================================== */

const N = {
  bg: '#07090d',
  room: '#10151e',
  wet: '#0f1a22',
  hall: '#121823',
  garage: '#0d1016',
  line: 'rgba(232,230,225,0.38)',
  faint: 'rgba(232,230,225,0.12)',
  moon: '#9fb4d8',
  warm: '#f2a65a',
  red: '#d9533f',
  pale: '#cfcac0',
  dim: '#8a93a3',
  ink: '#e8e6e1',
};

/* ── the house as the board ─────────────────────────────────────────────── */
const BW = 1200;
const BH = 790;
const K = 27.5; // px per metre
const PAD_X = 78;
const XR = [-1.6, 11.2]; // plan x drawn (east is up on the board)
const YR = [-2.1, 36.9]; // plan y drawn (the street is on the right)
const PANEL = { first: 34, ground: 424 }; // panel tops

const TK = 24; // tall: px per metre
const TPAD = { x: 22, y: 46 };
const TALL = { w: TPAD.x * 2 + (XR[1] - XR[0]) * TK, h: TPAD.y + 24 + (YR[1] - YR[0]) * TK };

function useProject(orient) {
  const { min, max } = BOARD.bounds;
  return useMemo(() => {
    if (orient === 'tall') {
      // plan north up, as drawn by the builder: x east → right, y toward the street → down
      const p = () => ([x, y]) => [TPAD.x + (x - XR[0]) * TK, TPAD.y + (y - YR[0]) * TK];
      return { first: p(), ground: p(), tall: true };
    }
    const p = (lvl) => ([x, y]) => [PAD_X + (y - YR[0]) * K, PANEL[lvl] + (XR[1] - x) * K];
    const mid = PANEL.first + (XR[1] - (min[0] + max[0]) / 2) * K - PANEL.first;
    return { first: p('first'), ground: p('ground'), w: (YR[1] - YR[0]) * K, h: (XR[1] - XR[0]) * K, mid };
  }, [min, max, orient]);
}

const pip = (p, poly) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

/* an opening's midpoint, pushed `out` metres away from its inside room */
function openingAnchor(id, out = 0.85) {
  for (const lv of BOARD.levels) {
    const o = lv.openings.find((x) => x.id === id);
    if (!o) continue;
    const mid = [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2];
    const dx = o.b[0] - o.a[0];
    const dy = o.b[1] - o.a[1];
    const L = Math.hypot(dx, dy) || 1;
    let n = [-dy / L, dx / L];
    const room = lv.rooms.find((r) => r.id === o.r) ?? lv.voids.find((v) => v.id === o.r);
    if (room && pip([mid[0] + n[0] * 0.3, mid[1] + n[1] * 0.3], room.poly)) n = [-n[0], -n[1]];
    return { level: lv.id, at: [mid[0] + n[0] * out, mid[1] + n[1] * out] };
  }
  return null;
}

function roomAnchor(id) {
  for (const lv of BOARD.levels) {
    const r = lv.rooms.find((x) => x.id === id);
    if (r) return { level: lv.id, at: centre(r.poly), poly: r.poly };
  }
  return null;
}

const LABEL_AT = { 'passage-ff': [2.1, 21.2] };

const bbox = (poly) => {
  const xs = poly.map((q) => q[0]);
  const ys = poly.map((q) => q[1]);
  return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
};

const pts = (poly, f) => poly.map((q) => f(q).map((v) => v.toFixed(1)).join(',')).join(' ');
const centre = (poly) => {
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
};

export function HouseBoard({ layer = 'openings', marks, orient = 'wide', level = 'ground' }) {
  const uid = `hb${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const P = useProject(orient);
  const tall = orient === 'tall';
  const shows = (lvl) => !tall || lvl === level;
  const dimOpenings = layer !== 'openings';
  const fs = tall ? 13 : 14;
  return (
    <svg viewBox={tall ? `0 0 ${TALL.w} ${TALL.h}` : `0 0 ${BW} ${BH}`} data-orient={orient} className={`hhp-art hhp-art--board hhp-art--${orient}`} role="img" aria-label={`The house as the game board, both levels: ${layer === 'openings' ? 'openings by kind' : layer === 'routes' ? 'the creature’s routes outside and the order it tests openings' : 'hiding spots and the void’s sight line'}.`}>
      <defs>
        <pattern id={`${uid}-hatch`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="8" stroke={N.faint} strokeWidth="2" />
        </pattern>
        <radialGradient id={`${uid}-seen`} cx="0%" cy="50%" r="100%">
          <stop offset="0" stopColor={N.warm} stopOpacity="0.45" />
          <stop offset="1" stopColor={N.warm} stopOpacity="0.04" />
        </radialGradient>
        <marker id={`${uid}-arrow`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill={N.red} />
        </marker>
      </defs>
      <rect width={tall ? TALL.w : BW} height={tall ? TALL.h : BH} fill={N.bg} />
      {tall && (
        <g>
          <text x={TPAD.x} y="22" fill={N.ink} fontFamily="ui-monospace, monospace" fontSize="14" letterSpacing="3">{level === 'first' ? 'FIRST FLOOR' : 'GROUND FLOOR'}</text>
          <text x={TALL.w - TPAD.x} y="22" textAnchor="end" fill={N.dim} fontFamily="ui-monospace, monospace" fontSize="13" letterSpacing="2">BACK ↑</text>
          <text x={TALL.w - TPAD.x} y={TALL.h - 8} textAnchor="end" fill={N.dim} fontFamily="ui-monospace, monospace" fontSize="13" letterSpacing="2">STREET ↓</text>
        </g>
      )}
      {/* outside zones */}
      {!tall && ['first', 'ground'].map((lvl) => (
        <g key={lvl}>
          <text x={PAD_X + 4} y={PANEL[lvl] + 18} fill={N.ink} fontFamily="ui-monospace, monospace" fontSize="15" letterSpacing="3">{lvl === 'first' ? 'FIRST FLOOR' : 'GROUND FLOOR'}</text>
          <text x={PAD_X - 34} y={PANEL[lvl] + P.mid} fill={N.dim} fontFamily="ui-monospace, monospace" fontSize="13" letterSpacing="3" textAnchor="middle" transform={`rotate(-90 ${PAD_X - 34} ${PANEL[lvl] + P.mid})`}>BACK</text>
          <text x={PAD_X + P.w + 22} y={PANEL[lvl] + P.mid} fill={N.dim} fontFamily="ui-monospace, monospace" fontSize="13" letterSpacing="3" textAnchor="middle" transform={`rotate(90 ${PAD_X + P.w + 22} ${PANEL[lvl] + P.mid})`}>STREET</text>
          <line x1={PAD_X} x2={PAD_X + P.w} y1={PANEL[lvl] + P.h + 8} y2={PANEL[lvl] + P.h + 8} stroke={N.faint} />
        </g>
      ))}
      {!tall && <text x={PAD_X + P.w - 4} y={PANEL.first + 18} textAnchor="end" fill={N.dim} fontFamily="ui-monospace, monospace" fontSize="13" letterSpacing="2">COURTYARD SIDE ↑ · SIDE PATH ↓</text>}

      {/* the creature's outside loop (routes layer) */}
      {layer === 'routes' && marks?.routes && shows('ground') && (
        <g>
          <polygon points={pts(marks.routes.loop, P.ground)} fill="none" stroke={N.red} strokeWidth="2" strokeDasharray="2 9" strokeLinecap="round" opacity="0.85" />
          <polyline points={pts(marks.routes.stair, P.ground)} fill="none" stroke={N.red} strokeWidth="3" markerEnd={`url(#${uid}-arrow)`} />
        </g>
      )}

      {BOARD.levels.filter((lv) => shows(lv.id)).map((lv) => {
        const f = P[lv.id];
        return (
          <g key={lv.id}>
            {lv.rooms.map((rm) => {
              const outdoor = rm.kind === 'outdoor';
              const fill = outdoor ? 'none' : rm.kind === 'wet' ? N.wet : rm.kind === 'hall' ? N.hall : rm.kind === 'garage' ? N.garage : N.room;
              const [cx, cy] = f(LABEL_AT[rm.id] ?? centre(rm.poly));
              const [bw, bh] = bbox(rm.poly); // bw = plan x extent (screen height), bh = plan y extent (screen width)
              const small = tall ? (bw * TK < rm.label.length * 8 + 6 || bh * TK < 22) : (bh * K < rm.label.length * 8.6 + 8 || bw * K < 24);
              return (
                <g key={rm.id}>
                  <polygon points={pts(rm.poly, f)} fill={fill} stroke={N.line} strokeWidth={outdoor ? 1 : 1.4} strokeDasharray={outdoor ? '3 5' : undefined} />
                  {!small && <text x={cx} y={cy + 5} textAnchor="middle" fill={outdoor ? N.dim : '#b9bec8'} fontFamily="ui-monospace, monospace" fontSize={fs} letterSpacing="1">{rm.label}</text>}
                </g>
              );
            })}
            {lv.voids.map((v) => {
              const [cx, cy] = f(centre(v.poly));
              return (
                <g key={v.id}>
                  <polygon points={pts(v.poly, f)} fill={`url(#${uid}-hatch)`} stroke={N.line} strokeWidth="1.2" strokeDasharray="6 4" />
                  <text x={cx} y={cy + 5} textAnchor="middle" fill={N.dim} fontFamily="ui-monospace, monospace" fontSize="14" letterSpacing="2">VOID</text>
                </g>
              );
            })}
            {BOARD.stairs.map((s) => {
              if (lv.id === 'first' && s.id === 'external') return null;
              const show = lv.id === 'ground' || s.id === 'internal';
              if (!show) return null;
              const [a, b, c, d] = s.poly.map(f);
              const n = 9;
              return (
                <g key={s.id} opacity={lv.id === 'first' ? 0.5 : 1}>
                  <polygon points={[a, b, c, d].map((q) => q.join(',')).join(' ')} fill="none" stroke={N.pale} strokeWidth="1.2" />
                  {Array.from({ length: n }, (_, i) => {
                    const t = (i + 1) / (n + 1);
                    return <line key={i} x1={a[0] + (d[0] - a[0]) * t} y1={a[1] + (d[1] - a[1]) * t} x2={b[0] + (c[0] - b[0]) * t} y2={b[1] + (c[1] - b[1]) * t} stroke={N.pale} strokeWidth="1" opacity="0.6" />;
                  })}
                </g>
              );
            })}
            {lv.openings.map((o) => {
              const st = OPENING_STYLE[o.c];
              const [x1, y1] = f(o.a);
              const [x2, y2] = f(o.b);
              const keep = layer === 'routes' && o.ext && o.c !== 'high' && o.c !== 'inner';
              return (
                <line
                  key={o.id}
                  data-opening={o.id}
                  data-c={o.c}
                  x1={x1} y1={y1} x2={x2} y2={y2}
                  stroke={st.stroke}
                  strokeWidth={st.w}
                  strokeDasharray={st.dash}
                  strokeLinecap="butt"
                  opacity={(st.op ?? 1) * (dimOpenings && !keep ? 0.3 : 1)}
                />
              );
            })}
          </g>
        );
      })}

      {/* routes: climbs and the test order */}
      {layer === 'routes' && marks?.routes && (
        <g>
          {marks.routes.climbs.map((c) => {
            const s = c.stair ? BOARD.stairs.find((x) => x.id === c.stair) : null;
            const anc = s ? { level: 'first', at: [s.poly[2][0] + 0.9, s.poly[2][1] - 0.6] } : openingAnchor(c.id, 1.1);
            if (!anc || !shows(anc.level)) return null;
            const [x, y] = P[anc.level](anc.at);
            return (
              <g key={c.label}>
                <circle cx={x} cy={y} r="13" fill={N.bg} stroke={N.red} strokeWidth="2" />
                <path d={`M${x - 5} ${y + 4} L${x} ${y - 5} L${x + 5} ${y + 4}`} fill="none" stroke={N.red} strokeWidth="2" />
              </g>
            );
          })}
          {marks.routes.tests.map((t) => {
            const anc = openingAnchor(t.id, t.out ?? 0.85);
            if (!anc || !shows(anc.level)) return null;
            const [x, y] = P[anc.level](anc.at);
            return (
              <g key={t.id} data-test={t.id}>
                <circle cx={x} cy={y} r="13" fill={N.bg} stroke={N.red} strokeWidth="2.2" />
                <text x={x} y={y + 5} textAnchor="middle" fill={N.ink} fontFamily="ui-monospace, monospace" fontSize="14" fontWeight="700">{t.n}</text>
              </g>
            );
          })}
        </g>
      )}

      {/* hiding spots + the void's sight line */}
      {layer === 'hide' && marks?.hide && (
        <g>
          {shows(marks.sight.level) && (() => {
            const s = marks.sight;
            const f = P[s.level];
            const o = f(s.from);
            const a = f(s.seen[0]);
            const b = f(s.seen[1]);
            const h1 = f(s.hidden[0]);
            const h2 = f(s.hidden[1]);
            return (
              <g>
                <polygon points={`${o.join(',')} ${a.join(',')} ${b.join(',')}`} fill={`url(#${uid}-seen)`} />
                <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={N.warm} strokeWidth="5" />
                <line x1={h1[0]} y1={h1[1]} x2={h2[0]} y2={h2[1]} stroke={N.moon} strokeWidth="5" strokeDasharray="2 6" strokeLinecap="round" />
                <circle cx={o[0]} cy={o[1]} r="6" fill={N.warm} />
              </g>
            );
          })()}
          {marks.hide.map((h) => {
            const anc = roomAnchor(h.room);
            if (!anc || !shows(anc.level)) return null;
            const [cx, cy] = P[anc.level](anc.at);
            return (
              <g key={h.room} data-hide={h.room}>
                {h.spots.map((k, i) => {
                  const x = cx + (i - (h.spots.length - 1) / 2) * 30;
                  const y = cy + 22;
                  if (k === 'robe') return <g key={k}><rect x={x - 11} y={y - 8} width="22" height="16" rx="1.5" fill={N.bg} stroke={N.warm} strokeWidth="2" /><line x1={x} y1={y - 8} x2={x} y2={y + 8} stroke={N.warm} strokeWidth="1.6" /></g>;
                  if (k === 'bed') return <g key={k}><rect x={x - 12} y={y - 7} width="24" height="14" rx="2" fill={N.bg} stroke={N.warm} strokeWidth="2" /><rect x={x - 9} y={y - 4} width="6" height="8" rx="1" fill={N.warm} /></g>;
                  return <g key={k}><rect x={x - 8} y={y - 8} width="16" height="16" rx="1.5" fill={N.bg} stroke={N.warm} strokeWidth="2" /><circle cx={x + 3.5} cy={y} r="1.6" fill={N.warm} /></g>;
                })}
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );
}

/* ── the night: tension curve ───────────────────────────────────────────── */
export function NightCurve({ night, phases, others = [] }) {
  const uid = `nc${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const T = night.mins;
  const X = (t) => NC.x0 + (t / T) * (NC.x1 - NC.x0);
  const Y = (v) => NC.y1 - (v / 100) * (NC.y1 - NC.y0);
  const tScale = T / 22;
  return (
    <svg viewBox={`0 0 ${NC.w} ${NC.h}`} className="hhp-art hhp-art--curve" role="img" aria-label={`Tension curve for night ${night.n}, ${night.name}: it builds from waking, peaks at the breach and the hunt, and falls away at dawn.`}>
      <defs>
        <linearGradient id={`${uid}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={N.red} stopOpacity="0.55" />
          <stop offset="0.6" stopColor={N.red} stopOpacity="0.12" />
          <stop offset="1" stopColor={N.red} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${uid}-dawn`} x1="0" x2="1">
          <stop offset="0" stopColor={N.moon} stopOpacity="0" />
          <stop offset="1" stopColor={N.moon} stopOpacity="0.18" />
        </linearGradient>
      </defs>
      <rect width={NC.w} height={NC.h} fill={N.bg} />
      {phases.map((ph, i) => (
        <rect key={ph.id} x={X(ph.from * tScale)} y={NC.y0} width={X(ph.to * tScale) - X(ph.from * tScale)} height={NC.y1 - NC.y0} fill={i % 2 ? '#0b0e14' : '#090b10'} />
      ))}
      <rect x={X(21 * tScale)} y={NC.y0} width={X(T) - X(21 * tScale)} height={NC.y1 - NC.y0} fill={`url(#${uid}-dawn)`} />
      {[25, 50, 75, 100].map((v) => (
        <line key={v} x1={NC.x0} x2={NC.x1} y1={Y(v)} y2={Y(v)} stroke={N.faint} strokeDasharray={v === 100 ? '' : '2 6'} />
      ))}
      {others.map((o) => (
        <path key={o.n} d={curvePath(o.curve.map(([t, v]) => [(t / o.mins) * T, v]), T)} fill="none" stroke={N.ink} strokeOpacity="0.16" strokeWidth="1.4" />
      ))}
      <path d={curvePath(night.curve, T, true)} fill={`url(#${uid}-fill)`} />
      <path d={curvePath(night.curve, T)} fill="none" stroke={N.ink} strokeWidth="2.4" />
      {night.events.map(([t], i) => {
        const v = valueAt(night.curve, t);
        return (
          <g key={i}>
            <line x1={X(t)} x2={X(t)} y1={Y(v) + 12} y2={NC.y1} stroke={N.red} strokeOpacity="0.35" strokeDasharray="2 4" />
          </g>
        );
      })}
      <line x1={NC.x0} x2={NC.x1} y1={NC.y1} y2={NC.y1} stroke={N.line} />
    </svg>
  );
}

/* ── the sound score: one lane per layer ────────────────────────────────── */
const LANE_TONE = { warm: N.warm, pale: N.pale, moon: N.moon, red: N.red };
const LW = 1000;
const LH = 56;

export function SoundLane({ lane, T = 22, events = [] }) {
  const uid = `sl${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const X = (t) => (t / T) * LW;
  const c = LANE_TONE[lane.tone] || N.pale;
  let body = null;
  if (lane.pts) {
    const top = lane.pts.map(([t, a]) => `${X(t).toFixed(1)},${(LH / 2 - a * (LH / 2 - 3)).toFixed(1)}`);
    const bot = [...lane.pts].reverse().map(([t, a]) => `${X(t).toFixed(1)},${(LH / 2 + a * (LH / 2 - 3)).toFixed(1)}`);
    body = <polygon points={[...top, ...bot].join(' ')} fill={`url(#${uid}-g)`} stroke={c} strokeOpacity="0.7" strokeWidth="1" vectorEffect="non-scaling-stroke" />;
  } else if (lane.spikes) {
    body = lane.spikes.map((t) => {
      const big = lane.big?.includes(t);
      const a = big ? LH / 2 - 2 : LH / 2 - 12;
      return <line key={t} x1={X(t)} x2={X(t)} y1={LH / 2 - a} y2={LH / 2 + a} stroke={c} strokeWidth={big ? 4 : 2.4} strokeDasharray={lane.dashed ? '3 3' : undefined} vectorEffect="non-scaling-stroke" />;
    });
  }
  return (
    <svg viewBox={`0 0 ${LW} ${LH}`} preserveAspectRatio="none" className="hhp-lane__svg" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c} stopOpacity="0.15" />
          <stop offset="0.5" stopColor={c} stopOpacity="0.55" />
          <stop offset="1" stopColor={c} stopOpacity="0.15" />
        </linearGradient>
      </defs>
      <rect width={LW} height={LH} fill={N.bg} />
      <line x1="0" x2={LW} y1={LH / 2} y2={LH / 2} stroke={N.faint} vectorEffect="non-scaling-stroke" />
      {events.map((t) => <line key={t} x1={X(t)} x2={X(t)} y1="0" y2={LH} stroke={N.red} strokeOpacity="0.18" vectorEffect="non-scaling-stroke" />)}
      {body}
    </svg>
  );
}

/* ── idea 3: a memory palace, the route drawn on the real ground floor ───── */
export function PalacePlan({ route = [] }) {
  const uid = `pp${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const PW = 1200;
  const PH = 502;
  const k = 29;
  const lv = BOARD.levels.find((l) => l.id === 'ground');
  const f = ([x, y]) => [40 + (y - 0) * k, 52 + (XR[1] - 0.6 - x) * k];
  const pts2 = route.map((r) => {
    const room = lv.rooms.find((x) => x.id === r.room);
    return { ...r, at: room ? f(centre(room.poly)) : [0, 0] };
  });
  return (
    <svg viewBox={`0 0 ${PW} ${PH}`} className="hhp-art" role="img" aria-label="Memory palace: a walking route of five numbered study cards through the real ground-floor plan.">
      <defs>
        <marker id={`${uid}-a`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M0 0 L10 5 L0 10 z" fill={N.warm} />
        </marker>
      </defs>
      <rect width={PW} height={PH} fill={N.bg} />
      {lv.rooms.map((rm) => (
        <polygon key={rm.id} points={pts(rm.poly, f)} fill={rm.kind === 'outdoor' ? 'none' : N.room} stroke={N.line} strokeWidth="1.2" strokeDasharray={rm.kind === 'outdoor' ? '3 5' : undefined} />
      ))}
      <polyline points={pts2.map((p) => p.at.map((v) => v.toFixed(1)).join(',')).join(' ')} fill="none" stroke={N.warm} strokeWidth="2.4" strokeDasharray="2 9" strokeLinecap="round" markerMid={`url(#${uid}-a)`} />
      {pts2.map((p) => (
        <g key={p.n} transform={`translate(${p.at[0]} ${p.at[1]})`}>
          <rect x="-58" y="-46" width="116" height="40" rx="3" fill="#f1ece2" />
          <text x="-48" y="-21" fill="#2b2620" fontFamily="'Cormorant Garamond', Georgia, serif" fontSize="20">{p.t}</text>
          <circle r="11" fill={N.bg} stroke={N.warm} strokeWidth="2" />
          <text y="4.5" textAnchor="middle" fill={N.ink} fontFamily="ui-monospace, monospace" fontSize="13" fontWeight="700">{p.n}</text>
        </g>
      ))}
      <text x="40" y="30" fill={N.dim} fontFamily="ui-monospace, monospace" fontSize="14" letterSpacing="2">GROUND FLOOR · ONE ROUTE PER UNIT</text>
    </svg>
  );
}
