import { useId } from 'react';
import { useWidth } from './useWidth';
import { wrap, fit } from './svg';
import { Lines } from './Base';

/* ============================================================================
   KIT · FLOW — a swimlane flow: who does what, in order, with loops.
   ----------------------------------------------------------------------------
     lanes  [{ id, label, tone }]            one band per actor
     steps  [{ id, lane, col, label, sub }]  col = reading order
     edges  [{ from, to, fp?, tp?, tone?, dash?, label? }]
            fp/tp = the port on each node: 'l' | 'r' | 't' | 'b'
     loops  [{ x: [colA, colB], lanes: [laneA, laneB], label, sub }]
            a handwritten label drawn inside a loop's square
   Wide boxes: lanes are rows, steps run left → right. Narrow boxes (phone):
   the same drawing transposed, lanes are columns and steps run downward.
   ========================================================================== */

const T = { l: 't', r: 'b', t: 'l', b: 'r' }; // port map when the drawing is transposed

function route(p1, d1, p2, d2, r = 7) {
  const H = (d) => d === 'l' || d === 'r';
  if (H(d1) && H(d2)) {
    const mx = (p1.x + p2.x) / 2;
    if (Math.abs(p1.y - p2.y) < 1) return `M${p1.x},${p1.y} H${p2.x}`;
    const sy = Math.sign(p2.y - p1.y);
    const sx1 = Math.sign(mx - p1.x) || 1;
    const sx2 = Math.sign(p2.x - mx) || 1;
    const rr = Math.min(r, Math.abs(p2.y - p1.y) / 2, Math.abs(mx - p1.x));
    return `M${p1.x},${p1.y} H${mx - sx1 * rr} Q${mx},${p1.y} ${mx},${p1.y + sy * rr} V${p2.y - sy * rr} Q${mx},${p2.y} ${mx + sx2 * rr},${p2.y} H${p2.x}`;
  }
  if (!H(d1) && !H(d2)) {
    const my = (p1.y + p2.y) / 2;
    if (Math.abs(p1.x - p2.x) < 1) return `M${p1.x},${p1.y} V${p2.y}`;
    const sx = Math.sign(p2.x - p1.x);
    const sy1 = Math.sign(my - p1.y) || 1;
    const sy2 = Math.sign(p2.y - my) || 1;
    const rr = Math.min(r, Math.abs(p2.x - p1.x) / 2, Math.abs(my - p1.y));
    return `M${p1.x},${p1.y} V${my - sy1 * rr} Q${p1.x},${my} ${p1.x + sx * rr},${my} H${p2.x - sx * rr} Q${p2.x},${my} ${p2.x},${my + sy2 * rr} V${p2.y}`;
  }
  if (H(d1)) {
    const sx = Math.sign(p2.x - p1.x) || 1;
    const sy = Math.sign(p2.y - p1.y) || 1;
    const rr = Math.min(r, Math.abs(p2.x - p1.x), Math.abs(p2.y - p1.y));
    return `M${p1.x},${p1.y} H${p2.x - sx * rr} Q${p2.x},${p1.y} ${p2.x},${p1.y + sy * rr} V${p2.y}`;
  }
  const sx = Math.sign(p2.x - p1.x) || 1;
  const sy = Math.sign(p2.y - p1.y) || 1;
  const rr = Math.min(r, Math.abs(p2.x - p1.x), Math.abs(p2.y - p1.y));
  return `M${p1.x},${p1.y} V${p2.y - sy * rr} Q${p1.x},${p2.y} ${p1.x + sx * rr},${p2.y} H${p2.x}`;
}

function layout(w, lanes, steps, narrow) {
  const cols = Math.max(...steps.map((s) => s.col)) + 1;
  const li = Object.fromEntries(lanes.map((l, i) => [l.id, i]));
  if (!narrow) {
    const padX = 6;
    const colW = (w - padX * 2) / cols;
    const nw = Math.min(colW - 10, 168);
    const labelMax = fit(nw - 10, 11);
    const subMax = fit(nw - 8, 9, 0.6);
    const laneH = 108;
    const top = 8;
    const nodes = {};
    for (const s of steps) {
      const cx = padX + s.col * colW + colW / 2;
      const cy = top + li[s.lane] * laneH + 60;
      const label = wrap(s.label, labelMax).slice(0, 3);
      const sub = wrap(s.sub, subMax).slice(0, 2);
      const nh = 12 + label.length * 13 + sub.length * 11;
      nodes[s.id] = { ...s, cx, cy, nw, nh, label, sub };
    }
    return { w, h: top + lanes.length * laneH + 6, nodes, narrow, laneH, top, colW, padX };
  }
  const head = 34;
  const laneW = w / lanes.length;
  const rowH = 84;
  const nw = Math.min(laneW - 10, 150);
  const labelMax = fit(nw - 10, 11);
  const nodes = {};
  for (const s of steps) {
    const cx = li[s.lane] * laneW + laneW / 2;
    const cy = head + s.col * rowH + 38;
    const label = wrap(s.label, labelMax).slice(0, 3);
    const sub = wrap(s.sub, fit(nw - 8, 9, 0.6)).slice(0, 2);
    const nh = 12 + label.length * 13 + sub.length * 11;
    nodes[s.id] = { ...s, cx, cy, nw, nh, label, sub };
  }
  return { w, h: head + cols * rowH + 4, nodes, narrow, laneW, head, rowH };
}

function port(n, d) {
  if (d === 'l') return { x: n.cx - n.nw / 2, y: n.cy };
  if (d === 'r') return { x: n.cx + n.nw / 2, y: n.cy };
  if (d === 't') return { x: n.cx, y: n.cy - n.nh / 2 };
  return { x: n.cx, y: n.cy + n.nh / 2 };
}

function FlowSvg({ L, lanes, edges, loops, title }) {
  const uid = useId().replace(/:/g, '');
  const tones = [...new Set(['ink3', ...edges.map((e) => e.tone).filter(Boolean)])];
  const laneTone = Object.fromEntries(lanes.map((l) => [l.id, l.tone]));
  return (
    <svg className="ilp-svg ilp-flow" viewBox={`0 0 ${L.w} ${L.h}`} width={L.w} height={L.h} role="img" aria-label={title}>
      <defs>
        {tones.map((t) => (
          <marker key={t} id={`${uid}-${t}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,1 L9,5 L0,9 z" className="ilp-arrowhead" data-tone={t} />
          </marker>
        ))}
      </defs>
      {/* lanes (bands first; their labels go on top of the edges, with a halo) */}
      {lanes.map((l, i) =>
        L.narrow ? (
          <rect key={l.id} x={i * L.laneW} y={0} width={L.laneW} height={L.h} className="ilp-lane" data-odd={i % 2 || undefined} />
        ) : (
          <rect key={l.id} x={0} y={L.top + i * L.laneH} width={L.w} height={L.laneH} className="ilp-lane" data-odd={i % 2 || undefined} />
        ),
      )}
      {/* edges */}
      {edges.map((e, i) => {
        const a = L.nodes[e.from];
        const b = L.nodes[e.to];
        if (!a || !b) return null;
        let fp = e.fp || 'r';
        let tp = e.tp || 'l';
        if (L.narrow) {
          fp = T[fp];
          tp = T[tp];
        }
        const d = route(port(a, fp), fp, port(b, tp), tp);
        const tone = e.tone || 'ink3';
        return (
          <path
            key={i}
            d={d}
            className="ilp-edge"
            data-tone={tone}
            data-dash={e.dash || undefined}
            markerEnd={`url(#${uid}-${tone})`}
            data-b={e.dash ? 'fade' : 'draw'}
          />
        );
      })}
      {lanes.map((l, i) =>
        L.narrow ? (
          <g key={l.id}>
            <Lines x={i * L.laneW + L.laneW / 2} y={13} lines={wrap(l.label, fit(L.laneW - 8, 8.5, 0.62)).slice(0, 2)} lh={11} anchor="middle" className="ilp-lane__label ilp-lane__label--halo" />
            <circle cx={i * L.laneW + L.laneW / 2} cy={L.head - 4} r={2.6} className="ilp-tonedot" data-tone={l.tone} />
          </g>
        ) : (
          <g key={l.id}>
            <circle cx={9} cy={L.top + i * L.laneH + 10} r={2.6} className="ilp-tonedot" data-tone={l.tone} />
            <text x={16} y={L.top + i * L.laneH + 13} className="ilp-lane__label ilp-lane__label--halo">
              {l.label}
            </text>
          </g>
        ),
      )}
      {/* loop labels */}
      {loops.map((lp) => {
        const a = Object.values(L.nodes).find((n) => n.col === lp.x[0] && n.lane === lp.lanes[0]);
        const b = Object.values(L.nodes).find((n) => n.col === lp.x[1] && n.lane === lp.lanes[1]);
        if (!a || !b) return null;
        const x = (a.cx + b.cx) / 2;
        const y = (a.cy + b.cy) / 2;
        return (
          <g key={lp.label} data-b="fade">
            <text x={x} y={y + 2} textAnchor="middle" className="ilp-hand ilp-loop__label">
              {lp.label}
            </text>
            {lp.sub && (
              <text x={x} y={y + 15} textAnchor="middle" className="ilp-loop__sub">
                {lp.sub}
              </text>
            )}
          </g>
        );
      })}
      {/* nodes */}
      {Object.values(L.nodes).map((n) => (
        <g key={n.id}>
          <g data-b="pop">
            <rect
              x={n.cx - n.nw / 2}
              y={n.cy - n.nh / 2}
              width={n.nw}
              height={n.nh}
              rx={2}
              className="ilp-node"
              data-tone={laneTone[n.lane]}
              data-strong={n.strong || undefined}
            />
            <Lines x={n.cx} y={n.cy - n.nh / 2 + 16} lines={n.label} lh={13} anchor="middle" className="ilp-node__label" />
            {n.sub.length > 0 && (
              <Lines x={n.cx} y={n.cy - n.nh / 2 + 16 + n.label.length * 13} lines={n.sub} lh={11} anchor="middle" className="ilp-node__sub" />
            )}
          </g>
        </g>
      ))}
    </svg>
  );
}

export default function Flow({ lanes, steps, edges, loops = [], narrowAt = 640, title = 'Flow diagram' }) {
  const [ref, w] = useWidth();
  const L = w > 0 ? layout(w, lanes, steps, w < narrowAt) : null;
  return (
    <div ref={ref} className="ilp-measure" style={L ? undefined : { minHeight: 240 }}>
      {L && <FlowSvg L={L} lanes={lanes} edges={edges} loops={loops} title={title} />}
    </div>
  );
}
