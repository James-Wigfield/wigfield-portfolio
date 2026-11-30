import { useWidth } from './useWidth';
import { wrap, fit } from './svg';

/* ============================================================================
   KIT · DAY STRIP — the problem as a day in someone's life: a clock line with
   the moments that hurt marked on it.
     from, to   hours (e.g. 4, 15)
     events     [{ at (hour, decimal), t, d, tone }]   tone 'no' = the pain
   ========================================================================== */

const hh = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

export default function DayStrip({ from, to, events, title = 'A day with the problem' }) {
  const [ref, w] = useWidth();
  if (!w) return <div ref={ref} className="ilp-measure" style={{ minHeight: 150 }} />;
  const narrow = w < 520;
  if (narrow) {
    const rows = [];
    let y = 8;
    for (const e of events) {
      const d = wrap(e.d, fit(w - 76, 11));
      rows.push({ e, y, d });
      y += 22 + d.length * 14 + 10;
    }
    return (
      <div ref={ref} className="ilp-measure">
        <svg className="ilp-svg ilp-day" viewBox={`0 0 ${w} ${y}`} width={w} height={y} role="img" aria-label={title}>
          <line x1={50} y1={6} x2={50} y2={y - 6} className="ilp-day__axis" data-b="draw" />
          {rows.map(({ e, y: ry, d }) => (
            <g key={e.t} data-b="fade">
              <text x={40} y={ry + 13} textAnchor="end" className="ilp-day__clock">
                {hh(e.at)}
              </text>
              <circle cx={50} cy={ry + 9} r={5} className="ilp-day__pt" data-tone={e.tone} />
              <text x={64} y={ry + 13} className="ilp-day__t">
                {e.t}
              </text>
              {d.map((l, i) => (
                <text key={i} x={64} y={ry + 29 + i * 14} className="ilp-day__d">
                  {l}
                </text>
              ))}
            </g>
          ))}
        </svg>
      </div>
    );
  }
  const padX = 16;
  const x = (h) => padX + ((h - from) / (to - from)) * (w - padX * 2);
  const axisY = 70;
  const colW = (w - padX * 2) / events.length;
  const hours = [];
  for (let h = Math.ceil(from); h <= to; h += 1) hours.push(h);
  const h = 176;
  return (
    <div ref={ref} className="ilp-measure">
      <svg className="ilp-svg ilp-day" viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img" aria-label={title}>
        <line x1={padX} y1={axisY} x2={w - padX} y2={axisY} className="ilp-day__axis" data-b="draw" />
        {hours.map((hr) => (
          <g key={hr}>
            <line x1={x(hr)} y1={axisY - 4} x2={x(hr)} y2={axisY + 4} className="ilp-day__tick" />
            <text x={x(hr)} y={axisY + 18} textAnchor="middle" className="ilp-day__hr">
              {hr}
            </text>
          </g>
        ))}
        {events.map((e, i) => {
          const ex = x(e.at);
          const lx = padX + i * colW + 4;
          const d = wrap(e.d, fit(colW - 12, 11));
          return (
            <g key={e.t} data-b="fade">
              <path d={`M${ex},${axisY} V${axisY - 18} H${lx} V${16}`} className="ilp-day__lead" />
              <circle cx={ex} cy={axisY} r={6} className="ilp-day__pt" data-tone={e.tone} />
              <text x={lx + 6} y={28} className="ilp-day__clock">
                {hh(e.at)}
              </text>
              <text x={lx + 6} y={44} className="ilp-day__t">
                {e.t}
              </text>
              {d.map((l, k) => (
                <text key={k} x={lx + 6} y={axisY + 40 + k * 14} className="ilp-day__d">
                  {l}
                </text>
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
