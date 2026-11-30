/* ============================================================================
   KIT · TIMELINE — the build path as a familiar Gantt: one row per
   milestone, a bar in sessions (or weeks), spikes as diamonds first, and a
   pencil tick where James checks the result before the next one starts.
     items [{ id, label, d?, len, tone?, spike?, check? }]
     unit  'session' | 'week'
   Rows run in sequence (each starts where the last ended) unless `at` is set.
   ========================================================================== */

export default function Timeline({ items, unit = 'session', legend, className = '' }) {
  const rows = [];
  let t = 0;
  for (const it of items) {
    const start = it.at ?? t;
    t = Math.max(t, start + it.len);
    rows.push({ ...it, start });
  }
  const total = t;
  const ticks = Array.from({ length: Math.floor(total) + 1 }, (_, i) => i);
  return (
    <div className="ilp-tlwrap">
      <div className={`ilp-tl ${className}`} style={{ '--tl-n': total }}>
        <div className="ilp-tl__axis" aria-hidden="true">
          <span className="ilp-tl__unit">{unit}s</span>
          <div className="ilp-tl__ticks">
            {ticks.map((i) => (
              <span key={i} style={{ left: `${(i / total) * 100}%` }}>
                {i}
              </span>
            ))}
          </div>
        </div>
        <ol className="ilp-tl__rows">
          {rows.map((r) => (
            <li key={r.id} className="ilp-tl__row" data-spike={r.spike || undefined}>
              <div className="ilp-tl__label">
                <span className="ilp-tl__id">{r.id}</span>
                <strong>{r.label}</strong>
                {r.d && <span className="ilp-tl__d">{r.d}</span>}
              </div>
              <div className="ilp-tl__track">
                {ticks.map((i) => (
                  <i key={i} className="ilp-tl__grid" style={{ left: `${(i / total) * 100}%` }} aria-hidden="true" />
                ))}
                <span
                  className="ilp-tl__bar"
                  data-tone={r.tone || 'blue'}
                  data-b="grow"
                  style={{ left: `${(r.start / total) * 100}%`, width: `${(r.len / total) * 100}%` }}
                >
                  {r.spike && <b className="ilp-tl__diamond" aria-hidden="true" />}
                  <em>
                    <b>{r.len}</b>
                    {r.len / total > 0.12 && <span> {r.len === 1 ? unit : `${unit}s`}</span>}
                  </em>
                </span>
                {r.check && (
                  <span className="ilp-tl__check ilp-hand" style={{ left: `${((r.start + r.len) / total) * 100}%` }} data-b="fade" title="You check it here">
                    ✓
                  </span>
                )}
              </div>
            </li>
          ))}
        </ol>
        {legend && (
          <ul className="ilp-tl__legend" aria-label="Key">
            {legend.map((l) => (
              <li key={l.label}>
                <i data-tone={l.tone} data-spike={l.spike || undefined} aria-hidden="true" />
                {l.label}
              </li>
            ))}
            <li>
              <span className="ilp-hand ilp-tl__legendcheck" aria-hidden="true">
                ✓
              </span>
              you check it
            </li>
          </ul>
        )}
      </div>
    </div>
  );
}
