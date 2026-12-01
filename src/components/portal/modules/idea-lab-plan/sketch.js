/* ============================================================================
   IDEAS LAB · PLAN — sketchy SVG path data, the way rough.js draws: two
   loose passes per stroke, deterministic per seed. Used by paper.jsx, the
   site mock-ups and the option drawings.
   ========================================================================== */

function rng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}
const f = (n) => Math.round(n * 10) / 10;

/** A pen stroke from a to b: two loose passes, a little overshoot. */
export function line(x1, y1, x2, y2, seed = 1, j = 1) {
  const r = rng(seed);
  const len = Math.max(1, Math.hypot(x2 - x1, y2 - y1));
  const jj = Math.min(j * 1.1, len / 24 + 0.35);
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const pass = (k) => {
    const o = () => (r() - 0.5) * 2 * jj;
    const os = r() * 2.2 * k;
    const bx = (x1 + x2) / 2 + o() * 1.6;
    const by = (y1 + y2) / 2 + o() * 1.6;
    return `M${f(x1 + o() - ux * os)} ${f(y1 + o() - uy * os)} Q${f(bx)} ${f(by)} ${f(x2 + o() + ux * os)} ${f(y2 + o() + uy * os)}`;
  };
  return `${pass(1)} ${pass(0.6)}`;
}

export function rect(x, y, w, h, seed = 1, j = 1) {
  return [line(x, y, x + w, y, seed, j), line(x + w, y, x + w, y + h, seed + 11, j), line(x + w, y + h, x, y + h, seed + 23, j), line(x, y + h, x, y, seed + 37, j)].join(' ');
}

/** A hand-drawn ellipse: a bit more than one turn, never quite closed. */
export function ellipse(cx, cy, rx, ry, seed = 1, j = 1) {
  const r = rng(seed);
  const start = r() * Math.PI * 2;
  const n = 40;
  const turn = Math.PI * 2 * (1.06 + r() * 0.06);
  let d = '';
  for (let i = 0; i <= n; i += 1) {
    const a = start + (turn * i) / n;
    const k = 1 + (r() - 0.5) * 0.05 * j + (i / n) * 0.05;
    d += `${i ? ' L' : 'M'}${f(cx + Math.cos(a) * rx * k)} ${f(cy + Math.sin(a) * ry * k)}`;
  }
  return d;
}

/** Coloured-pencil fill: 45° strokes clipped to a box. */
export function hachure(x, y, w, h, gap = 5, seed = 1) {
  const r = rng(seed);
  let d = '';
  for (let k = -h + gap / 2; k < w; k += gap) {
    let x1 = x + k;
    let y1 = y + h;
    let x2 = x + k + h;
    let y2 = y;
    if (x1 < x) {
      y1 -= x - x1;
      x1 = x;
    }
    if (x2 > x + w) {
      y2 += x2 - (x + w);
      x2 = x + w;
    }
    const o = () => (r() - 0.5) * 1.4;
    d += `M${f(x1 + o())} ${f(y1 + o())} L${f(x2 + o())} ${f(y2 + o())} `;
  }
  return d;
}

/** An arrow drawn in one go: a gentle curve and a two-stroke head. */
export function arrow(x1, y1, x2, y2, seed = 1, bend = 0.18) {
  const mx = (x1 + x2) / 2 - (y2 - y1) * bend;
  const my = (y1 + y2) / 2 + (x2 - x1) * bend;
  const a = Math.atan2(y2 - my, x2 - mx);
  const h = 8;
  const r = rng(seed);
  const s = 0.45 + r() * 0.1;
  return `M${f(x1)} ${f(y1)} Q${f(mx)} ${f(my)} ${f(x2)} ${f(y2)} M${f(x2 - Math.cos(a - s) * h)} ${f(y2 - Math.sin(a - s) * h)} L${f(x2)} ${f(y2)} L${f(x2 - Math.cos(a + s) * h)} ${f(y2 - Math.sin(a + s) * h)}`;
}

/** A hand-drawn arc (angles in degrees, 0 = east, clockwise on screen). */
export function arc(cx, cy, r, a0, a1, seed = 1, j = 1) {
  const g = rng(seed);
  const n = Math.max(8, Math.round(Math.abs(a1 - a0) / 6));
  let d = '';
  for (let i = 0; i <= n; i += 1) {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    const k = r + (g() - 0.5) * 0.9 * j;
    d += `${i ? ' L' : 'M'}${f(cx + Math.cos(a) * k)} ${f(cy + Math.sin(a) * k)}`;
  }
  return d;
}

