import { useId } from 'react';
import { useWidth } from './useWidth';
import { wrap, fit, softElbow } from './svg';
import { Lines } from './Base';

/* ============================================================================
   KIT · ARCHITECTURE — boxes in tiers, data flowing between them.
     tiers [{ id, label }]                          columns (rows on a phone)
     nodes [{ id, tier, slot, label, sub, kind, tone }]
            kind: 'client' (device) | 'svc' | 'store' (cylinder) | 'ext' (dashed)
     edges [{ from, to, label?, tone?, dash? }]
   ========================================================================== */

function Shape({ n }) {
  const x = n.cx - n.nw / 2;
  const y = n.cy - n.nh / 2;
  if (n.kind === 'store') {
    const e = 6;
    return (
      <g className="ilp-arch__store" data-tone={n.tone}>
        <path d={`M${x},${y + e} v${n.nh - 2 * e} a${n.nw / 2},${e} 0 0 0 ${n.nw},0 v${-(n.nh - 2 * e)}`} className="ilp-node" data-tone={n.tone} />
        <ellipse cx={n.cx} cy={y + e} rx={n.nw / 2} ry={e} className="ilp-node" data-tone={n.tone} />
      </g>
    );
  }
  if (n.kind === 'client') {
    return (
      <g>
        <rect x={x} y={y} width={n.nw} height={n.nh} rx={7} className="ilp-node" data-tone={n.tone} />
        <line x1={n.cx - 7} y1={y + 4} x2={n.cx + 7} y2={y + 4} className="ilp-arch__notch" />
      </g>
    );
  }
  return <rect x={x} y={y} width={n.nw} height={n.nh} rx={2} className="ilp-node" data-tone={n.tone} data-dash={n.kind === 'ext' || undefined} />;
}

function layout(w, tiers, nodes, narrow) {
  const ti = Object.fromEntries(tiers.map((t, i) => [t.id, i]));
  const out = {};
  if (!narrow) {
    const colW = w / tiers.length;
    const nw = Math.min(colW - Math.max(16, Math.min(64, colW * 0.28)), 180);
    const slots = Math.max(...nodes.map((n) => n.slot)) + 1;
    const rowH = 92;
    for (const n of nodes) {
      const label = wrap(n.label, fit(nw - 14, 12));
      const sub = wrap(n.sub, fit(nw - 14, 9.5, 0.6)).slice(0, 2);
      const nh = 18 + label.length * 14 + sub.length * 12 + (n.kind === 'store' ? 8 : 0);
      out[n.id] = { ...n, cx: ti[n.tier] * colW + colW / 2, cy: 46 + n.slot * rowH + 34, nw, nh, label, sub };
    }
    return { w, h: 46 + slots * rowH + 8, nodes: out, colW };
  }
  const rowGap = 46;
  let y = 8;
  const tierY = [];
  tiers.forEach((t) => {
    const ns = nodes.filter((n) => n.tier === t.id).sort((a, b) => a.slot - b.slot);
    const per = ns.length;
    const cw = (w - 8) / Math.max(per, 1);
    const nw = Math.min(cw - 10, 170);
    let tallest = 0;
    ns.forEach((n, k) => {
      const label = wrap(n.label, fit(nw - 12, 12));
      const sub = wrap(n.sub, fit(nw - 12, 9.5, 0.6)).slice(0, 2);
      const nh = 18 + label.length * 14 + sub.length * 12 + (n.kind === 'store' ? 8 : 0);
      tallest = Math.max(tallest, nh);
      out[n.id] = { ...n, cx: 4 + k * cw + cw / 2, cy: 0, nw, nh, label, sub };
    });
    tierY.push({ t, y, tallest });
    ns.forEach((n) => { out[n.id].cy = y + 20 + tallest / 2; });
    y += 20 + tallest + rowGap;
  });
  return { w, h: y - rowGap + 10, nodes: out, tierY };
}

export default function Arch({ tiers, nodes, edges, narrowAt = 640, title = 'Architecture' }) {
  const [ref, w] = useWidth();
  const uid = useId().replace(/:/g, '');
  if (!w) return <div ref={ref} className="ilp-measure" style={{ minHeight: 260 }} />;
  const narrow = w < narrowAt;
  const L = layout(w, tiers, nodes, narrow);
  const tones = [...new Set(['ink3', ...edges.map((e) => e.tone).filter(Boolean)])];
  return (
    <div ref={ref} className="ilp-measure">
      <svg className="ilp-svg ilp-arch" viewBox={`0 0 ${L.w} ${L.h}`} width={L.w} height={L.h} role="img" aria-label={title}>
        <defs>
          {tones.map((t) => (
            <marker key={t} id={`${uid}-${t}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,1 L9,5 L0,9 z" className="ilp-arrowhead" data-tone={t} />
            </marker>
          ))}
        </defs>
        {narrow
          ? L.tierY.map(({ t, y }) => (
            <g key={t.id}>
              <line x1={0} y1={y} x2={L.w} y2={y} className="ilp-arch__tierline" />
              <text x={2} y={y + 12} className="ilp-lane__label">
                {t.label}
              </text>
            </g>
          ))
          : tiers.map((t, i) => (
            <g key={t.id}>
              {i > 0 && <line x1={i * L.colW} y1={6} x2={i * L.colW} y2={L.h - 4} className="ilp-arch__tierline" />}
              <text x={i * L.colW + L.colW / 2} y={18} textAnchor="middle" className="ilp-lane__label">
                {t.label}
              </text>
            </g>
          ))}
        {edges.map((e, i) => {
          const a = L.nodes[e.from];
          const b = L.nodes[e.to];
          if (!a || !b) return null;
          let d;
          let mx;
          let my;
          if (!narrow) {
            const dir = Math.sign(b.cx - a.cx) || 1;
            if (Math.abs(b.cx - a.cx) < 2) {
              const sy = Math.sign(b.cy - a.cy);
              const x1 = a.cx;
              d = `M${x1},${a.cy + (sy * a.nh) / 2} V${b.cy - (sy * b.nh) / 2}`;
              mx = x1;
              my = (a.cy + b.cy) / 2;
            } else {
              const x1 = a.cx + (dir * a.nw) / 2;
              const x2 = b.cx - (dir * b.nw) / 2;
              d = softElbow(x1, a.cy + (e.dy || 0), x2, b.cy + (e.dy || 0));
              mx = (x1 + x2) / 2;
              my = (a.cy + b.cy) / 2 + (e.dy || 0);
            }
          } else {
            const dir = Math.sign(b.cy - a.cy) || 1;
            if (Math.abs(b.cy - a.cy) < 2) {
              const sx = Math.sign(b.cx - a.cx);
              d = `M${a.cx + (sx * a.nw) / 2},${a.cy} H${b.cx - (sx * b.nw) / 2}`;
              mx = (a.cx + b.cx) / 2;
              my = a.cy;
            } else {
              const y1 = a.cy + (dir * a.nh) / 2;
              const y2 = b.cy - (dir * b.nh) / 2;
              d = softElbow(a.cx + (e.dx || 0), y1, b.cx + (e.dx || 0), y2, 'y');
              mx = (a.cx + b.cx) / 2 + (e.dx || 0);
              my = (y1 + y2) / 2;
            }
          }
          const tone = e.tone || 'ink3';
          return (
            <g key={i}>
              <path d={d} className="ilp-edge" data-tone={tone} data-dash={e.dash || undefined} markerEnd={`url(#${uid}-${tone})`} data-b={e.dash ? 'fade' : 'draw'} />
              {e.label && (
                <text x={mx} y={my - 4} textAnchor="middle" className="ilp-edge__label" data-b="fade">
                  {e.label}
                </text>
              )}
            </g>
          );
        })}
        {Object.values(L.nodes).map((n) => (
          <g key={n.id} data-b="pop">
            <Shape n={n} />
            <Lines x={n.cx} y={n.cy - n.nh / 2 + 18 + (n.kind === 'store' ? 8 : 0)} lines={n.label} lh={14} anchor="middle" className="ilp-node__label ilp-node__label--lg" />
            {n.sub.length > 0 && <Lines x={n.cx} y={n.cy - n.nh / 2 + 18 + (n.kind === 'store' ? 8 : 0) + n.label.length * 14} lines={n.sub} lh={12} anchor="middle" className="ilp-node__sub" />}
          </g>
        ))}
      </svg>
    </div>
  );
}
