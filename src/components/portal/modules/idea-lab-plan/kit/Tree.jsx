import { useWidth } from './useWidth';
import { wrap, fit } from './svg';
import { Lines } from './Base';

/* ============================================================================
   KIT · TREE — the pages and features map: a classic sitemap, root on top,
   one column per area, pages hanging off it. A user flow is the pencil
   numbers (1 → 2 → 3) on the pages a visitor passes through in order.
     root   { label, sub }
     groups [{ label, tone, pages: [{ id, label, sub, step? }] }]
   On a phone the same tree is drawn as an indented outline.
   ========================================================================== */

function Page({ x, y, wdt, p, tone }) {
  const label = wrap(p.label, fit(wdt - 16, 11.5));
  const sub = p.sub ? wrap(p.sub, fit(wdt - 16, 9, 0.6)).slice(0, 2) : [];
  const h = 12 + label.length * 13 + sub.length * 11;
  return (
    <g>
      <g data-b="pop">
        <rect x={x} y={y} width={wdt} height={h} rx={2} className="ilp-node" data-tone={tone} data-soft="" />
        <Lines x={x + 8} y={y + 16} lines={label} lh={13} className="ilp-node__label ilp-node__label--left" />
        {sub.length > 0 && <Lines x={x + 8} y={y + 16 + label.length * 13} lines={sub} lh={11} className="ilp-node__sub ilp-node__sub--left" />}
      </g>
      {p.step && (
        <g data-b="pop">
          <circle cx={x + wdt - 2} cy={y + 2} r={9} className="ilp-step" />
          <text x={x + wdt - 2} y={y + 6.5} textAnchor="middle" className="ilp-step__n">
            {p.step}
          </text>
        </g>
      )}
    </g>
  );
}

const pageH = (p, wdt) => 12 + wrap(p.label, fit(wdt - 16, 11.5)).length * 13 + (p.sub ? wrap(p.sub, fit(wdt - 16, 9, 0.6)).slice(0, 2).length * 11 : 0);

export default function Tree({ root, groups, narrowAt = 620, title = 'Pages and features' }) {
  const [ref, w] = useWidth();
  if (!w) return <div ref={ref} className="ilp-measure" style={{ minHeight: 240 }} />;
  const narrow = w < narrowAt;

  if (!narrow) {
    const colW = w / groups.length;
    const rootW = Math.min(240, w - 20);
    const rootH = root.sub ? 46 : 32;
    const busY = 14 + rootH + 18;
    const gy = busY + 18;
    const pw = Math.min(colW - 38, 220);
    let maxY = 0;
    const cols = [];
    groups.forEach((g, i) => {
      const x0 = i * colW + (colW - pw - 20) / 2;
      const pages = [];
      let y = gy + 38;
      for (const p of g.pages) {
        const h = pageH(p, pw);
        pages.push({ p, y, h });
        y += h + 12;
      }
      if (y > maxY) maxY = y;
      cols.push({ g, x0, pages, cx: i * colW + colW / 2 });
    });
    const h = maxY + 4;
    return (
      <div ref={ref} className="ilp-measure">
        <svg className="ilp-svg ilp-tree" viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img" aria-label={title}>
          <g data-b="pop">
            <rect x={w / 2 - rootW / 2} y={14} width={rootW} height={rootH} rx={2} className="ilp-node" data-tone="ink" data-strong="" />
            <text x={w / 2} y={14 + 20} textAnchor="middle" className="ilp-node__label ilp-node__label--lg">
              {root.label}
            </text>
            {root.sub && (
              <text x={w / 2} y={14 + 35} textAnchor="middle" className="ilp-node__sub">
                {root.sub}
              </text>
            )}
          </g>
          <path d={`M${w / 2},${14 + rootH} V${busY} M${cols[0].cx},${busY} H${cols[cols.length - 1].cx}`} className="ilp-tree__line" data-b="draw" />
          {cols.map(({ g, x0, pages, cx }) => (
            <g key={g.label}>
              <path d={`M${cx},${busY} V${gy}`} className="ilp-tree__line" data-b="draw" />
              <g data-b="fade">
                <circle cx={cx} cy={gy + 6} r={3} className="ilp-tonedot" data-tone={g.tone} />
                <text x={cx} y={gy + 26} textAnchor="middle" className="ilp-tree__group">
                  {g.label}
                </text>
              </g>
              <path
                d={`M${x0 + 8},${gy + 32} V${pages[pages.length - 1].y + 14} ${pages.map((pg) => `M${x0 + 8},${pg.y + 14} H${x0 + 20}`).join(' ')}`}
                className="ilp-tree__line"
                data-b="draw"
              />
              {pages.map((pg) => (
                <Page key={pg.p.id} x={x0 + 20} y={pg.y} wdt={pw} p={pg.p} tone={g.tone} />
              ))}
            </g>
          ))}
        </svg>
      </div>
    );
  }

  // narrow: an indented outline
  const pw = w - 50;
  let y = 6;
  const rootY = y;
  y += 40;
  const rows = [];
  for (const g of groups) {
    const gyy = y;
    y += 26;
    const pages = [];
    for (const p of g.pages) {
      const h = pageH(p, pw);
      pages.push({ p, y, h });
      y += h + 10;
    }
    y += 6;
    rows.push({ g, gyy, pages });
  }
  const h = y;
  return (
    <div ref={ref} className="ilp-measure">
      <svg className="ilp-svg ilp-tree" viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img" aria-label={title}>
        <g data-b="pop">
          <rect x={2} y={rootY} width={Math.min(w - 4, 260)} height={30} rx={2} className="ilp-node" data-tone="ink" data-strong="" />
          <text x={12} y={rootY + 19} className="ilp-node__label ilp-node__label--left ilp-node__label--lg">
            {root.label}
          </text>
        </g>
        <path d={`M12,${rootY + 30} V${rows[rows.length - 1].gyy + 10}`} className="ilp-tree__line" data-b="draw" />
        {rows.map(({ g, gyy, pages }) => (
          <g key={g.label}>
            <path d={`M12,${gyy + 10} H24`} className="ilp-tree__line" data-b="draw" />
            <circle cx={28} cy={gyy + 10} r={3} className="ilp-tonedot" data-tone={g.tone} />
            <text x={36} y={gyy + 14} className="ilp-tree__group">
              {g.label}
            </text>
            <path d={`M28,${gyy + 16} V${pages[pages.length - 1].y + 12} ${pages.map((pg) => `M28,${pg.y + 12} H40`).join(' ')}`} className="ilp-tree__line" data-b="draw" />
            {pages.map((pg) => (
              <Page key={pg.p.id} x={42} y={pg.y} wdt={pw - 4} p={pg.p} tone={g.tone} />
            ))}
          </g>
        ))}
      </svg>
    </div>
  );
}
