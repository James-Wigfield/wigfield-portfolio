import { useWidth } from './useWidth';
import { wrap } from './svg';

/* ============================================================================
   KIT · SCHEMA — a data shape drawn as entity boxes and relations, never as
   a code dump.
     entities [{ id, label, tone, col, row, fields: [string], note? }]
     rels     [{ from, to, card: '1:n' | '1:1', label }]
   Wide: entities sit on a grid (col, row). Narrow: one column in reading
   order, relations drawn as rails down the left gutter.
   ========================================================================== */

const FIELD_H = 15;

function Entity({ e, x, y, wdt, links = [] }) {
  const fieldLines = e.fields.flatMap((f) => wrap(f, Math.floor((wdt - 16) / 6)));
  const h = 30 + (fieldLines.length + links.length) * FIELD_H + 6 + (links.length ? 4 : 0);
  return (
    <g data-b="pop">
      <rect x={x} y={y} width={wdt} height={h} rx={2} className="ilp-ent" data-tone={e.tone} />
      <rect x={x} y={y} width={wdt} height={24} className="ilp-ent__head" data-tone={e.tone} />
      <text x={x + 9} y={y + 16} className="ilp-ent__name">
        {e.label}
      </text>
      {e.note && (
        <text x={x + wdt - 8} y={y + 16} textAnchor="end" className="ilp-ent__note">
          {e.note}
        </text>
      )}
      {fieldLines.map((f, i) => (
        <text key={i} x={x + 9} y={y + 24 + 16 + i * FIELD_H} className="ilp-ent__field">
          {f}
        </text>
      ))}
      {links.length > 0 && <line x1={x + 9} x2={x + wdt - 9} y1={y + 30 + fieldLines.length * FIELD_H + 1} y2={y + 30 + fieldLines.length * FIELD_H + 1} className="ilp-ent__sep" />}
      {links.map((l, i) => (
        <text key={`l${i}`} x={x + 9} y={y + 24 + 20 + (fieldLines.length + i) * FIELD_H} className="ilp-ent__link">
          ↳ {l}
        </text>
      ))}
    </g>
  );
}

const entH = (e, wdt, links = 0) => 30 + (e.fields.flatMap((f) => wrap(f, Math.floor((wdt - 16) / 6))).length + links) * FIELD_H + 6 + (links ? 4 : 0);

function cardMarks(card) {
  const [a, b] = card.split(':');
  return [a, b];
}

export default function Schema({ entities, rels, order, title = 'Data shape' }) {
  const [ref, w] = useWidth();
  if (!w) return <div ref={ref} className="ilp-measure" style={{ minHeight: 360 }} />;
  const narrow = w < 700;

  if (!narrow) {
    const cols = Math.max(...entities.map((e) => e.col)) + 1;
    const rowsN = Math.max(...entities.map((e) => e.row)) + 1;
    const colW = w / cols;
    const ew = Math.min(colW - 56, 250);
    const rowH = Array.from({ length: rowsN }, (_, r) => Math.max(0, ...entities.filter((e) => e.row === r).map((e) => entH(e, ew))));
    const rowY = [];
    let y = 6;
    rowH.forEach((h) => {
      rowY.push(y);
      y += h + 52;
    });
    const H = y - 52 + 8;
    const box = {};
    entities.forEach((e) => {
      const x = e.col * colW + (colW - ew) / 2;
      box[e.id] = { x, y: rowY[e.row], w: ew, h: entH(e, ew) };
    });
    return (
      <div ref={ref} className="ilp-measure">
        <svg className="ilp-svg ilp-schema" viewBox={`0 0 ${w} ${H}`} width={w} height={H} role="img" aria-label={title}>
          {rels.map((r, i) => {
            const a = box[r.from];
            const b = box[r.to];
            const [ca, cb] = cardMarks(r.card);
            let d;
            let la;
            let lb;
            let lm;
            if (a.y === b.y) {
              const dir = Math.sign(b.x - a.x);
              const x1 = dir > 0 ? a.x + a.w : a.x;
              const x2 = dir > 0 ? b.x : b.x + b.w;
              const yy = a.y + 13 + (r.off || 0);
              d = `M${x1},${yy} H${x2}`;
              la = [x1 + dir * 8, yy - 5];
              lb = [x2 - dir * 10, yy - 5];
              lm = [(x1 + x2) / 2, yy + 13];
            } else {
              const dir = Math.sign(b.y - a.y);
              const ax = a.x + a.w / 2 + (r.off || 0);
              const bx = b.x + b.w / 2 + (r.off || 0);
              const y1 = dir > 0 ? a.y + a.h : a.y;
              const y2 = dir > 0 ? b.y : b.y + b.h;
              const my = (y1 + y2) / 2;
              d = Math.abs(ax - bx) < 2 ? `M${ax},${y1} V${y2}` : `M${ax},${y1} V${my} H${bx} V${y2}`;
              la = [ax + 6, y1 + dir * 13];
              lb = [bx + 6, y2 - dir * 6];
              lm = [Math.abs(ax - bx) < 2 ? ax + 8 : (ax + bx) / 2, my - 4];
            }
            return (
              <g key={i}>
                <path d={d} className="ilp-rel" data-b="draw" />
                <g data-b="fade">
                  <text x={la[0]} y={la[1]} className="ilp-rel__card" textAnchor="middle">
                    {ca}
                  </text>
                  <text x={lb[0]} y={lb[1]} className="ilp-rel__card" textAnchor="middle">
                    {cb}
                  </text>
                  <text x={lm[0]} y={lm[1]} className="ilp-rel__label" textAnchor={Math.abs(la[0] - lb[0]) < 4 ? 'start' : 'middle'}>
                    {r.label}
                  </text>
                </g>
              </g>
            );
          })}
          {entities.map((e) => (
            <Entity key={e.id} e={e} x={box[e.id].x} y={box[e.id].y} wdt={box[e.id].w} />
          ))}
        </svg>
      </div>
    );
  }

  // narrow: one column; each box lists its own relations (lines would tangle)
  const seq = (order || entities.map((e) => e.id)).map((id) => entities.find((e) => e.id === id));
  const name = Object.fromEntries(entities.map((e) => [e.id, e.label]));
  const linksOf = (id) => rels.filter((r) => r.from === id).map((r) => `${r.label} ${r.card} ${name[r.to]}`);
  const ew = w - 2;
  const box = {};
  let y = 4;
  for (const e of seq) {
    const h = entH(e, ew, linksOf(e.id).length);
    box[e.id] = { x: 1, y, w: ew, h };
    y += h + 14;
  }
  const H = y - 10;
  return (
    <div ref={ref} className="ilp-measure">
      <svg className="ilp-svg ilp-schema" viewBox={`0 0 ${w} ${H}`} width={w} height={H} role="img" aria-label={title}>
        {seq.map((e) => (
          <Entity key={e.id} e={e} x={box[e.id].x} y={box[e.id].y} wdt={box[e.id].w} links={linksOf(e.id)} />
        ))}
      </svg>
    </div>
  );
}
