import { Micro } from './Base';
import { reducedMotion } from './motion';

/* ============================================================================
   KIT · AT A GLANCE — the one screen every plan opens with.
     items  [{ k, v, to }]   a label, one sentence, the chapter that backs it
     chapters [{ id, n, short }]  to print "→ 03 Reading a plan" on each line
     idFor  (to) => element id to scroll to (default `ch-<to>`)
   Read it in a minute; every line ends in a link to go deeper.
   ========================================================================== */

export default function Glance({ items, chapters = [], idFor = (to) => `ch-${to}`, title = 'At a glance', note }) {
  const go = (e, to) => {
    const el = document.getElementById(idFor(to));
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'instant' : 'smooth' });
  };
  return (
    <section className="ilp-glance" aria-label={title}>
      <header className="ilp-glance__head">
        <Micro>{title}</Micro>
        {note && <span className="ilp-glance__note ilp-hand">{note}</span>}
      </header>
      <ol className="ilp-glance__list">
        {items.map((it) => {
          const ch = chapters.find((c) => c.id === it.to);
          return (
            <li key={it.k} data-b="fade">
              <span className="ilp-glance__k">{it.k}</span>
              <span className="ilp-glance__v">{it.v}</span>
              {it.to && (
                <a className="ilp-glance__to" href={`#${idFor(it.to)}`} onClick={(e) => go(e, it.to)}>
                  <span aria-hidden="true">→</span> {ch ? `${ch.n} ${ch.short}` : 'more'}
                </a>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
