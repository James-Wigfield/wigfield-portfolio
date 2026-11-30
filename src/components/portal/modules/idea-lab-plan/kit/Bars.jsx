/* ============================================================================
   KIT · BARS — stacked horizontal bars for anything that adds up: monthly
   hosting cost, tokens per plan, reach per channel.
     rows  [{ label, sub?, parts: [{ k, v, tone }], note? }]
     unit  (v) => string      how a value reads ("$4", "70k")
     max   the value a full-width bar stands for (defaults to the biggest row)
   One legend for the whole chart; each segment carries its own value when
   there is room. HTML, so it reflows on a phone without shrinking text.
   ========================================================================== */

export default function Bars({ rows, unit = (v) => String(v), max, legend = true, total = true, className = '' }) {
  const sums = rows.map((r) => r.parts.reduce((s, p) => s + p.v, 0));
  const top = max || Math.max(...sums, 1);
  const keys = [];
  rows.forEach((r) => r.parts.forEach((p) => { if (!keys.find((k) => k.k === p.k)) keys.push(p); }));
  return (
    <div className={`ilp-bars ${className}`}>
      {rows.map((r, i) => (
        <div className="ilp-bars__row" key={r.label}>
          <div className="ilp-bars__label">
            <strong>{r.label}</strong>
            {r.sub && <span>{r.sub}</span>}
          </div>
          <div className="ilp-bars__track">
            <div className="ilp-bars__lane">
              <div className="ilp-bars__fill" data-b="grow" style={{ width: `${(sums[i] / top) * 100}%` }}>
                {r.parts.map((p) => (
                  <span
                    key={p.k}
                    className="ilp-bars__seg"
                    data-tone={p.tone}
                    style={{ flexGrow: p.v, flexBasis: 0 }}
                    title={`${p.k}: ${unit(p.v)}`}
                  >
                    {p.v / top > 0.09 && <em>{unit(p.v)}</em>}
                  </span>
                ))}
              </div>
            </div>
            {total && <span className="ilp-bars__sum">{r.note ?? unit(sums[i])}</span>}
          </div>
        </div>
      ))}
      {legend && (
        <ul className="ilp-bars__legend" aria-label="Legend">
          {keys.map((p) => (
            <li key={p.k}>
              <i data-tone={p.tone} aria-hidden="true" />
              {p.k}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
