import { useId } from 'react';
import { useWidth } from './useWidth';
import { wrap, fit, polar } from './svg';
import { Lines } from './Base';

/* ============================================================================
   KIT · CYCLE — a loop drawn as a loop: steps round a circle, clockwise, and
   one exit that leaves it (e.g. pick → revise → … → pick, until "approve").
     steps  [{ id, label, sub, tone }]   steps[0] is where the exit leaves
     exit   [{ label, sub, tone }]       1–2 boxes outside the circle
     centre { label, sub }               handwritten, in the middle
   Wide: the exit leaves to the right. Narrow: it leaves downward.
   ========================================================================== */

export default function Cycle({ steps, exit = [], centre, title = 'A loop' }) {
  const [ref, w] = useWidth();
  const uid = useId().replace(/:/g, '');
  if (!w) return <div ref={ref} className="ilp-measure" style={{ minHeight: 340 }} />;
  const narrow = w < 640;
  const nw = narrow ? Math.min(112, w * 0.32) : 132;
  const r = narrow ? Math.min((w - nw) / 2 - 4, 150) : 150;
  const cx = narrow ? w / 2 : Math.max(r + nw / 2 + 10, w * 0.34);
  const cy = r + 40;
  const start = narrow ? 90 : 0;
  const n = steps.length;
  const nodes = steps.map((s, i) => {
    const a = start + (i * 360) / n;
    const [x, y] = polar(cx, cy, r, a);
    const label = wrap(s.label, fit(nw - 12, 11));
    const sub = s.sub ? wrap(s.sub, fit(nw - 10, 9, 0.6)).slice(0, 2) : [];
    return { ...s, a, x, y, label, sub, h: 12 + label.length * 13 + sub.length * 11 };
  });
  // arcs between neighbours, trimmed so they start and end clear of the boxes
  const gap = narrow ? 30 : 24;
  const arcs = nodes.map((nd, i) => {
    const a0 = nd.a + gap;
    const a1 = nodes[(i + 1) % n].a + (i + 1 === n ? 360 : 0) - gap;
    const [x0, y0] = polar(cx, cy, r, a0);
    const [x1, y1] = polar(cx, cy, r, a1);
    return `M${x0.toFixed(1)},${y0.toFixed(1)} A${r},${r} 0 0 1 ${x1.toFixed(1)},${y1.toFixed(1)}`;
  });
  // exit boxes
  const ex = exit.map((e, i) => {
    const label = wrap(e.label, fit(nw - 12, 11));
    const sub = e.sub ? wrap(e.sub, fit(nw - 10, 9, 0.6)).slice(0, 2) : [];
    const h = 12 + label.length * 13 + sub.length * 11;
    if (narrow) return { ...e, label, sub, h, x: cx, y: cy + r + 70 + i * 74 };
    return { ...e, label, sub, h, x: Math.min(w - nw / 2 - 6, cx + r + nw + 110), y: cy + i * 82 };
  });
  const H = narrow ? (ex.length ? ex[ex.length - 1].y + 40 : cy + r + 50) : cy + r + 46;
  const first = nodes[0];
  const box = (b, key, tone) => (
    <g key={key} data-b="pop">
      <rect x={b.x - nw / 2} y={b.y - b.h / 2} width={nw} height={b.h} rx={2} className="ilp-node" data-tone={tone || b.tone} />
      <Lines x={b.x} y={b.y - b.h / 2 + 16} lines={b.label} lh={13} anchor="middle" className="ilp-node__label" />
      {b.sub.length > 0 && <Lines x={b.x} y={b.y - b.h / 2 + 16 + b.label.length * 13} lines={b.sub} lh={11} anchor="middle" className="ilp-node__sub" />}
    </g>
  );
  return (
    <div ref={ref} className="ilp-measure">
      <svg className="ilp-svg ilp-cycle" viewBox={`0 0 ${w} ${H}`} width={w} height={H} role="img" aria-label={title}>
        <defs>
          <marker id={`${uid}-p`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,1 L9,5 L0,9 z" className="ilp-arrowhead" data-tone="pencil" />
          </marker>
          <marker id={`${uid}-i`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,1 L9,5 L0,9 z" className="ilp-arrowhead" data-tone="ink3" />
          </marker>
        </defs>
        <circle cx={cx} cy={cy} r={r} className="ilp-cycle__track" />
        {arcs.map((d, i) => (
          <path key={i} d={d} className="ilp-edge" data-tone="pencil" markerEnd={`url(#${uid}-p)`} data-b="draw" />
        ))}
        {centre && (
          <g data-b="fade">
            <Lines x={cx} y={cy - (narrow ? 24 : 54)} lines={wrap(centre.label, narrow ? 10 : 16)} lh={20} anchor="middle" className="ilp-hand ilp-cycle__centre" />
            {centre.sub && (
              <text x={cx} y={cy + (narrow ? 46 : 52)} textAnchor="middle" className="ilp-cycle__sub">
                {centre.sub}
              </text>
            )}
          </g>
        )}
        {ex.length > 0 &&
          (narrow ? (
            <path d={`M${first.x},${first.y + first.h / 2} V${ex[0].y - ex[0].h / 2}`} className="ilp-edge" data-tone="ink3" markerEnd={`url(#${uid}-i)`} data-b="draw" />
          ) : (
            <path d={`M${first.x + nw / 2},${first.y} H${ex[0].x - nw / 2}`} className="ilp-edge" data-tone="ink3" markerEnd={`url(#${uid}-i)`} data-b="draw" />
          ))}
        {ex.length > 1 && (
          <path d={`M${ex[0].x},${ex[0].y + ex[0].h / 2} V${ex[1].y - ex[1].h / 2}`} className="ilp-edge" data-tone="ink3" markerEnd={`url(#${uid}-i)`} data-b="draw" />
        )}
        {ex.length > 0 && (
          <text
            x={narrow ? first.x + 8 : (first.x + nw / 2 + ex[0].x - nw / 2) / 2}
            y={narrow ? (first.y + first.h / 2 + ex[0].y - ex[0].h / 2) / 2 + 4 : first.y - 8}
            textAnchor={narrow ? 'start' : 'middle'}
            className="ilp-edge__label"
            data-b="fade"
          >
            when happy
          </text>
        )}
        {nodes.map((nd) => box(nd, nd.id))}
        {ex.map((e, i) => box(e, `ex${i}`))}
      </svg>
    </div>
  );
}
