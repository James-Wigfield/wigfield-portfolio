import { Fig, Text, AgentMark, Dot, Micro } from './Base';
import Feasibility from './Gauge';
import Decision from './Decision';
import Arch from './Arch';
import Tree from './Tree';
import Bars from './Bars';
import Map2x2 from './Map2x2';
import Timeline from './Timeline';
import DayStrip from './DayStrip';
import { Stamp } from './Status';
import { Phone, Tablet } from './Device';
import Glance from './Glance';
import ExportBar from './ExportBar';
import Stages from './Stages';

/* ============================================================================
   KIT · PLAN RENDERER (prototype) — draws a plan from data alone.
   ----------------------------------------------------------------------------
   A plan is { schema, slug, title, line, type, status, rev, chapters[] }, and
   each chapter is { id, kind, title, by, span?, blocks[] }. Every block has a
   `type` the renderer knows; the plan never carries layout or code. The page
   supplies `assets` (render images by id) and `screens` (mock screens by id,
   live React here; headless-Edge shots of the designer's HTML in the build).
   `compact` lays the chapters out as a contact sheet of sheets.
   ========================================================================== */

// blocks that can share a row in a wide sheet (the renderer decides, never the plan)
const HALF = new Set(['map2x2', 'pricing', 'tree']);

const UNITS = {
  aud: (v) => `$${v}`,
  pct: (v) => `${v}%`,
  tok: (v) => `${v}k`,
};

function Pricing({ tiers }) {
  return (
    <div className="ilp-pricewrap">
    <ol className="ilp-pricing">
      {tiers.map((t) => (
        <li key={t.name} data-rec={t.rec || undefined} data-b="fade">
          <span className="ilp-pricing__name">{t.name}</span>
          <span className="ilp-pricing__price">{t.price}</span>
          <span className="ilp-pricing__per">{t.per}</span>
          <ul>
            {t.inc.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          {t.rec && <Dot tone="go">recommended</Dot>}
        </li>
      ))}
    </ol>
    </div>
  );
}

function Locked({ text }) {
  return (
    <div className="ilp-locked">
      <svg viewBox="0 0 120 84" className="ilp-locked__art" aria-hidden="true">
        <g>
          <rect x="20" y="8" width="64" height="70" rx="2" className="ilp-locked__page" data-b="draw" />
          <path d="M30 22h40M30 30h34M30 38h40M30 46h22" className="ilp-locked__lines" data-b="draw" />
          <rect x="62" y="44" width="34" height="26" rx="3" className="ilp-locked__lock" data-b="draw" />
          <path d="M68 44v-7a11 11 0 0122 0v7" className="ilp-locked__lock" data-b="draw" />
        </g>
      </svg>
      <p className="ilp-locked__t" data-text="">
        {text}
      </p>
    </div>
  );
}

function Block({ b, plan, planId, assets, art }) {
  switch (b.type) {
    case 'stages':
      return (
        <Fig bare>
          <Stages stages={plan.stages || []} slug={plan.slug} showEditor={false} promptFor={() => null} />
        </Fig>
      );
    case 'text':
      return <Text>{b.text}</Text>;
    case 'render':
      return (
        <Fig bare className="ilp-render" caption={b.credit}>
          {assets?.[b.asset] ? <img src={assets[b.asset]} alt={b.alt} loading="lazy" data-b="fade" /> : <div className="ilp-render__pending">render pending · {b.asset}</div>}
        </Fig>
      );
    case 'day':
      return (
        <Fig bare>
          <DayStrip from={b.from} to={b.to} events={b.events} />
        </Fig>
      );
    case 'feasibility':
      return (
        <Fig bare>
          <Feasibility verdict={b.verdict} />
        </Fig>
      );
    case 'decision':
      return (
        <Fig bare>
          <Decision planId={planId} d={b.d} art={art} compact />
        </Fig>
      );
    case 'screen':
      return (
        <Fig bare className="ilp-screenblock">
          {b.device === 'tablet' ? <Tablet label={b.label}>{art?.(b.art)}</Tablet> : <Phone label={b.label}>{art?.(b.art)}</Phone>}
        </Fig>
      );
    case 'arch':
      return (
        <Fig bare>
          <Arch tiers={b.tiers} nodes={b.nodes} edges={b.edges} />
        </Fig>
      );
    case 'tree':
      return (
        <Fig bare>
          <Tree root={b.root} groups={b.groups} narrowAt={560} />
        </Fig>
      );
    case 'bars':
      return (
        <Fig bare caption={b.note}>
          <Bars rows={b.rows} unit={UNITS[b.unit] || String} legend={b.legend !== false} />
        </Fig>
      );
    case 'map2x2':
      return (
        <Fig bare>
          <Map2x2 x={b.x} y={b.y} quads={b.quads} points={b.points} />
        </Fig>
      );
    case 'pricing':
      return (
        <Fig bare>
          <Pricing tiers={b.tiers} />
        </Fig>
      );
    case 'timeline':
      return (
        <Fig bare>
          <Timeline items={b.items} unit={b.unit} />
        </Fig>
      );
    case 'locked':
      return (
        <Fig bare>
          <Locked text={b.text} />
        </Fig>
      );
    default:
      return null;
  }
}

export default function PlanRenderer({ plan, assets, art, compact = true }) {
  const tokens = (plan.team || []).reduce((s, t) => s + t.tok, 0);
  return (
    <article className="ilp-plan" data-compact={compact || undefined} aria-label={`${plan.title}: a specimen plan`}>
      <header className="ilp-plan__head">
        <div className="ilp-plan__titles">
          <Micro>
            {plan.kind} · tier {plan.tier} · {plan.type} idea · plan {plan.slug}
          </Micro>
          <h3 className="ilp-plan__title">{plan.title}</h3>
          <p className="ilp-plan__line">{plan.line}</p>
        </div>
        <div className="ilp-plan__marks">
          <Stamp status={plan.status} rev={plan.rev} />
          {plan.madeUp && (
            <span className="ilp-madeup">
              <strong>Made-up example</strong> · not a real plan, not a real bakery
            </span>
          )}
          <span className="ilp-plan__team">
            {(plan.team || []).filter((t) => t.id !== 'editor').map((t, i) => (
              <AgentMark key={`${t.id}-${i}`} id={t.id} label={t.label} quiet />
            ))}
            <span className="ilp-plan__tok">≈ {tokens}k tokens</span>
          </span>
          <ExportBar plan={plan} />
        </div>
      </header>
      {plan.glance && (
        <Glance
          items={plan.glance}
          chapters={plan.chapters.map((c, i) => ({ id: c.id, n: String(i + 1).padStart(2, '0'), short: c.title }))}
          idFor={(to) => `${plan.slug}-${to}`}
        />
      )}
      <div className="ilp-plan__sheets">
        {plan.chapters.map((c, i) => (
          <section key={c.id} className="ilp-sheet" data-span={c.span || 1} data-kind={c.kind} aria-labelledby={`${plan.slug}-${c.id}`}>
            <header className="ilp-sheet__head">
              <span className="ilp-sheet__n">{String(i + 1).padStart(2, '0')}</span>
              <h4 id={`${plan.slug}-${c.id}`}>{c.title}</h4>
              <AgentMark id={c.by} quiet />
            </header>
            <div className="ilp-sheet__body">
              {c.blocks.map((b, k) => (
                <div key={k} className="ilp-sheet__block" data-half={HALF.has(b.type) || undefined}>
                  <Block b={b} plan={plan} planId={plan.slug} assets={assets} art={art} />
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </article>
  );
}
