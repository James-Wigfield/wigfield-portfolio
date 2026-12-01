import { useId } from 'react';
import { line, rect, ellipse, hachure } from './sketch';

/* ============================================================================
   IDEAS LAB · PLAN — the "drawn on paper" kit behind the site mock-ups.
     <PaperDefs>     the SVG filters, rendered once per page:
                       #ilx-rough   a pen line's wobble (displacement)
                       #ilx-pencil  wobble + graphite grain
                       #ilx-marker  a felt-tip's soft, bleeding edge
     line/rect/ellipse/hachure(…)   sketchy SVG path data, the way rough.js
                     draws: two loose passes per stroke, deterministic per seed
     <Sk>            an SVG sheet for those paths
     <Thumb>         pen sketches of the made-up ideas, coloured in pencil
   HTML boxes get their drawn outline from CSS (.ilx-ink / .ilx-pencil, a
   filtered ::before), so text inside stays crisp.
   ========================================================================== */

export function PaperDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <filter id="ilx-rough" x="-4%" y="-8%" width="108%" height="116%">
          <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="4" result="w" />
          <feDisplacementMap in="SourceGraphic" in2="w" scale="3.2" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="ilx-pencil" x="-4%" y="-8%" width="108%" height="116%">
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="9" result="w" />
          <feDisplacementMap in="SourceGraphic" in2="w" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="1" seed="2" result="g" />
          <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 1.75" result="ga" />
          <feComposite in="d" in2="ga" operator="in" />
        </filter>
        <filter id="ilx-marker" x="-4%" y="-10%" width="108%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="13" result="w" />
          <feDisplacementMap in="SourceGraphic" in2="w" scale="5" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feGaussianBlur in="d" stdDeviation="0.35" />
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

/* ── pen sketches of the made-up ideas ───────────────────────────────────── */
const HEROES = {
  proof: (s) => (
    <>
      <path d={hachure(24, 52, 64, 28, 4.5, s)} className="ilx-cp" data-c="amber" />
      <path d={ellipse(56, 64, 34, 16, s)} className="ilx-pen" />
      <path d={`M36 60 C46 52, 60 52, 74 58 M44 68 C54 62, 64 62, 72 66`} className="ilx-pen ilx-pen--thin" />
      <path d={rect(104, 18, 34, 64, s + 3)} className="ilx-pen" />
      <path d={hachure(108, 28, 26, 22, 4, s + 5)} className="ilx-cp" data-c="sky" />
      <path d={`M110 60h22 M110 67h16`} className="ilx-pen ilx-pen--thin" />
    </>
  ),
  tide: (s) => (
    <>
      <path d={hachure(8, 58, 144, 34, 5, s)} className="ilx-cp" data-c="sky" />
      <path d="M6 58 C30 44, 50 44, 76 58 S126 72, 154 52" className="ilx-pen" />
      <path d="M6 70 C34 60, 54 62, 80 70 S130 80, 154 66" className="ilx-pen ilx-pen--thin" />
      <path d={line(116, 16, 116, 48, s + 2)} className="ilx-pen" />
      <path d="M116 16 L138 23 L116 31" className="ilx-pen" />
      <path d={hachure(117, 18, 18, 12, 3.5, s + 4)} className="ilx-cp" data-c="red" />
    </>
  ),
  kiln: (s) => (
    <>
      <path d={hachure(50, 34, 60, 54, 5, s)} className="ilx-cp" data-c="pink" />
      <path d="M48 90 V50 A32 32 0 0 1 112 50 V90" className="ilx-pen" />
      <path d={line(40, 90, 120, 90, s + 3)} className="ilx-pen" />
      <path d="M80 80 C68 70, 76 60, 80 52 C86 62, 94 70, 80 80" className="ilx-pen" />
      <path d={hachure(72, 56, 16, 22, 3, s + 7)} className="ilx-cp" data-c="amber" />
    </>
  ),
  garden: (s) => (
    <>
      <path d={hachure(24, 62, 112, 22, 5, s)} className="ilx-cp" data-c="amber" />
      <path d={rect(24, 62, 112, 22, s + 1)} className="ilx-pen" />
      {[44, 66, 88, 110].map((x, i) => (
        <g key={x}>
          <path d={`M${x} 62 v-16 M${x} 50 c-7 -2 -9 -9 -9 -12 M${x} 48 c7 -2 9 -9 9 -12`} className="ilx-pen" />
          <path d={hachure(x - 9, 36, 18, 10, 3, s + 9 + i)} className="ilx-cp" data-c="green" />
        </g>
      ))}
    </>
  ),
  market: (s) => (
    <>
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <path d={hachure(18 + i * 44, 40, 36, 14, 4, s + i)} className="ilx-cp" data-c={['red', 'amber', 'green'][i]} />
          <path d={`M${18 + i * 44} 54 l18 -16 l18 16 v30 h-36 z`} className="ilx-pen" />
        </g>
      ))}
      <path d={ellipse(136, 20, 7, 7, s + 6)} className="ilx-pen" />
    </>
  ),
};

export function Thumb({ hero, seed = 3, className = '' }) {
  const draw = HEROES[hero] || HEROES.market;
  return (
    <Sk w={160} h={100} className={`ilx-thumb ${className}`}>
      {draw(seed)}
    </Sk>
  );
}

/* ── controls drawn as hardware (look C) ─────────────────────────────────── */
export function Knob({ label, opts, on, seed = 1, c = 'orange' }) {
  const clip = `ilx-knob-${useId().replace(/:/g, '')}`;
  const i = Math.max(0, opts.indexOf(on));
  const span = 240;
  const a0 = -210;
  const ang = (k) => ((a0 + (span * k) / Math.max(1, opts.length - 1)) * Math.PI) / 180;
  const cx = 60;
  const cy = 54;
  return (
    <figure className="ilx-knob">
      <Sk w={120} h={100} label={`${label}: ${on}`}>
        <path d={ellipse(cx, cy, 24, 24, seed)} className="ilx-pen" />
        <path d={ellipse(cx, cy, 17, 17, seed + 4)} className="ilx-pen ilx-pen--thin" />
        <clipPath id={clip}>
          <circle cx={cx} cy={cy} r="17" />
        </clipPath>
        <path d={hachure(cx - 17, cy - 17, 34, 34, 4, seed + 2)} className="ilx-cp" data-c={c} clipPath={`url(#${clip})`} />
        <path d={line(cx, cy, cx + Math.cos(ang(i)) * 21, cy + Math.sin(ang(i)) * 21, seed + 6)} className="ilx-pen ilx-pen--bold" />
        {opts.map((o, k) => (
          <text key={o} x={cx + Math.cos(ang(k)) * 40} y={cy + Math.sin(ang(k)) * 36 + 4} textAnchor="middle" className="ilx-knob__t" data-on={k === i || undefined}>
            {o}
          </text>
        ))}
      </Sk>
      <figcaption>{label}</figcaption>
    </figure>
  );
}
