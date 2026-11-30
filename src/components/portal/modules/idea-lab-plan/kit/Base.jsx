import { useEffect, useRef } from 'react';
import { armBuild } from './motion';
import { agentOf } from './agents';

/* ============================================================================
   KIT · BASE — the pieces every plan page is made of.
     <Chapter>   a numbered sheet: big numeral, title, and a drafting title
                 block (sheet n/of, drawn by, rev, status)
     <Fig>       a drawn figure on a gridded sheet with corner marks, a
                 caption and its author; builds itself up on scroll
     <Text>      the only prose block: ≤ 40 words (the checker counts),
                 never two in a row
     <Dot>       tone as a small labelled dot (never a coloured box)
     <AgentMark> who drew it: the agent's glyph + name in its role colour
     <Glyph>     the agent glyphs (pencil, stack, lens, box, compass, nib, query)
     <Lines>     wrapped SVG text
   ========================================================================== */

export function Micro({ children, className = '' }) {
  return <span className={`ilp-micro ${className}`}>{children}</span>;
}

export function Dot({ tone = 'go', children }) {
  return (
    <span className="ilp-dot" data-tone={tone}>
      <i aria-hidden="true" />
      {children}
    </span>
  );
}

export function Text({ children, size, className = '' }) {
  return (
    <p className={`ilp-text ${className}`} data-text="" data-size={size}>
      {children}
    </p>
  );
}

const GLYPHS = {
  pencil: <path d="M4 20l1.2-4.6L15.6 5a1.8 1.8 0 012.5 0l.9.9a1.8 1.8 0 010 2.5L8.6 18.8 4 20zM13.8 6.8l3.4 3.4" />,
  stack: <path d="M4 8l8-4 8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4" />,
  lens: <path d="M10.5 4a6.5 6.5 0 110 13 6.5 6.5 0 010-13zM15.3 15.3L20 20" />,
  box: <path d="M4 7.5L12 4l8 3.5v9L12 20l-8-3.5v-9zM4 7.5l8 3.5 8-3.5M12 11v9" />,
  compass: <path d="M12 3v3M12 6l-6 14M12 6l6 14M7.6 15.5h8.8M12 3.5a1 1 0 100 .01" />,
  nib: <path d="M12 3l5 8-5 10-5-10 5-8zM12 3v9M12 12a1.2 1.2 0 100 .01M8 21h8" />,
  query: <path d="M8.5 9a3.5 3.5 0 117 0c0 2.2-3.5 2.6-3.5 5M12 18v.6M4 4l16 16" />,
};

export function Glyph({ name, size = 16, x, y, className = '' }) {
  const path = GLYPHS[name] || GLYPHS.stack;
  if (x !== undefined) {
    const s = size / 24;
    return (
      <g transform={`translate(${x - size / 2},${y - size / 2}) scale(${s})`} className={`ilp-glyph ${className}`}>
        {path}
      </g>
    );
  }
  return (
    <svg className={`ilp-glyph ${className}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {path}
    </svg>
  );
}

export function AgentMark({ id, label, quiet }) {
  const a = agentOf(id);
  return (
    <span className="ilp-agent" data-tone={a.tone} data-quiet={quiet || undefined}>
      <Glyph name={a.glyph} size={14} />
      {label ?? a.label}
    </span>
  );
}

/** Wrapped SVG text: one <text> with a tspan per line. */
export function Lines({ x, y, lines, lh = 14, className = '', anchor = 'start', b }) {
  return (
    <text x={x} y={y} className={className} textAnchor={anchor} data-b={b}>
      {lines.map((l, i) => (
        <tspan key={i} x={x} dy={i === 0 ? 0 : lh}>
          {l}
        </tspan>
      ))}
    </text>
  );
}

export function Fig({ n, caption, by, children, className = '', bare = false, id }) {
  const ref = useRef(null);
  useEffect(() => armBuild(ref.current), []);
  return (
    <figure className={`ilp-fig ${className}`} ref={ref} data-bare={bare || undefined} id={id}>
      <div className="ilp-fig__sheet">{children}</div>
      {caption && (
        <figcaption className="ilp-fig__cap">
          {n && <span className="ilp-fig__n">Fig {n}</span>}
          <span className="ilp-fig__t">{caption}</span>
          {by && <AgentMark id={by} quiet />}
        </figcaption>
      )}
    </figure>
  );
}

export function TitleBlock({ sheet, of, by, rev = 'A', status = 'draft', checked }) {
  const a = agentOf(by);
  return (
    <dl className="ilp-tblock" aria-label="Title block">
      <div>
        <dt>Sheet</dt>
        <dd>
          {sheet}
          <span>/{of}</span>
        </dd>
      </div>
      <div>
        <dt>Drawn</dt>
        <dd data-tone={a.tone}>{a.short}</dd>
      </div>
      <div>
        <dt>Rev</dt>
        <dd>{rev}</dd>
      </div>
      <div>
        <dt>{checked ? 'Checked' : 'Status'}</dt>
        <dd>{checked ? agentOf(checked).short : status}</dd>
      </div>
    </dl>
  );
}

export function Chapter({ id, n, of, kicker, title, by = 'editor', checked, rev, status, children }) {
  return (
    <section className="ilp-ch" id={`ch-${id}`} data-ch={id} aria-labelledby={`ch-${id}-t`}>
      <header className="ilp-ch__head">
        <span className="ilp-ch__n" aria-hidden="true">
          {n}
        </span>
        <div className="ilp-ch__titles">
          <Micro>{kicker}</Micro>
          <h2 className="ilp-ch__title" id={`ch-${id}-t`}>
            {title}
          </h2>
        </div>
        <TitleBlock sheet={n} of={of} by={by} rev={rev} status={status} checked={checked} />
      </header>
      <div className="ilp-ch__body">{children}</div>
    </section>
  );
}

/** A ruled list with plain mono counters and an optional tone dot per row. */
export function Ruled({ items, start = 1, className = '' }) {
  return (
    <ol className={`ilp-ruled ${className}`}>
      {items.map((it, i) => (
        <li key={it.t || i}>
          <span className="ilp-ruled__n">{String(start + i).padStart(2, '0')}</span>
          <span className="ilp-ruled__body">
            {it.tone && <Dot tone={it.tone}>{it.tag}</Dot>}
            <strong>{it.t}</strong>
            {it.d && <span className="ilp-ruled__d">{it.d}</span>}
          </span>
          {it.r && <span className="ilp-ruled__r">{it.r}</span>}
        </li>
      ))}
    </ol>
  );
}
