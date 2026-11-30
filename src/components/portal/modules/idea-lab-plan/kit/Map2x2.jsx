import { useWidth } from './useWidth';
import { wrap } from './svg';

/* ============================================================================
   KIT · 2 × 2 MAP — where the idea sits among what already exists.
     x, y      { lo, hi, label }       the two axes (0 → 1)
     quads     [tl, tr, bl, br]        optional quadrant names
     points    [{ label, x, y, us? }]  us = this idea (circled in pencil)
   ========================================================================== */

export default function Map2x2({ x, y, quads = [], points, title = 'Market map' }) {
  const [ref, w] = useWidth();
  if (!w) return <div ref={ref} className="ilp-measure" style={{ minHeight: 280 }} />;
  const size = Math.min(w, 460);
  const padL = 18;
  const padB = 30;
  const plot = size - padL - 8;
  const h = plot + padB + 8;
  const px = (v) => padL + v * plot;
  const py = (v) => 8 + (1 - v) * plot;
  const qpos = [
    [px(0.02), py(0.97), 'start'],
    [px(0.98), py(0.97), 'end'],
    [px(0.02), py(0.05), 'start'],
    [px(0.98), py(0.05), 'end'],
  ];
  return (
    <div ref={ref} className="ilp-measure ilp-map">
      <svg className="ilp-svg" viewBox={`0 0 ${size} ${h}`} width={size} height={h} role="img" aria-label={title}>
        <rect x={padL} y={8} width={plot} height={plot} className="ilp-map__field" />
        <line x1={px(0.5)} y1={8} x2={px(0.5)} y2={8 + plot} className="ilp-map__axis" data-b="draw" />
        <line x1={padL} y1={py(0.5)} x2={padL + plot} y2={py(0.5)} className="ilp-map__axis" data-b="draw" />
        {quads.map((q, i) =>
          q ? (
            <text key={q} x={qpos[i][0]} y={qpos[i][1] + (i < 2 ? 10 : 0)} textAnchor={qpos[i][2]} className="ilp-map__quad">
              {q}
            </text>
          ) : null,
        )}
        <text x={padL} y={h - 8} className="ilp-map__ax">
          ← {x.lo}
        </text>
        <text x={padL + plot} y={h - 8} textAnchor="end" className="ilp-map__ax">
          {x.hi} →
        </text>
        <text x={padL - 6} y={8 + plot} transform={`rotate(-90 ${padL - 6} ${8 + plot})`} className="ilp-map__ax">
          ← {y.lo}
        </text>
        <text x={padL - 6} y={8} transform={`rotate(-90 ${padL - 6} 8)`} textAnchor="end" className="ilp-map__ax">
          {y.hi} →
        </text>
        {points.map((p) => {
          const cx = px(p.x);
          const cy = py(p.y);
          const right = p.x < 0.66;
          const lines = wrap(p.label, size < 420 ? 14 : 20);
          return (
            <g key={p.label} data-b="pop">
              {p.us && <ellipse cx={cx} cy={cy} rx={15} ry={11} className="ilp-map__ring" transform={`rotate(-12 ${cx} ${cy})`} />}
              <circle cx={cx} cy={cy} r={p.us ? 5 : 4} className="ilp-map__pt" data-us={p.us || undefined} />
              <text x={right ? cx + (p.us ? 20 : 9) : cx - (p.us ? 20 : 9)} y={cy + 4 - ((lines.length - 1) * 12) / 2} textAnchor={right ? 'start' : 'end'} className={p.us ? 'ilp-map__us' : 'ilp-map__label'}>
                {lines.map((l, i) => (
                  <tspan key={i} x={right ? cx + (p.us ? 20 : 9) : cx - (p.us ? 20 : 9)} dy={i ? 12 : 0}>
                    {l}
                  </tspan>
                ))}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
