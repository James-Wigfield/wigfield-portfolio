import { useId } from 'react';
import { line, rect, ellipse, hachure, arrow } from './sketch';

/* ============================================================================
   IDEAS LAB · PLAN — the drawing kit behind the site mock-ups (rev E).
   Only diagrams and instruments are drawn by hand; every word is typed.
     <PaperDefs>   the SVG filters, rendered once per page:
                     #ilx-rough   an ink line's wobble (displacement)
                     #ilx-pencil  wobble + graphite grain (construction pencil)
     <Sk>          an SVG sheet for sketch.js paths
     drafting parts, the line of a drawing sheet: blue construction pencil
     that runs past the corners, ink on top, numbered balloons, dimension
     lines with a typed value
       <DBox> <Balloon> <Dim> <DimV> <Leader> <Arr>
     <Knob>        a rotary control drawn in ink + graphite (look C)
   The paper itself is CSS (.ilx-paper in site-mocks.css): two WebPs made by
   tools/idea-lab-plan/paper/make_paper.py.
   ========================================================================== */

export function PaperDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <filter id="ilx-rough" x="-4%" y="-8%" width="108%" height="116%">
          <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="4" result="w" />
          <feDisplacementMap in="SourceGraphic" in2="w" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="ilx-pencil" x="-4%" y="-8%" width="108%" height="116%">
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="9" result="w" />
          <feDisplacementMap in="SourceGraphic" in2="w" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="1" seed="2" result="g" />
          <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 1.75" result="ga" />
          <feComposite in="d" in2="ga" operator="in" />
        </filter>
      </defs>
    </svg>
  );
}

export function Sk({ w, h, className = '', children, label }) {
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={`ilx-sk ${className}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}>
      {children}
    </svg>
  );
}

/* ── drafting parts ──────────────────────────────────────────────────────── */
/** A box the drafting way: construction lines past the corners, ink on top. */
export function DBox({ x, y, w, h, seed = 1, over = 9, hatch = false }) {
  const con = [line(x - over, y, x + w + over, y, seed, 0.35), line(x - over, y + h, x + w + over, y + h, seed + 3, 0.35), line(x, y - over, x, y + h + over, seed + 5, 0.35), line(x + w, y - over, x + w, y + h + over, seed + 7, 0.35)].join(' ');
  return (
    <g>
      <path d={con} className="ilx-dw-con" />
      {hatch && <path d={hachure(x + 2, y + 2, w - 4, h - 4, 4.5, seed + 13)} className="ilx-dw-hatch" />}
      <path d={rect(x, y, w, h, seed + 9, 0.6)} className="ilx-dw-ink" />
    </g>
  );
}

/** A numbered balloon (typed number, pencil circle). */
export function Balloon({ x, y, n, r = 9, seed = 1 }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} className="ilx-dw-knock" />
      <path d={ellipse(x, y, r, r, seed + n * 7, 0.5)} className="ilx-dw-blue" />
      <text x={x} y={y + 3.8} textAnchor="middle" className="ilx-dw-t ilx-dw-t--blue">
        {n}
      </text>
    </g>
  );
}

/** A leader from a balloon to the part it names (pencil, a dot at the part). */
export function Leader({ x1, y1, x2, y2, seed = 1 }) {
  return (
    <g>
      <path d={line(x1, y1, x2, y2, seed, 0.3)} className="ilx-dw-blue ilx-dw-blue--thin" />
      <circle cx={x2} cy={y2} r="1.8" className="ilx-dw-dot" />
    </g>
  );
}

function head(x, y, ang, s = 7) {
  const a1 = ang + Math.PI - 0.38;
  const a2 = ang + Math.PI + 0.38;
  return `M${(x + Math.cos(a1) * s).toFixed(1)} ${(y + Math.sin(a1) * s).toFixed(1)} L${x} ${y} L${(x + Math.cos(a2) * s).toFixed(1)} ${(y + Math.sin(a2) * s).toFixed(1)}`;
}

/** A horizontal dimension line: extension ticks, arrowheads, a typed value above. */
export function Dim({ x1, x2, y, label, seed = 1, ext = 10 }) {
  return (
    <g>
      <path d={`${line(x1, y - ext, x1, y + 4, seed, 0.25)} ${line(x2, y - ext, x2, y + 4, seed + 2, 0.25)}`} className="ilx-dw-blue ilx-dw-blue--thin" />
      <path d={`${line(x1 + 1, y, x2 - 1, y, seed + 4, 0.3)} ${head(x1 + 1, y, Math.PI)} ${head(x2 - 1, y, 0)}`} className="ilx-dw-blue" />
      <text x={(x1 + x2) / 2} y={y - 5} textAnchor="middle" className="ilx-dw-t ilx-dw-t--blue ilx-dw-t--sm">
        {label}
      </text>
    </g>
  );
}

/** A vertical dimension line, the value typed beside it. */
export function DimV({ x, y1, y2, label, seed = 1, ext = 10 }) {
  return (
    <g>
      <path d={`${line(x - ext, y1, x + 4, y1, seed, 0.25)} ${line(x - ext, y2, x + 4, y2, seed + 2, 0.25)}`} className="ilx-dw-blue ilx-dw-blue--thin" />
      <path d={`${line(x, y1 + 1, x, y2 - 1, seed + 4, 0.3)} ${head(x, y1 + 1, -Math.PI / 2)} ${head(x, y2 - 1, Math.PI / 2)}`} className="ilx-dw-blue" />
      <text x={x + 9} y={(y1 + y2) / 2 + 4} className="ilx-dw-t ilx-dw-t--blue ilx-dw-t--sm">
        {label}
      </text>
    </g>
  );
}

/** An ink arrow between two parts. */
export function Arr({ x1, y1, x2, y2, seed = 1, bend = 0 }) {
  return <path d={arrow(x1, y1, x2, y2, seed, bend)} className="ilx-dw-ink ilx-dw-ink--thin" />;
}

/* ── an instrument: a rotary selector in ink + graphite (look C) ────────────
   Like a hi-fi input selector: the positions are typed in a column to the
   right, each with a tick on the dial; the pointer turns to the one that's on. */
export function Knob({ label, opts, on, seed = 1 }) {
  const clip = `ilx-knob-${useId().replace(/:/g, '')}`;
  const i = Math.max(0, opts.indexOf(on));
  const cx = 30;
  const cy = 44;
  const lx = 74;
  const ly = (k) => cy + (k - (opts.length - 1) / 2) * 16;
  const ang = (k) => Math.atan2(ly(k) - 4 - cy, lx - cx);
  const at = (k, r) => [cx + Math.cos(ang(k)) * r, cy + Math.sin(ang(k)) * r];
  const tip = at(i, 17);
  return (
    <figure className="ilx-knob">
      <figcaption>{label}</figcaption>
      <Sk w={160} h={88} label={`${label}: ${on}`}>
        <path d={ellipse(cx, cy, 23, 23, seed)} className="ilx-dw-ink" />
        <clipPath id={clip}>
          <circle cx={cx} cy={cy} r="16" />
        </clipPath>
        <path d={hachure(cx - 16, cy - 16, 32, 32, 4, seed + 2)} className="ilx-dw-hatch" clipPath={`url(#${clip})`} />
        <path d={ellipse(cx, cy, 16, 16, seed + 4)} className="ilx-dw-ink ilx-dw-ink--thin" />
        {opts.map((o, k) => {
          const [x1, y1] = at(k, 27);
          const [x2, y2] = at(k, 33);
          return (
            <g key={o}>
              <path d={line(x1, y1, x2, y2, seed + k + 9, 0.15)} className="ilx-dw-ink ilx-dw-ink--thin" />
              <text x={lx} y={ly(k)} className="ilx-dw-t ilx-knob__t" data-on={k === i || undefined}>
                {o}
              </text>
            </g>
          );
        })}
        <path d={line(cx, cy, tip[0], tip[1], seed + 6, 0.2)} className="ilx-dw-ink ilx-dw-ink--bold" />
        <circle cx={tip[0]} cy={tip[1]} r="2.6" className="ilx-dw-reddot" />
      </Sk>
    </figure>
  );
}
