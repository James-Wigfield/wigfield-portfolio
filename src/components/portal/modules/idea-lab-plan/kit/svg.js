/* KIT · SVG helpers shared by the diagrams (plain functions, no React). */

/** Greedy word wrap to at most `max` characters a line. */
export function wrap(text, max) {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if (`${cur} ${w}`.length <= max) cur = `${cur} ${w}`;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Characters that fit in `px` at a body size (Hanken ≈ 0.53 em a glyph). */
export const fit = (px, size = 12, k = 0.53) => Math.max(4, Math.floor(px / (size * k)));

/** An orthogonal connector from (x1,y1) to (x2,y2) with one bend in the middle. */
export function elbow(x1, y1, x2, y2, axis = 'x') {
  if (axis === 'x') {
    const mx = (x1 + x2) / 2;
    return `M${x1},${y1} H${mx} V${y2} H${x2}`;
  }
  const my = (y1 + y2) / 2;
  return `M${x1},${y1} V${my} H${x2} V${y2}`;
}

/** A rounded orthogonal connector (radius r) — same route as elbow(). */
export function softElbow(x1, y1, x2, y2, axis = 'x', r = 8) {
  if (axis === 'x') {
    if (Math.abs(y2 - y1) < 1) return `M${x1},${y1} H${x2}`;
    const mx = (x1 + x2) / 2;
    const sy = Math.sign(y2 - y1);
    const sx = Math.sign(x2 - x1) || 1;
    const rr = Math.min(r, Math.abs(y2 - y1) / 2, Math.abs(mx - x1));
    return `M${x1},${y1} H${mx - sx * rr} Q${mx},${y1} ${mx},${y1 + sy * rr} V${y2 - sy * rr} Q${mx},${y2} ${mx + sx * rr},${y2} H${x2}`;
  }
  if (Math.abs(x2 - x1) < 1) return `M${x1},${y1} V${y2}`;
  const my = (y1 + y2) / 2;
  const sx = Math.sign(x2 - x1);
  const sy = Math.sign(y2 - y1) || 1;
  const rr = Math.min(r, Math.abs(x2 - x1) / 2, Math.abs(my - y1));
  return `M${x1},${y1} V${my - sy * rr} Q${x1},${my} ${x1 + sx * rr},${my} H${x2 - sx * rr} Q${x2},${my} ${x2},${my + sy * rr} V${y2}`;
}

/** Point on a circle, angle in degrees (0 = right, 90 = down). */
export function polar(cx, cy, r, deg) {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

/** SVG arc path from angle a0 to a1 (degrees, clockwise). */
export function arc(cx, cy, r, a0, a1) {
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  return `M${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 ${large} 1 ${x1.toFixed(2)},${y1.toFixed(2)}`;
}

/** Count words the way the plan checker does. */
export const words = (s) => String(s ?? '').split(/\s+/).filter(Boolean).length;
