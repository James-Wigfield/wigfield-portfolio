import { useState } from 'react';
import { FirstPerson, Hiding, CreatureSheet, TitleScreen, Penthouse, HouseMusic } from './art';
import { HouseBoard, NightCurve, SoundLane, PalacePlan } from './diagrams';
import { OPENING_STYLE, NC, valueAt } from './boardMath';
import lookStreet from './look-street.webp';
import lookKey from './look-key.webp';
import lookInside from './look-inside.webp';
import lookLanding from './look-landing.webp';
import {
  TITLE, KEY_ART, BIG_CALLS, WHY_SCARY,
  NIGHT_VIEWS, PHASES, NIGHTS, DIRECTOR, UNDERSTUDY, RULES, RULES_NOTE, BREAKS, HUNTS, VERBS, VERB_CALL,
  LOOK_VIEWS, FRAMES, CAMERA, PROOF, SOUND_LANES, SILENCES, SOUND_RULES,
  HOUSE_VIEWS, BOARD_LAYERS, OPENING_KINDS, BOARD_MARKS, HOUSE_FACTS, PIPELINE, KIT_HAS, KIT_NEEDS,
  BUILD_VIEWS, SLICE, MILESTONES, RISKS, QUESTIONS, IDEAS, PALACE_ROUTE,
} from './content';

const LOOK_IMG = { street: lookStreet, key: lookKey, inside: lookInside, landing: lookLanding };

/* ── shared bits ─────────────────────────────────────────────────────────── */

function TabHead({ n, hook, sub }) {
  return (
    <header className="hhp-head">
      <span className="hhp-head__n">{n}</span>
      <h2 className="hhp-head__hook">{hook}</h2>
      {sub && <p className="hhp-head__sub">{sub}</p>}
    </header>
  );
}

export function Dot({ tone, children }) {
  return <span className="hhp-dot" data-tone={tone}>{children}</span>;
}

/* sub-views: plain text options with an underline, like the top tabs */
function Seg({ options, value, onChange, label }) {
  return (
    <div className="hhp-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const TONE_LABEL = { go: 'decided', maybe: 'your call', later: 'later', no: 'risk', changed: 'changed' };

/* headline rows that open to their detail */
function FoldList({ items, numbered = true }) {
  const [open, setOpen] = useState(() => new Set());
  const flip = (k) => setOpen((s) => {
    const n = new Set(s);
    if (n.has(k)) n.delete(k);
    else n.add(k);
    return n;
  });
  return (
    <ol className="hhp-fold">
      {items.map((c, i) => {
        const title = c.title ?? c.t ?? c.q;
        const body = c.why ?? c.d ?? c.rec;
        const on = open.has(title);
        return (
          <li key={title} data-open={on}>
            <button type="button" className="hhp-fold__head" aria-expanded={on} onClick={() => flip(title)}>
              <span className="hhp-ruled__n">{numbered ? String(i + 1).padStart(2, '0') : ''}</span>
              <span className="hhp-fold__title">
                {c.tone && <Dot tone={c.tone}>{c.tag ?? TONE_LABEL[c.tone]}</Dot>}
                <strong>{title}</strong>
              </span>
              <span className="hhp-fold__sign" aria-hidden="true">{on ? '–' : '+'}</span>
            </button>
            {on && <p className="hhp-fold__why">{body}</p>}
          </li>
        );
      })}
    </ol>
  );
}

function Drawer({ label, children }) {
  return (
    <details className="hhp-drawer">
      <summary><span className="hhp-micro">{label}</span></summary>
      <div className="hhp-drawer__body">{children}</div>
    </details>
  );
}

function Defs({ items, className = '' }) {
  return (
    <dl className={`hhp-defs ${className}`}>
      {items.map((it) => (
        <div key={it.k}>
          <dt>{it.k}</dt>
          <dd>{it.v}</dd>
        </div>
      ))}
    </dl>
  );
}

/* A pre-production board: slate (+ optional controls), frame, numbered marks over it, notes rail under it. */
function Board({ slate, tag, marks = [], children, className = '', controls = null, overlay = null, scroll = false }) {
  const [on, setOn] = useState(null);
  const frame = (
    <div className="hhp-board__frame">
      {children}
      {overlay}
      {marks.map((m) => (
        <button
          key={m.n}
          type="button"
          className="hhp-mark"
          data-on={on === m.n}
          style={{ left: `${m.x}%`, top: `${m.y}%` }}
          onMouseEnter={() => setOn(m.n)}
          onMouseLeave={() => setOn(null)}
          onFocus={() => setOn(m.n)}
          onBlur={() => setOn(null)}
          aria-label={`${m.n}. ${m.t}`}
        >
          {m.n}
        </button>
      ))}
    </div>
  );
  return (
    <figure className={`hhp-board ${className}`}>
      <figcaption className="hhp-board__slate">
        <span className="hhp-board__id">{slate.join(' · ')}</span>
        {controls}
        {tag && <span className="hhp-board__tag">{tag}</span>}
      </figcaption>
      {scroll ? <div className="hhp-scrollx">{frame}</div> : frame}
      {marks.length > 0 && (
        <ol className="hhp-notes" data-count={marks.length}>
          {marks.map((m) => (
            <li key={m.n} data-on={on === m.n} onMouseEnter={() => setOn(m.n)} onMouseLeave={() => setOn(null)}>
              <span className="hhp-notes__n">{m.n}</span>
              <span><b>{m.t}</b>{m.d ? ` ${m.d}` : ''}</span>
            </li>
          ))}
        </ol>
      )}
    </figure>
  );
}

/* ── 01 · Pitch ─────────────────────────────────────────────────────────── */

export function Pitch() {
  return (
    <div className="hhp-tab">
      <TabHead n="01" hook="Your own house, on the night your street goes wrong." />
      <Board
        slate={KEY_ART.slate}
        tag={KEY_ART.tag}
        marks={KEY_ART.marks}
        className="hhp-board--key"
        overlay={(
          <div className="hhp-keytitle" aria-hidden="true">
            <span className="hhp-keytitle__t">{TITLE}</span>
          </div>
        )}
      >
        <img src={lookStreet} width="1600" height="669" alt={PROOF.views[0].alt} className="hhp-still" />
      </Board>
      <div className="hhp-split">
        <section className="hhp-block">
          <span className="hhp-micro">The big calls</span>
          <FoldList items={BIG_CALLS} />
        </section>
        <section className="hhp-block">
          <span className="hhp-micro">Why it should actually scare</span>
          <ul className="hhp-ruled hhp-ruled--mini">
            {WHY_SCARY.map((w) => <li key={w}>{w}</li>)}
          </ul>
          <p className="hhp-cap">Claude’s earlier three.js horror games showed too much, too early, with no rules and stock sounds. A fresh critic scored the first draft of this plan 4/10 for the same reasons; the calls on the left are the fixes.</p>
        </section>
      </div>
    </div>
  );
}

/* ── 02 · The night ─────────────────────────────────────────────────────── */

function NightLoop() {
  const [n, setN] = useState(2);
  const night = NIGHTS.find((x) => x.n === n);
  const T = night.mins;
  const tScale = T / 22;
  // the night runs from 3:00 to dawn at about 5:40 on the phone, whatever its length
  const clock = (t) => {
    const m = Math.round(180 + (t / T) * 160);
    return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  };
  const marks = night.events.map(([t, label], i) => {
    const v = valueAt(night.curve, t);
    const X = NC.x0 + (t / T) * (NC.x1 - NC.x0);
    const Y = NC.y1 - (v / 100) * (NC.y1 - NC.y0);
    return { n: i + 1, x: (X / NC.w) * 100, y: (Y / NC.h) * 100, t: label };
  });
  return (
    <div className="hhp-tabview">
      <figure className="hhp-board hhp-board--curve">
        <figcaption className="hhp-board__slate">
          <span className="hhp-board__id">Board 02 · Tension over the night</span>
          <Seg label="Night" value={n} onChange={setN} options={NIGHTS.map((x) => ({ id: x.n, label: `${x.n}` }))} />
          <span className="hhp-board__tag hhp-board__tag--plain">{night.slice ? 'First slice · ' : ''}{night.mins} min</span>
        </figcaption>
        <div className="hhp-board__frame">
          <NightCurve night={night} others={NIGHTS.filter((x) => x.n !== n)} phases={PHASES} />
          {marks.map((m) => (
            <span key={m.n} className="hhp-mark hhp-mark--small" style={{ left: `${m.x}%`, top: `${m.y}%` }} aria-hidden="true">{m.n}</span>
          ))}
          <span className="hhp-curve__axis hhp-curve__axis--top">Terror</span>
          <span className="hhp-curve__axis hhp-curve__axis--bot">Calm</span>
        </div>
        <div className="hhp-phases" aria-hidden="true">
          {PHASES.map((ph) => {
            const w = (((ph.to - ph.from) * tScale) / T) * 100;
            return <span key={ph.id} style={{ width: `${w}%` }} data-narrow={w < 10}>{ph.label}</span>;
          })}
        </div>
      </figure>
      <div className="hhp-split hhp-split--night">
        <div className="hhp-block">
          <span className="hhp-micro">Night {night.n} · {night.name}</span>
          <ol className="hhp-events">
            {night.events.map(([t, label], i) => (
              <li key={label}>
                <span className="hhp-notes__n">{i + 1}</span>
                <span>{label}</span>
                <span className="hhp-events__t">{clock(t)}</span>
              </li>
            ))}
            {night.sealed && (
              <li className="hhp-events__sealed">
                <span className="hhp-notes__n">+{night.sealed}</span>
                <span>sealed beats, written by the build session, not shown to you</span>
                <span className="hhp-events__t">?:??</span>
              </li>
            )}
          </ol>
        </div>
        <Defs
          className="hhp-defs--night"
          items={[
            { k: 'Teaches', v: night.teaches },
            { k: 'It', v: night.it },
            { k: 'It keeps', v: night.keeps },
            { k: 'World', v: night.world },
          ]}
        />
      </div>
      <Drawer label="How the director paces it">
        <Defs items={DIRECTOR} />
      </Drawer>
    </div>
  );
}

function Creature() {
  return (
    <div className="hhp-tabview">
      <Board slate={UNDERSTUDY.slate} tag={UNDERSTUDY.tag} marks={UNDERSTUDY.marks} scroll className="hhp-board--sheet">
        <CreatureSheet />
      </Board>
      <div className="hhp-split">
        <section className="hhp-block">
          <span className="hhp-micro">Its rules</span>
          <ol className="hhp-ruled hhp-ruled--rules">
            {RULES.map((r) => (
              <li key={r.n}>
                <span className="hhp-ruled__n">{String(r.n).padStart(2, '0')}</span>
                <span className="hhp-ruled__t"><strong>{r.t}</strong> {r.d}</span>
              </li>
            ))}
          </ol>
          <p className="hhp-cap">{RULES_NOTE}</p>
          <p className="hhp-break"><Dot tone="no">The ending</Dot> {BREAKS}</p>
        </section>
        <section className="hhp-block">
          <span className="hhp-micro">The creature</span>
          <Defs items={UNDERSTUDY.facts} />
          <Drawer label="How it hunts">
            <Defs items={HUNTS} />
          </Drawer>
        </section>
      </div>
    </div>
  );
}

function Verbs() {
  return (
    <div className="hhp-tabview">
      <ul className="hhp-verbs">
        {VERBS.map((v) => (
          <li key={v.v} data-tone={v.tone}>
            <span className="hhp-verbs__v">{v.v}</span>
            <span className="hhp-verbs__feel">{v.feel}</span>
            <span className="hhp-verbs__cost">{v.cost}</span>
          </li>
        ))}
      </ul>
      <p className="hhp-cap hhp-cap--call"><Dot tone="go">decided</Dot> {VERB_CALL}</p>
    </div>
  );
}

export function Night() {
  const [view, setView] = useState('loop');
  return (
    <div className="hhp-tab">
      <TabHead n="02" hook="Twenty-two minutes to dawn, and it gets in every time." />
      <Seg label="Part" value={view} onChange={setView} options={NIGHT_VIEWS} />
      {view === 'loop' && <NightLoop />}
      {view === 'creature' && <Creature />}
      {view === 'verbs' && <Verbs />}
    </div>
  );
}

/* ── 03 · Look & sound ──────────────────────────────────────────────────── */

const FRAME_ART = { play: FirstPerson, hide: Hiding, title: TitleScreen };

function Frames() {
  const [id, setId] = useState('play');
  const f = FRAMES.find((x) => x.id === id);
  const Art = FRAME_ART[id];
  return (
    <div className="hhp-tabview">
      <Board
        key={id}
        slate={f.slate}
        tag={f.tag}
        marks={f.marks}
        controls={<Seg label="Frame" value={id} onChange={setId} options={FRAMES} />}
      >
        <Art title={TITLE} />
      </Board>
      <Drawer label="Camera, exposure and grade">
        <Defs items={CAMERA} />
      </Drawer>
    </div>
  );
}

function Proof() {
  const [id, setId] = useState('street');
  const v = PROOF.views.find((x) => x.id === id);
  return (
    <div className="hhp-tabview">
      <figure className="hhp-board">
        <figcaption className="hhp-board__slate">
          <span className="hhp-board__id">Look test · {v.label} · {v.night}</span>
          <span className="hhp-board__tag">Blender 5.2 Cycles · real house geometry · not Unreal</span>
        </figcaption>
        <div className="hhp-board__frame">
          <img key={id} src={LOOK_IMG[id]} width="1600" height="669" alt={v.alt} className="hhp-still" />
        </div>
        <p className="hhp-board__cap">{v.cap}</p>
      </figure>
      <div className="hhp-contact" role="group" aria-label="Look test frames">
        {PROOF.views.map((x) => (
          <button key={x.id} type="button" aria-pressed={x.id === id} onClick={() => setId(x.id)}>
            <img src={LOOK_IMG[x.id]} width="1600" height="669" alt="" />
            <span>{x.label} <em>{x.night}</em></span>
          </button>
        ))}
      </div>
      <div className="hhp-split">
        <section className="hhp-block">
          <span className="hhp-micro"><Dot tone="go">What it showed</Dot></span>
          <ul className="hhp-ruled hhp-ruled--mini">{PROOF.showed.map((s) => <li key={s}>{s}</li>)}</ul>
        </section>
        <section className="hhp-block">
          <span className="hhp-micro"><Dot tone="later">What it can’t show</Dot></span>
          <ul className="hhp-ruled hhp-ruled--mini">{PROOF.limits.map((s) => <li key={s}>{s}</li>)}</ul>
        </section>
      </div>
      <p className="hhp-cap">{PROOF.numbers}</p>
    </div>
  );
}

function Sound() {
  const night = NIGHTS.find((x) => x.n === 2);
  const events = night.events.map(([t]) => t);
  return (
    <div className="hhp-tabview">
      <figure className="hhp-board hhp-board--score">
        <figcaption className="hhp-board__slate">
          <span className="hhp-board__id">Board 07 · The sound score · Night 2</span>
        </figcaption>
        <div className="hhp-score">
          <div className="hhp-score__row hhp-score__row--head" aria-hidden="true">
            <span />
            <div className="hhp-phases hhp-phases--score">
              {PHASES.map((ph) => {
                const w = ((ph.to - ph.from) / 22) * 100;
                return <span key={ph.id} style={{ width: `${w}%` }} data-narrow={w < 10}>{ph.label}</span>;
              })}
            </div>
          </div>
          {SOUND_LANES.map((lane) => (
            <div key={lane.id} className="hhp-score__row">
              <span className="hhp-score__label">
                <strong>{lane.label}</strong>
                <em>{lane.sub}</em>
              </span>
              <SoundLane lane={lane} events={events} />
            </div>
          ))}
          <div className="hhp-score__row hhp-score__row--silence">
            <span className="hhp-score__label"><strong>Silence</strong><em>short, and one is innocent</em></span>
            <div className="hhp-score__silence" aria-hidden="true">
              {SILENCES.map((s) => (
                <span key={s.from} data-innocent={s.innocent} style={{ left: `${(s.from / 22) * 100}%`, width: `${Math.max(0.9, ((s.to - s.from) / 22) * 100)}%` }} />
              ))}
            </div>
          </div>
        </div>
      </figure>
      <ul className="hhp-rules4">
        {SOUND_RULES.map((r) => (
          <li key={r.t}><strong>{r.t}</strong> {r.d}</li>
        ))}
      </ul>
    </div>
  );
}

export function Look() {
  const [view, setView] = useState('frames');
  return (
    <div className="hhp-tab">
      <TabHead n="03" hook="It should look like a film and sound like your house." />
      <Seg label="Part" value={view} onChange={setView} options={LOOK_VIEWS} />
      {view === 'frames' && <Frames />}
      {view === 'proof' && <Proof />}
      {view === 'sound' && <Sound />}
    </div>
  );
}

/* ── 04 · The house ─────────────────────────────────────────────────────── */

const FLOORS = [{ id: 'ground', label: 'Ground' }, { id: 'first', label: 'First' }];

function TheBoard() {
  const [layer, setLayer] = useState('openings');
  const [floor, setFloor] = useState('ground');
  return (
    <div className="hhp-tabview">
      <figure className="hhp-board hhp-board--house">
        <figcaption className="hhp-board__slate">
          <span className="hhp-board__id">Board 08 · The house as the board</span>
          <Seg label="Layer" value={layer} onChange={setLayer} options={BOARD_LAYERS} />
          <span className="hhp-only-phone"><Seg label="Floor" value={floor} onChange={setFloor} options={FLOORS} /></span>
        </figcaption>
        <div className="hhp-board__frame hhp-board__frame--plan">
          <HouseBoard layer={layer} marks={BOARD_MARKS} orient="wide" />
          <HouseBoard layer={layer} marks={BOARD_MARKS} orient="tall" level={floor} />
        </div>
        {layer === 'openings' && (
          <ul className="hhp-legend">
            {OPENING_KINDS.map((k) => {
              const st = OPENING_STYLE[k.c];
              return (
                <li key={k.c}>
                  <svg viewBox="0 0 34 12" width="34" height="12" aria-hidden="true">
                    <line x1="2" y1="6" x2="32" y2="6" stroke={st.stroke} strokeWidth={Math.min(st.w, 7)} strokeDasharray={st.dash} opacity={st.op ?? 1} />
                  </svg>
                  <span><strong>{k.label}</strong> {k.d}</span>
                </li>
              );
            })}
          </ul>
        )}
        {layer === 'routes' && (
          <ol className="hhp-legend hhp-legend--routes">
            {BOARD_MARKS.routes.tests.map((x) => (
              <li key={x.id}><span className="hhp-legend__pin">{x.n}</span><span>{x.t}</span></li>
            ))}
            <li><span className="hhp-legend__climb" aria-hidden="true">↑</span><span>Climbs: the outside stair, the porch roof, the garage roof</span></li>
          </ol>
        )}
        {layer === 'hide' && (
          <ul className="hhp-legend">
            <li><span className="hhp-legend__icon" data-k="robe" aria-hidden="true" /><span><strong>Robe</strong> sliding doors, a gap to watch through</span></li>
            <li><span className="hhp-legend__icon" data-k="bed" aria-hidden="true" /><span><strong>Under a bed</strong> low and loud</span></li>
            <li><span className="hhp-legend__icon" data-k="cupboard" aria-hidden="true" /><span><strong>Cupboard</strong> the pantry under the outside stair, stores, the scullery</span></li>
            <li><span className="hhp-legend__seen" aria-hidden="true" /><span><strong>Seen from the foyer</strong> the open edge of the landing</span></li>
            <li><span className="hhp-legend__hidden" aria-hidden="true" /><span><strong>Hidden if you crouch</strong> behind the low void wall</span></li>
          </ul>
        )}
        <p className="hhp-board__cap">{layer === 'routes' ? 'Night 2’s first tests follow the game’s rule: dark glass at floor level first, the lit street side last. It still always gets in.' : 'Schematic, from the Memory Rooms trace of the builder’s plans.'}</p>
      </figure>
      <FoldList items={HOUSE_FACTS} />
    </div>
  );
}

const WHO = { claude: 'Claude', blender: 'Blender', unreal: 'Unreal', you: 'You' };

function Pipeline() {
  return (
    <div className="hhp-tabview">
      <figure className="hhp-board">
        <figcaption className="hhp-board__slate">
          <span className="hhp-board__id">Board 09 · From the Memory Rooms model to a level</span>
        </figcaption>
        <ol className="hhp-flowmap">
          {PIPELINE.map((s, i) => (
            <li key={s.t} data-who={s.who}>
              <span className="hhp-flowmap__n">{String(i + 1).padStart(2, '0')}</span>
              <strong>{s.t}</strong>
              <span className="hhp-flowmap__who">{WHO[s.who]}</span>
              <span className="hhp-flowmap__e">{s.eff}</span>
            </li>
          ))}
        </ol>
        <p className="hhp-board__cap">Colour is who does it. The Memory Rooms kit already covers step 1’s inputs; everything from step 2 on is new.</p>
      </figure>
      <FoldList items={PIPELINE.map((s) => ({ t: s.t, d: s.d }))} />
      <div className="hhp-split">
        <section className="hhp-block">
          <span className="hhp-micro"><Dot tone="go">The kit already gives</Dot></span>
          <ul className="hhp-ruled hhp-ruled--mini">{KIT_HAS.map((s) => <li key={s}>{s}</li>)}</ul>
        </section>
        <section className="hhp-block">
          <span className="hhp-micro"><Dot tone="maybe">The game still needs</Dot></span>
          <ul className="hhp-ruled hhp-ruled--mini">{KIT_NEEDS.map((s) => <li key={s}>{s}</li>)}</ul>
        </section>
      </div>
    </div>
  );
}

export function House() {
  const [view, setView] = useState('board');
  return (
    <div className="hhp-tab">
      <TabHead n="04" hook="53 real openings, and no way to circle it." />
      <Seg label="Part" value={view} onChange={setView} options={HOUSE_VIEWS} />
      {view === 'board' && <TheBoard />}
      {view === 'pipeline' && <Pipeline />}
    </div>
  );
}

/* ── 05 · Build plan ────────────────────────────────────────────────────── */

const WEEKS = 14;

function Gantt() {
  return (
    <figure className="hhp-board hhp-board--gantt">
      <figcaption className="hhp-board__slate">
        <span className="hhp-board__id">Board 10 · Milestones, one per session</span>
        <span className="hhp-board__tag hhp-board__tag--plain"><Dot tone="claude">Claude</Dot> <Dot tone="you">You</Dot></span>
      </figcaption>
      <div className="hhp-gantt">
        <div className="hhp-gantt__weeks" aria-hidden="true">
          {Array.from({ length: WEEKS }, (_, i) => <span key={i}>{i + 1}</span>)}
        </div>
        {MILESTONES.map((m) => {
          const [a, b] = m.span;
          return (
            <div key={m.id} className="hhp-gantt__row" data-who={m.who}>
              <span className="hhp-gantt__label"><b>{m.id}</b> {m.t}</span>
              <span className="hhp-gantt__track">
                <span className="hhp-gantt__bar" data-gate={m.id === 'M0'} style={{ left: `${(a / WEEKS) * 100}%`, width: `${((b - a) / WEEKS) * 100}%` }} />
                {m.id === 'M4' && <span className="hhp-gantt__flag" style={{ left: `${(6 / WEEKS) * 100}%` }}>slice</span>}
              </span>
            </div>
          );
        })}
      </div>
      <div className="hhp-disk">
        <span className="hhp-micro">Step 0 · disk gate</span>
        <div className="hhp-disk__bar" role="img" aria-label="The build needs about 22 GB free including a 5 GB margin; C: has 14 GB, 8 GB short.">
          <span className="hhp-disk__have" style={{ width: `${(14 / 22) * 100}%` }}>14 GB free</span>
          <span className="hhp-disk__gap" style={{ width: `${(8 / 22) * 100}%` }} />
        </div>
        <span className="hhp-disk__need"><Dot tone="no">8 GB short</Dot> of 17 GB + 5 GB margin</span>
      </div>
    </figure>
  );
}

function SliceView() {
  return (
    <div className="hhp-tabview">
      <p className="hhp-lede">{SLICE.what}</p>
      <span className="hhp-micro">Done means</span>
      <FoldList items={SLICE.done} />
      <Drawer label="How Claude drives it">
        <Defs items={SLICE.tools} />
      </Drawer>
    </div>
  );
}

function RisksView() {
  return (
    <div className="hhp-tabview">
      <FoldList items={RISKS} numbered={false} />
      <Drawer label="Each milestone in a line">
        <ol className="hhp-ruled hhp-ruled--plain">
          {MILESTONES.map((m) => (
            <li key={m.id}>
              <span className="hhp-ruled__t"><Dot tone={m.who}>{m.id} · {m.wk}</Dot></span>
              <span>{m.d}</span>
            </li>
          ))}
        </ol>
      </Drawer>
    </div>
  );
}

function Calls() {
  return (
    <div className="hhp-tabview">
      <ol className="hhp-qs">
        {QUESTIONS.map((q, i) => (
          <li key={q.q}>
            <span className="hhp-ruled__n">{String(i + 1).padStart(2, '0')}</span>
            <strong>{q.q}</strong>
            <span className="hhp-qs__rec">{q.rec}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Build() {
  const [view, setView] = useState('slice');
  return (
    <div className="hhp-tab">
      <TabHead n="05" hook="A playable night in about six weeks, once the disk is clear." />
      <Seg label="Part" value={view} onChange={setView} options={BUILD_VIEWS} />
      <Gantt />
      {view === 'slice' && <SliceView />}
      {view === 'milestones' && <RisksView />}
      {view === 'calls' && <Calls />}
    </div>
  );
}

/* ── 06 · Three more ideas ──────────────────────────────────────────────── */

const MUSIC_ROOMS = [
  { id: 'den', x: 70, y: 70, w: 250, h: 170, label: 'DEN', rt: 'warm' },
  { id: 'pass', x: 320, y: 130, w: 380, h: 70, label: 'PASSAGE', rt: 'hard' },
  { id: 'void', x: 700, y: 50, w: 200, h: 230, label: 'FOYER VOID', rt: 'long' },
  { id: 'garage', x: 900, y: 50, w: 230, h: 230, label: 'GARAGE', rt: 'boomy' },
  { id: 'wc', x: 380, y: 200, w: 90, h: 80, label: 'WC', rt: 'tight' },
  { id: 'bed', x: 470, y: 200, w: 230, h: 80, label: 'YOUR ROOM', rt: 'soft' },
];

const IDEA_ART = {
  penthouse: () => <Penthouse />,
  music: () => <HouseMusic rooms={MUSIC_ROOMS} />,
  palace: () => <PalacePlan route={PALACE_ROUTE} />,
};

export function More() {
  const [id, setId] = useState('penthouse');
  const idea = IDEAS.find((x) => x.id === id);
  const Art = IDEA_ART[id];
  return (
    <div className="hhp-tab">
      <TabHead n="06" hook="Three more things the model could become." />
      <Seg label="Idea" value={id} onChange={setId} options={IDEAS} />
      <figure className="hhp-board">
        <figcaption className="hhp-board__slate">
          <span className="hhp-board__id">Idea {IDEAS.indexOf(idea) + 1} · {idea.label} · {idea.whose}</span>
          <span className="hhp-board__tag">{id === 'penthouse' ? 'Look test · Blender Cycles' : id === 'palace' ? 'Diagram' : 'Sketch'}</span>
        </figcaption>
        <div className="hhp-board__frame">
          <Art />
        </div>
        {idea.cap && <p className="hhp-board__cap">{idea.cap}</p>}
      </figure>
      <div className="hhp-idea">
        <p className="hhp-idea__hook">{idea.hook}</p>
        <div className="hhp-block">
          <Defs className="hhp-defs--idea" items={[{ k: 'The experience', v: idea.experience }, { k: 'The hard part', v: idea.hard }]} />
          <Drawer label="How it would be built, and why bother">
            <p className="hhp-cap hhp-cap--body">{idea.more}</p>
          </Drawer>
        </div>
      </div>
    </div>
  );
}
