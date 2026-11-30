import { useId } from 'react';
import { useWidth } from './useWidth';
import { agentOf } from './agents';
import { Glyph } from './Base';
import { wrap } from './svg';

/* ============================================================================
   KIT · ROSTER — the sub-agent team as a run: waves left → right (top → down
   on a phone). Agents in one wave run in parallel; waves run in sequence.
   The editor (main session) is the spine every brief leaves from and every
   finding comes back to.
     waves [{ label, sub, members: [{ id, label?, tok, small? }], editor? }]
       tok    rough thousands of tokens for that member
       small  true → still runs for a small idea (else skipped)
       editor a wave the editor does itself (no sub-agent)
   ========================================================================== */

function Member({ m, x, y }) {
  const a = agentOf(m.id);
  return (
    <g>
      <g data-b="pop" data-tone={a.tone}>
        <circle cx={x} cy={y} r={17} className="ilp-roster__disc" />
        <Glyph name={a.glyph} size={18} x={x} y={y} className="ilp-roster__glyph" />
      </g>
      <g data-b="fade">
        <text x={x + 24} y={y - 4} className="ilp-roster__name">
          {m.label || a.label}
        </text>
        <text x={x + 24} y={y + 9} className="ilp-roster__tok">
          ≈ {m.tok}k tokens
        </text>
        {!m.small && (
          <text x={x + 24} y={y + 21} className="ilp-roster__skip">
            skipped if small
          </text>
        )}
      </g>
    </g>
  );
}

export default function Roster({ waves, title = 'The sub-agent team' }) {
  const [ref, w] = useWidth();
  const uid = useId().replace(/:/g, '');
  if (!w) return <div ref={ref} className="ilp-measure" style={{ minHeight: 300 }} />;
  const narrow = w < 700;
  const total = waves.reduce((s, wv) => s + (wv.members || []).reduce((t, m) => t + m.tok, 0) + (wv.tok || 0), 0);

  if (!narrow) {
    const colW = w / waves.length;
    const maxN = Math.max(...waves.map((wv) => (wv.members || []).length), 1);
    const top = 62;
    const step = 64;
    const spineY = top + maxN * step + 18;
    const h = spineY + 52;
    return (
      <div ref={ref} className="ilp-measure">
        <svg className="ilp-svg ilp-roster" viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img" aria-label={title}>
          <defs>
            <marker id={`${uid}-a`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,1 L9,5 L0,9 z" className="ilp-arrowhead" data-tone="ink" />
            </marker>
          </defs>
          {/* wave headers + separators */}
          {waves.map((wv, i) => (
            <g key={wv.label} data-b="fade">
              {i > 0 && <line x1={i * colW} y1={4} x2={i * colW} y2={spineY - 10} className="ilp-roster__sep" />}
              <text x={i * colW + 12} y={18} className="ilp-roster__wave">
                {String(i + 1).padStart(2, '0')} · {wv.label}
              </text>
              <text x={i * colW + 12} y={33} className="ilp-roster__wsub">
                {wv.sub}
              </text>
            </g>
          ))}
          {/* the editor spine */}
          <line x1={8} y1={spineY} x2={w - 8} y2={spineY} className="ilp-roster__spine" data-b="draw" markerEnd={`url(#${uid}-a)`} />
          <text x={10} y={spineY + 20} className="ilp-roster__spinelabel" data-b="fade">
            Editor · the main session briefs every wave and merges what comes back
          </text>
          <text x={w - 10} y={spineY + 38} className="ilp-roster__total" textAnchor="end" data-b="fade">
            ≈ {total}k tokens · a full plan
          </text>
          {waves.map((wv, i) => {
            const x0 = i * colW;
            const ms = wv.members || [];
            if (!ms.length) {
              const lines = wrap(wv.editor, Math.floor((colW - 30) / 6.4));
              return (
                <g key={wv.label}>
                  <g data-b="pop">
                    <rect x={x0 + 12} y={spineY - 22 - lines.length * 13} width={colW - 24} height={lines.length * 13 + 12} rx={2} className="ilp-node" data-tone="ink" />
                    <text x={x0 + colW / 2} y={spineY - 12 - lines.length * 13 + 9} textAnchor="middle" className="ilp-node__label">
                      {lines.map((l, k) => (
                        <tspan key={k} x={x0 + colW / 2} dy={k ? 13 : 0}>
                          {l}
                        </tspan>
                      ))}
                    </text>
                  </g>
                  <line x1={x0 + colW / 2} y1={spineY - 10} x2={x0 + colW / 2} y2={spineY} className="ilp-roster__bus" data-b="draw" />
                </g>
              );
            }
            const bx = x0 + 12;
            const ys = ms.map((_, k) => top + k * step + 18);
            return (
              <g key={wv.label}>
                <line x1={bx} y1={spineY} x2={bx} y2={ys[0]} className="ilp-roster__bus" data-b="draw" />
                <line x1={bx + 6} y1={ys[0]} x2={bx + 6} y2={spineY - 4} className="ilp-roster__bus" data-dash="" data-b="fade" markerEnd={`url(#${uid}-a)`} />
                {ms.map((m, k) => (
                  <g key={`${m.id}-${k}`}>
                    <line x1={bx} y1={ys[k]} x2={bx + 18} y2={ys[k]} className="ilp-roster__bus" data-b="draw" />
                    <Member m={m} x={bx + 36} y={ys[k]} />
                  </g>
                ))}
                <text x={x0 + colW - 10} y={spineY - 6} textAnchor="end" className="ilp-roster__wtok" data-b="fade">
                  {ms.reduce((t, m) => t + m.tok, 0)}k
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  // narrow: waves stack downward, the spine runs down the left edge
  const sx = 12;
  const blocks = [];
  let y = 6;
  for (const wv of waves) {
    const ms = wv.members || [];
    blocks.push({ wv, y, ms });
    y += 40 + (ms.length ? ms.length * 50 : 34) + 12;
  }
  const h = y + 40;
  return (
    <div ref={ref} className="ilp-measure">
      <svg className="ilp-svg ilp-roster" viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img" aria-label={title}>
        <defs>
          <marker id={`${uid}-a`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,1 L9,5 L0,9 z" className="ilp-arrowhead" data-tone="ink" />
          </marker>
        </defs>
        <line x1={sx} y1={4} x2={sx} y2={h - 34} className="ilp-roster__spine" data-b="draw" markerEnd={`url(#${uid}-a)`} />
        {blocks.map(({ wv, y: by, ms }, i) => (
          <g key={wv.label}>
            <circle cx={sx} cy={by + 12} r={4} className="ilp-roster__knot" data-b="pop" />
            <text x={sx + 16} y={by + 16} className="ilp-roster__wave" data-b="fade">
              {String(i + 1).padStart(2, '0')} · {wv.label}
              <tspan className="ilp-roster__wsub" dx={8}>
                {wv.sub}
              </tspan>
            </text>
            {ms.length ? (
              ms.map((m, k) => {
                const my = by + 40 + k * 50 + 12;
                return (
                  <g key={`${m.id}-${k}`}>
                    <line x1={sx} y1={my} x2={sx + 30} y2={my} className="ilp-roster__bus" data-b="draw" />
                    <Member m={m} x={sx + 48} y={my} />
                  </g>
                );
              })
            ) : (
              <text x={sx + 16} y={by + 40 + 10} className="ilp-roster__editor" data-b="fade">
                Editor: {wv.editor}
              </text>
            )}
          </g>
        ))}
        <text x={sx + 16} y={h - 12} className="ilp-roster__total" data-b="fade">
          ≈ {total}k tokens · a full plan
        </text>
      </svg>
    </div>
  );
}
