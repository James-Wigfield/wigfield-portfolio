/* HOUSE HORROR · PLAN — shared constants and maths for diagrams.jsx and tabs.jsx
   (kept out of the component files so React fast refresh stays happy). */

const N = { moon: '#9fb4d8', warm: '#f2a65a', red: '#d9533f', pale: '#cfcac0', dim: '#8a93a3' };

export const OPENING_STYLE = {
  glass: { stroke: N.moon, w: 7 },
  door: { stroke: N.warm, w: 7 },
  garage: { stroke: N.red, w: 9 },
  window: { stroke: N.moon, w: 3.5 },
  high: { stroke: N.dim, w: 2.5, dash: '4 4' },
  inner: { stroke: N.pale, w: 2.5, op: 0.55 },
  open: { stroke: N.red, w: 3.5, dash: '6 5' },
};

export const NC = { w: 1200, h: 380, x0: 20, x1: 1180, y0: 24, y1: 356 };

export function curvePath(points, T, close = false) {
  const X = (t) => NC.x0 + (t / T) * (NC.x1 - NC.x0);
  const Y = (v) => NC.y1 - (v / 100) * (NC.y1 - NC.y0);
  const p = points.map(([t, v]) => [X(t), Y(v)]);
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] || p[i];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${Math.min(NC.y1, c1[1]).toFixed(1)} ${c2[0].toFixed(1)} ${Math.min(NC.y1, c2[1]).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  if (close) d += ` L${p[p.length - 1][0].toFixed(1)} ${NC.y1} L${p[0][0].toFixed(1)} ${NC.y1} Z`;
  return d;
}

export function valueAt(points, t) {
  for (let i = 0; i < points.length - 1; i++) {
    const [ta, va] = points[i];
    const [tb, vb] = points[i + 1];
    if (t >= ta && t <= tb) return va + ((vb - va) * (t - ta)) / (tb - ta || 1);
  }
  return points[points.length - 1][1];
}
