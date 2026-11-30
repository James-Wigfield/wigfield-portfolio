import { arc, polar } from './svg';
import { Ruled } from './Base';

/* ============================================================================
   KIT · FEASIBILITY — the verdict as dials + a stamp + the spikes that
   de-risk it. Every plan gets one, near the top.
     verdict { call: 'go' | 'spikes' | 'park' | 'no', label,
               dials: [{ k, v (0–1), val, scale: [..] }],
               spikes: [{ t, d, r }] }
   A dial's colour comes from how far round it is (low = go, mid = maybe,
   high = no), so effort, cost, risk and unknowns all read the same way.
   ========================================================================== */

const toneFor = (v) => (v < 0.34 ? 'go' : v < 0.67 ? 'maybe' : 'no');

export function Dial({ k, v, val, scale = [] }) {
  const cx = 80;
  const cy = 78;
  const r = 58;
  const tone = toneFor(v);
  const end = 180 + Math.max(0.02, Math.min(1, v)) * 180;
  const [nx, ny] = polar(cx, cy, r - 14, end);
  return (
    <svg className="ilp-dial" viewBox="0 0 160 124" role="img" aria-label={`${k}: ${val}`}>
      <path d={arc(cx, cy, r, 180, 360)} className="ilp-dial__track" />
      {scale.map((s, i) => {
        const a = 180 + (i / Math.max(1, scale.length - 1)) * 180;
        const [t1x, t1y] = polar(cx, cy, r - 6, a);
        const [t2x, t2y] = polar(cx, cy, r + 6, a);
        return <line key={s} x1={t1x} y1={t1y} x2={t2x} y2={t2y} className="ilp-dial__tick" />;
      })}
      <path d={arc(cx, cy, r, 180, end)} className="ilp-dial__val" data-tone={tone} data-b="draw" />
      <g data-b="fade">
        <line x1={cx} y1={cy} x2={nx} y2={ny} className="ilp-dial__needle" />
        <circle cx={cx} cy={cy} r={3.5} className="ilp-dial__hub" />
      </g>
      <text x={cx} y={cy + 26} textAnchor="middle" className="ilp-dial__val-t" data-b="fade">
        {val}
      </text>
      <text x={cx} y={cy + 43} textAnchor="middle" className="ilp-dial__k">
        {k}
      </text>
    </svg>
  );
}

const CALL = { go: 'go', spikes: 'maybe', park: 'later', no: 'no' };

export default function Feasibility({ verdict, compact }) {
  return (
    <div className="ilp-feaswrap">
      <div className="ilp-feas" data-compact={compact || undefined}>
        <div className="ilp-feas__dials">
          {verdict.dials.map((d) => (
            <Dial key={d.k} {...d} />
          ))}
        </div>
        <div className="ilp-feas__call">
          <span className="ilp-stamp" data-tone={CALL[verdict.call]} data-b="pop">
            <span className="ilp-stamp__k">Verdict</span>
            {verdict.label}
          </span>
          {verdict.spikes?.length > 0 && !compact && (
            <Ruled className="ilp-feas__spikes" items={verdict.spikes.map((s) => ({ t: s.t, d: s.d, r: s.r }))} />
          )}
        </div>
      </div>
    </div>
  );
}
