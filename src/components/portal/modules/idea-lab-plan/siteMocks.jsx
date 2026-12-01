import { useState } from 'react';
import { useWidth } from './kit/useWidth';
import { Phone, Browser } from './kit/Device';
import { Micro } from './kit/Base';
import { usePicks, choiceOf } from './kit/picks';
import { PROOF } from './specimen/proof';
import { Sk, Thumb, Knob } from './paper';
import { line, rect, ellipse, hachure, arrow, swoosh } from './sketch';
import * as C from './content';

/* ============================================================================
   IDEAS LAB · PLAN — mock-ups of the new site (chapter 02), rev D: every
   screen is paper, drawn in pen and pencil with a few colours.
     A · Sketchbook      a notebook spread: ballpoint, highlighter, tape
     B · Drafting sheet  an engineering drawing: zones, balloons, title block
     C · Paper console   DJ-software layout sketched on paper: two decks + a
                         mixer of ideas, knobs, faders, pads
   Each look: home (desktop), new idea + inbox (phone), a plan (desktop).
   Then the three layouts as pencil wireframes. Screens keep their own
   colours in every portal theme, like a photo of the page would.
   Desktop screens are laid out at a fixed width and zoomed to fit.
   All ideas shown are made up.
   ========================================================================== */

const DESK_W = 1080;

/** A fixed-width screen, zoomed down to fit its box. */
export function Scaled({ w = DESK_W, children, className = '' }) {
  const [ref, cw] = useWidth();
  const z = cw ? Math.min(1, cw / w) : 0;
  return (
    <div ref={ref} className={`ilx-scaled ${className}`}>
      <div className="ilx-scaled__in" style={{ width: w, zoom: z || 1, visibility: z ? undefined : 'hidden' }}>
        {children}
      </div>
    </div>
  );
}

const ICON = {
  mic: 'M12 3.5a3 3 0 0 1 3 3v5.5a3 3 0 0 1-6 0V6.5a3 3 0 0 1 3-3zM5.8 11.6a6.2 6.2 0 0 0 12.4 0M12 18v3',
  cam: 'M4 8.2h3.2l2-3h5.6l2 3H20v10.6H4zM12 10.6a3.3 3.3 0 1 1 0 6.6 3.3 3.3 0 0 1 0-6.6z',
  arrow: 'M4.5 12.2c4.8-.4 9.6-.2 14.6 0M13.5 6.6l5.8 5.6-5.8 5.4',
  doc: 'M7 3.2h7.2l3.8 3.9v13.7H7zM14 3.4v4h4M9.8 13h5.2M9.8 16.6h5',
  play: 'M8 5.6v12.8l10.2-6.5z',
  down: 'M6.2 9.4l5.8 5.6 5.8-5.6',
  back: 'M15 5.8l-6.2 6.2 6.2 6.2',
  plus: 'M12 5v14M5 12h14',
};
function I({ n, s = 16 }) {
  return (
    <svg viewBox="0 0 24 24" width={s} height={s} className="ilx-i" aria-hidden="true">
      <path d={ICON[n]} />
    </svg>
  );
}

const STATE = { waiting: 'waiting for a terminal', pulled: 'pulled · planning', planned: 'planned · open the draft' };
const TYPED = 'night market stall finder, a map of what’s open tonight and what each stall has';
const WAITING = C.INBOX.filter((i) => i.state === 'waiting');

/* ── little drawn parts ──────────────────────────────────────────────────── */
function Check({ on, seed = 1 }) {
  return (
    <Sk w={22} h={22} className="ilx-check">
      <path d={rect(3, 4, 15, 15, seed, 0.7)} className="ilx-pen ilx-pen--thin" />
      {on && <path d="M5.5 11.5 L9.8 17 L20 2.5" className="ilx-pen ilx-pen--bold" data-c="red" />}
    </Sk>
  );
}

function Ring({ children, seed = 1, c = 'red' }) {
  return (
    <span className="ilx-ringwrap">
      {children}
      <svg viewBox="0 0 60 36" preserveAspectRatio="none" className="ilx-ring" aria-hidden="true">
        <path d={ellipse(30, 18, 27, 14.5, seed)} className="ilx-pen" data-c={c} />
      </svg>
    </span>
  );
}

function Tape({ c = 'yellow', r = -4, style }) {
  return <span className="ilx-tape" data-c={c} style={{ '--r': `${r}deg`, ...style }} aria-hidden="true" />;
}

function Dot({ s }) {
  return <span className="ilx-sticker" data-s={s} aria-hidden="true" />;
}

function Bulb() {
  return (
    <Sk w={34} h={40} className="ilx-bulb">
      <path d={hachure(8, 6, 18, 18, 3.2, 4)} className="ilx-cp" data-c="yellow" />
      <path d={ellipse(17, 15, 11, 11, 3)} className="ilx-pen" />
      <path d="M12 25 L12 31 L22 31 L22 25 M13 34 h8" className="ilx-pen" />
      <path d="M3 4 l3 3 M31 4 l-3 3 M17 0 v2" className="ilx-pen ilx-pen--thin" data-c="red" />
    </Sk>
  );
}

function Underline({ w = 120, c = 'red', seed = 1 }) {
  return (
    <svg viewBox={`0 0 ${w} 10`} preserveAspectRatio="none" className="ilx-under" aria-hidden="true">
      <path d={swoosh(2, 5, w - 4, seed)} className="ilx-pen ilx-pen--bold" data-c={c} />
    </svg>
  );
}

/** A design option drawn as a quick phone sketch: the list or the tray. */
function OptionSketch({ k, seed = 1, c = 'sky' }) {
  return (
    <Sk w={120} h={96} className="ilx-optsk">
      <path d={rect(38, 6, 44, 84, seed, 0.8)} className="ilx-pen" />
      <path d={line(54, 12, 66, 12, seed + 2)} className="ilx-pen ilx-pen--thin" />
      {k === 'list'
        ? [26, 40, 54, 68].map((y, i) => (
            <g key={y}>
              <path d={line(45, y, 68, y, seed + i * 3)} className="ilx-pen ilx-pen--thin" />
              <path d={rect(71, y - 4, 6, 7, seed + i)} className="ilx-pen ilx-pen--thin" />
              {i === 0 && <path d={hachure(44, y - 5, 26, 9, 3, seed)} className="ilx-cp" data-c={c} />}
            </g>
          ))
        : [
            [50, 30],
            [70, 30],
            [50, 50],
            [70, 50],
            [60, 70],
          ].map(([x, y], i) => (
            <g key={`${x}${y}`}>
              <path d={hachure(x - 7, y - 5, 14, 10, 3, seed + i)} className="ilx-cp" data-c="amber" />
              <path d={ellipse(x, y, 8, 6, seed + i * 5)} className="ilx-pen ilx-pen--thin" />
            </g>
          ))}
    </Sk>
  );
}

/* ═══ A · SKETCHBOOK ═══════════════════════════════════════════════════════ */
function TabsA({ on = 0, small }) {
  const tabs = [
    ['Home', 'yellow'],
    ['Inbox · 2', 'mint'],
    ['Ideas', 'pink'],
    ['How it works', 'sky'],
  ];
  return (
    <nav className="ilx-a__tabs" data-small={small || undefined}>
      {(small ? tabs.slice(0, 3) : tabs).map(([t, c], i) => (
        <span key={t} data-c={c} data-on={i === on || undefined}>
          {t}
        </span>
      ))}
    </nav>
  );
}

function HomeA() {
  return (
    <div className="ilx ilx-a ilx-paper">
      <TabsA />
      <header className="ilx-a__head">
        <span className="ilx-a__logo">
          <Bulb />
          Ideas <em>Lab</em>
        </span>
        <span className="ilx-a__date">Mon 1 Dec · page 14</span>
      </header>
      <div className="ilx-a__spread">
        <section className="ilx-a__page">
          <span className="ilx-a__kick">new idea</span>
          <h2>
            What’s the <span className="ilx-hl" data-c="yellow">idea</span>?
          </h2>
          <div className="ilx-a__lines">
            <span className="ilx-ballpoint">{TYPED}</span>
            <i className="ilx-caret" />
          </div>
          <div className="ilx-a__row">
            <span className="ilx-a__k">kind</span>
            {['personal', 'business', 'not sure'].map((o, i) => (
              <span key={o} className="ilx-a__chk">
                <Check on={o === 'business'} seed={i + 3} />
                {o}
              </span>
            ))}
          </div>
          <div className="ilx-a__row">
            <span className="ilx-a__k">tier</span>
            {['3', '2', '1', '?'].map((o) =>
              o === '3' ? (
                <Ring key={o} seed={5}>
                  <span className="ilx-a__tier">{o}</span>
                </Ring>
              ) : (
                <span key={o} className="ilx-a__tier">
                  {o}
                </span>
              ),
            )}
            <span className="ilx-a__k ilx-a__k--gap">for</span>
            <span className="ilx-a__for">
              its own thing
              <Underline w={110} c="ink" seed={4} />
            </span>
          </div>
          <div className="ilx-a__go">
            <span className="ilx-btn ilx-ink">
              <I n="mic" /> dictate
            </span>
            <span className="ilx-btn ilx-ink">
              <I n="cam" /> add a sketch
            </span>
            <span className="ilx-btn ilx-btn--go ilx-ink" data-c="yellow">
              Save to inbox <I n="arrow" />
            </span>
          </div>
        </section>
        <section className="ilx-a__page ilx-a__page--r">
          <Tape c="mint" r={-4} style={{ left: 30, top: -12 }} />
          <h3>
            Inbox <small>2 waiting for a terminal</small>
          </h3>
          <ol className="ilx-a__cards">
            {C.INBOX.map((i, n) => (
              <li key={i.id} className="ilx-a__card ilx-ink" style={{ '--r': `${[-0.9, 0.7, -0.4][n]}deg` }}>
                <span className="ilx-ballpoint">{i.text}</span>
                <span className="ilx-a__meta">
                  <Dot s={i.state} /> {i.kt} · {i.at} · {STATE[i.state]}
                </span>
              </li>
            ))}
          </ol>
          <div className="ilx-a__margin">
            <Sk w={56} h={44}>
              <path d={arrow(50, 6, 12, 34, 3, -0.3)} className="ilx-pen" data-c="red" />
            </Sk>
            <span className="ilx-hand">at a terminal, just say “plan my new ideas”</span>
          </div>
        </section>
      </div>
      <section className="ilx-a__plans">
        <h3>
          Recent plans <span className="ilx-hand">all ideas →</span>
        </h3>
        <ul>
          {C.GALLERY.map((g, n) => (
            <li key={g.slug} className="ilx-a__plan" style={{ '--r': `${[-1.2, 0.8, -0.5, 1.3][n]}deg` }}>
              <Tape c={['yellow', 'pink', 'sky', 'mint'][n]} r={[-6, 5, -3, 7][n]} />
              <Thumb hero={g.hero} seed={n + 2} />
              <strong>{g.title}</strong>
              <span>{g.line}</span>
              <span className="ilx-a__meta">
                <Dot s={g.life} /> {g.kt} · {g.status}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function CaptureA() {
  return (
    <div className="ilx ilx-ph ilx-ph--a ilx-paper">
      <TabsA small />
      <div className="ilx-ph__body">
        <h4 className="ilx-a__phh">
          What’s the <span className="ilx-hl" data-c="yellow">idea</span>?
        </h4>
        <div className="ilx-a__lines ilx-a__lines--ph">
          <span className="ilx-ballpoint">{TYPED}</span>
          <i className="ilx-caret" />
        </div>
        <span className="ilx-ph__hint">
          <I n="mic" s={13} /> tap the keyboard mic to dictate
        </span>
        <div className="ilx-a__row ilx-a__row--ph">
          <span className="ilx-a__k">kind</span>
          {['personal', 'business', '?'].map((o, i) => (
            <span key={o} className="ilx-a__chk">
              <Check on={o === 'business'} seed={i + 7} />
              {o}
            </span>
          ))}
        </div>
        <div className="ilx-a__row ilx-a__row--ph">
          <span className="ilx-a__k">tier</span>
          {['3', '2', '1', '?'].map((o) =>
            o === '3' ? (
              <Ring key={o} seed={9}>
                <span className="ilx-a__tier">{o}</span>
              </Ring>
            ) : (
              <span key={o} className="ilx-a__tier">
                {o}
              </span>
            ),
          )}
        </div>
        <div className="ilx-a__row ilx-a__row--ph">
          <span className="ilx-a__k">for</span>
          <span className="ilx-a__for">
            its own thing
            <Underline w={100} c="ink" seed={6} />
          </span>
        </div>
        <span className="ilx-btn ilx-ink ilx-btn--wide">
          <I n="cam" /> add a photo or sketch
        </span>
      </div>
      <span className="ilx-btn ilx-btn--go ilx-btn--big ilx-ink" data-c="yellow">
        Save to inbox <I n="arrow" />
      </span>
    </div>
  );
}

function InboxA() {
  return (
    <div className="ilx ilx-ph ilx-ph--a ilx-paper">
      <TabsA small on={1} />
      <div className="ilx-ph__body">
        <span className="ilx-a__saved ilx-hand">
          <Sk w={22} h={20}>
            <path d="M2 11 L8 17 L20 2" className="ilx-pen ilx-pen--bold" data-c="green" />
          </Sk>
          saved · it waits for a terminal
        </span>
        <ol className="ilx-a__cards ilx-a__cards--ph">
          {C.INBOX.map((i, n) => (
            <li key={i.id} className="ilx-a__card ilx-ink" style={{ '--r': `${[0.8, -0.6, 0.4][n]}deg` }}>
              <span className="ilx-ballpoint">{i.text}</span>
              <span className="ilx-a__meta">
                <Dot s={i.state} /> {i.kt} · {i.at}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div className="ilx-a__sticky">
        <span>at a terminal:</span>
        <b>plan my new ideas</b>
      </div>
    </div>
  );
}

function PlanA() {
  return (
    <div className="ilx ilx-a ilx-paper ilx-a--plan">
      <TabsA on={2} />
      <div className="ilx-a__spread">
        <section className="ilx-a__page">
          <span className="ilx-a__kick">
            Ideas / <span className="ilx-hl" data-c="mint">business · tier 2</span> · draft rev A
          </span>
          <h2 className="ilx-a__ptitle">Proof</h2>
          <p className="ilx-a__pline">{PROOF.line}</p>
          <div className="ilx-a__go">
            <span className="ilx-btn ilx-ink">
              <I n="doc" /> Export PDF
            </span>
            <span className="ilx-btn ilx-ink">
              <I n="play" s={14} /> video overview prompt <I n="down" s={14} />
            </span>
          </div>
          <h3 className="ilx-a__sub">At a glance</h3>
          <ol className="ilx-a__glance">
            {PROOF.glance.slice(0, 5).map((g, n) => (
              <li key={g.k}>
                <span className="ilx-a__gn">{n + 1}</span>
                <b>{g.k}</b>
                <span>{g.v}</span>
                <em>p.{String(PROOF.chapters.findIndex((c) => c.id === g.to) + 1).padStart(2, '0')}</em>
              </li>
            ))}
          </ol>
        </section>
        <section className="ilx-a__page ilx-a__page--r">
          <h3 className="ilx-a__sub">Design options · pick one</h3>
          <div className="ilx-a__opts">
            {[
              ['A', 'The shop list', 'list'],
              ['B', 'Tomorrow’s tray', 'tray'],
            ].map(([l, t, k], i) => (
              <figure key={l} className="ilx-a__opt" style={{ '--r': `${i ? 1.4 : -1.1}deg` }}>
                <Tape c={i ? 'pink' : 'sky'} r={i ? 5 : -5} />
                <OptionSketch k={k} seed={i * 7 + 2} />
                <figcaption>
                  {i === 0 ? (
                    <Ring seed={11}>
                      <b>{l}</b>
                    </Ring>
                  ) : (
                    <b>{l}</b>
                  )}{' '}
                  {t}
                </figcaption>
              </figure>
            ))}
          </div>
          <span className="ilx-a__note ilx-hand">A’s list, but B’s warmth?</span>
          <div className="ilx-a__margin">
            <Sk w={56} h={44}>
              <path d={arrow(8, 36, 46, 8, 5, 0.3)} className="ilx-pen" data-c="red" />
            </Sk>
            <span className="ilx-hand">your note goes to the revise pass</span>
          </div>
        </section>
      </div>
    </div>
  );
}

/* ═══ B · DRAFTING SHEET ═══════════════════════════════════════════════════ */
function Zones() {
  return (
    <>
      <div className="ilx-b__zones ilx-b__zones--top" aria-hidden="true">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <span key={n}>{n}</span>
        ))}
      </div>
      <div className="ilx-b__zones ilx-b__zones--left" aria-hidden="true">
        {['A', 'B', 'C', 'D'].map((n) => (
          <span key={n}>{n}</span>
        ))}
      </div>
    </>
  );
}

function Spec({ n, k, opts, on }) {
  return (
    <span className="ilx-b__spec">
      <span className="ilx-b__ball">{n}</span>
      <span className="ilx-b__k">{k}</span>
      {opts.map((o) =>
        o === on ? (
          <Ring key={o} c="blue" seed={n + 4}>
            <span className="ilx-b__o" data-on="">
              {o}
            </span>
          </Ring>
        ) : (
          <span key={o} className="ilx-b__o">
            {o}
          </span>
        ),
      )}
    </span>
  );
}

function TitleBlock({ rows }) {
  return (
    <div className="ilx-b__tb">
      {rows.map(([k, v]) => (
        <span key={k}>
          <small>{k}</small>
          {v}
        </span>
      ))}
    </div>
  );
}

function Dim({ label }) {
  return (
    <div className="ilx-b__dim">
      <svg viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true">
        <path d="M2 7 H198 M2 1 V13 M198 1 V13 M2 7 l8 -3 M2 7 l8 3 M198 7 l-8 -3 M198 7 l-8 3" className="ilx-pen ilx-pen--thin" data-c="blue" />
      </svg>
      <span>{label}</span>
    </div>
  );
}

const COLS_B = [
  { t: 'Waiting', s: 'waiting', items: WAITING.map((i) => ({ k: i.id, t: i.text, kt: i.kt, m: i.at, jot: true })) },
  { t: 'Planned', s: 'planned', items: C.GALLERY.filter((g) => g.life === 'planned').map((g) => ({ k: g.slug, t: g.title, d: g.line, kt: g.kt, m: g.status, hero: g.hero })) },
  { t: 'Building', s: 'building', items: C.GALLERY.filter((g) => g.life === 'building').map((g) => ({ k: g.slug, t: g.title, d: g.line, kt: g.kt, m: g.status, hero: g.hero })) },
  { t: 'Shelved', s: 'shelved', items: C.GALLERY.filter((g) => g.life === 'shelved').map((g) => ({ k: g.slug, t: g.title, d: g.line, kt: g.kt, m: g.status })) },
];

function HomeB() {
  const first = COLS_B.map((_, ci) => 4 + COLS_B.slice(0, ci).reduce((n, c) => n + c.items.length, 0));
  return (
    <div className="ilx ilx-b ilx-paper">
      <Zones />
      <div className="ilx-b__sheet">
        <header className="ilx-b__head">
          <span className="ilx-b__logo">
            IDEAS LAB<small>DWG IL-001 · HOME · SHEET 1 OF 4</small>
          </span>
          <nav>
            {['BOARD', 'INBOX 2', 'IDEAS', 'HOW'].map((t, i) => (
              <span key={t} className="ilx-b__nav" data-on={i === 0 || undefined}>
                {t}
              </span>
            ))}
          </nav>
        </header>
        <section className="ilx-b__cap ilx-ink">
          <span className="ilx-b__lab">NEW IDEA</span>
          <div className="ilx-b__field">
            <span className="ilx-b__write">{TYPED}</span>
            <i className="ilx-caret" />
          </div>
          <div className="ilx-b__specs">
            <Spec n={1} k="KIND" opts={['personal', 'business', '?']} on="business" />
            <Spec n={2} k="TIER" opts={['3', '2', '1', '?']} on="3" />
            <Spec n={3} k="FOR" opts={['own', 'a project']} on="own" />
            <span className="ilx-b__tools">
              <I n="mic" s={15} /> DICTATE <I n="cam" s={15} /> PHOTO
            </span>
            <span className="ilx-b__stamp">SAVE → INBOX</span>
          </div>
        </section>
        <section className="ilx-b__board">
          {COLS_B.map((col, ci) => (
            <div className="ilx-b__col" key={col.t}>
              <Dim label={`${col.t.toUpperCase()} · ${col.items.length}`} />
              {col.items.map((it, ii) => {
                const ball = first[ci] + ii;
                return (
                  <div className="ilx-b__card ilx-ink" data-s={col.s} key={it.k}>
                    <span className="ilx-b__ball ilx-b__ball--card">{ball}</span>
                    {it.hero && <Thumb hero={it.hero} seed={ball} />}
                    {it.jot ? <span className="ilx-b__write">{it.t}</span> : <strong>{it.t}</strong>}
                    {it.d && <span>{it.d}</span>}
                    <span className="ilx-b__meta">
                      {it.kt} · {it.m}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
          <span className="ilx-b__note ilx-hand">newest first ↓</span>
        </section>
        <TitleBlock
          rows={[
            ['PROJECT', 'IDEAS LAB'],
            ['DRAWN', 'J.W.'],
            ['DATE', '01.12.26'],
            ['SCALE', '1 : 1'],
            ['REV', 'D'],
          ]}
        />
      </div>
    </div>
  );
}

function CaptureB() {
  return (
    <div className="ilx ilx-ph ilx-ph--b ilx-paper">
      <div className="ilx-b__phead">
        <I n="back" />
        <b>NEW IDEA</b>
        <small>DWG IL-002</small>
      </div>
      <div className="ilx-ph__body">
        <div className="ilx-b__field ilx-b__field--ph ilx-ink">
          <span className="ilx-b__write">{TYPED}</span>
          <i className="ilx-caret" />
        </div>
        <span className="ilx-ph__hint">
          <I n="mic" s={13} /> keyboard mic to dictate
        </span>
        <Spec n={1} k="KIND" opts={['pers.', 'biz', '?']} on="biz" />
        <Spec n={2} k="TIER" opts={['3', '2', '1', '?']} on="3" />
        <Spec n={3} k="FOR" opts={['own', 'project']} on="own" />
        <span className="ilx-b__photo ilx-ink">
          <I n="cam" s={15} /> ADD PHOTO / SKETCH
        </span>
      </div>
      <span className="ilx-b__stamp ilx-b__stamp--big">SAVE → INBOX</span>
      <TitleBlock
        rows={[
          ['SHEET', '1 / 1'],
          ['REV', 'D'],
        ]}
      />
    </div>
  );
}

function InboxB() {
  return (
    <div className="ilx ilx-ph ilx-ph--b ilx-paper">
      <div className="ilx-b__phead">
        <I n="back" />
        <b>INBOX</b>
        <small>PARTS LIST</small>
      </div>
      <div className="ilx-ph__body">
        <span className="ilx-b__ok ilx-hand">✓ saved · waits for a terminal</span>
        <div className="ilx-b__parts">
          <span className="ilx-b__ph">ITEM</span>
          <span className="ilx-b__ph">IDEA</span>
          {C.INBOX.map((i, n) => (
            <div className="ilx-b__prow" key={i.id}>
              <span className="ilx-b__ball">{n + 1}</span>
              <span>
                <span className="ilx-b__write">{i.text}</span>
                <span className="ilx-b__meta">
                  <Dot s={i.state} /> {i.kt} · {i.at}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="ilx-b__term">
        <small>AT A TERMINAL</small>
        <b>plan my new ideas</b>
      </div>
    </div>
  );
}

function PlanB() {
  return (
    <div className="ilx ilx-b ilx-b--plan ilx-paper">
      <Zones />
      <div className="ilx-b__sheet">
        <header className="ilx-b__head">
          <span className="ilx-b__logo ilx-b__logo--plan">
            PROOF<small>BUSINESS · TIER 2 · APP · DRAFT REV A</small>
          </span>
          <span className="ilx-b__exp">
            <span className="ilx-b__stamp">
              <I n="doc" s={14} /> EXPORT PDF
            </span>
            <span className="ilx-b__nav">
              <I n="play" s={12} /> VIDEO PROMPT <I n="down" s={12} />
            </span>
          </span>
        </header>
        <p className="ilx-b__pline">{PROOF.line}</p>
        <div className="ilx-b__pbody">
          <section>
            <span className="ilx-b__lab">PARTS LIST · AT A GLANCE</span>
            <div className="ilx-b__glance">
              {PROOF.glance.slice(0, 5).map((g, n) => (
                <div key={g.k}>
                  <span className="ilx-b__ball">{n + 1}</span>
                  <b>{g.k.toUpperCase()}</b>
                  <span>{g.v}</span>
                  <em>SH.{String(PROOF.chapters.findIndex((c) => c.id === g.to) + 1).padStart(2, '0')}</em>
                </div>
              ))}
            </div>
          </section>
          <section>
            <span className="ilx-b__lab">DESIGN OPTIONS · PICK ONE</span>
            <div className="ilx-b__details">
              {[
                ['A', 'THE SHOP LIST', 'list'],
                ['B', 'TOMORROW’S TRAY', 'tray'],
              ].map(([l, t, k], i) => (
                <figure key={l} className="ilx-b__detail ilx-ink" data-on={i === 0 || undefined}>
                  <OptionSketch k={k} seed={i * 5 + 3} c="sky" />
                  <figcaption>
                    <span className="ilx-b__dball">{l}</span> DETAIL {l} · {t}
                  </figcaption>
                </figure>
              ))}
            </div>
            <span className="ilx-b__note ilx-b__note--plan ilx-hand">A’s list, B’s warmth →  your note</span>
          </section>
        </div>
        <TitleBlock
          rows={[
            ['PROJECT', 'PROOF'],
            ['DRAWN', 'EDITOR'],
            ['CHECKED', 'SCEPTIC'],
            ['REV', 'A'],
          ]}
        />
      </div>
    </div>
  );
}

/* ═══ C · PAPER CONSOLE ════════════════════════════════════════════════════ */
function Strip({ n, t, kt, lvl, c, s }) {
  const segs = 10;
  const lit = Math.round((lvl / 3) * segs);
  const capY = 128 - lvl * 34;
  return (
    <div className="ilx-c__strip" data-s={s}>
      <span className="ilx-c__chn">CH {String(n).padStart(2, '0')}</span>
      <Sk w={60} h={150}>
        {Array.from({ length: segs }, (_, i) => {
          const y = 132 - i * 12.4;
          return (
            <g key={i}>
              {i < lit && <path d={hachure(7, y, 12, 9, 2.4, n * 13 + i)} className="ilx-cp" data-c={i > 7 ? 'red' : c} />}
              <path d={rect(7, y, 12, 9, n * 7 + i, 0.4)} className="ilx-pen ilx-pen--hair" />
            </g>
          );
        })}
        <path d={line(40, 10, 40, 142, n + 3, 0.5)} className="ilx-pen" />
        {[16, 40, 64, 88, 112, 136].map((y) => (
          <path key={y} d={`M32 ${y} h4 M44 ${y} h4`} className="ilx-pen ilx-pen--hair" />
        ))}
        <path d={hachure(30, capY - 7, 20, 14, 2.6, n + 21)} className="ilx-cp" data-c="ink" />
        <path d={rect(30, capY - 7, 20, 14, n + 5, 0.6)} className="ilx-pen" />
        <path d={line(31, capY, 49, capY, n + 9, 0.3)} className="ilx-pen" data-c="paper" />
      </Sk>
      <span className="ilx-c__cht">{t}</span>
      <span className="ilx-c__chk">{kt}</span>
    </div>
  );
}

function Track({ w = 460, h = 76, stages = PROOF.stages }) {
  const segW = (w - 20) / stages.length;
  const tones = ['orange', 'teal', 'pink'];
  const bars = [];
  for (let i = 0; i < 88; i += 1) {
    const x = 10 + (i * (w - 20)) / 88;
    const amp = 6 + Math.abs(Math.sin(i * 0.7) * 16 + Math.sin(i * 0.23) * 10);
    bars.push({ x, amp, seg: Math.min(stages.length - 1, Math.floor((x - 10) / segW)) });
  }
  return (
    <div className="ilx-c__track">
      <Sk w={w} h={h}>
        <path d={line(6, h / 2, w - 6, h / 2, 3, 0.4)} className="ilx-pen ilx-pen--hair" />
        {bars.map((b, i) => (
          <rect key={i} x={(b.x - 1.4).toFixed(1)} y={(h / 2 - b.amp).toFixed(1)} width="2.8" height={(b.amp * 2).toFixed(1)} rx="1.2" className="ilx-bar" data-c={tones[b.seg % 3]} />
        ))}
        {stages.map((s, i) => i > 0 && <path key={s.n} d={line(10 + i * segW, 4, 10 + i * segW, h - 4, i + 40, 0.4)} className="ilx-pen ilx-pen--thin" />)}
        <path d={line(10 + segW * 0.62, 2, 10 + segW * 0.62, h - 2, 77, 0.3)} className="ilx-pen ilx-pen--bold" data-c="red" />
        <path d={`M${10 + segW * 0.62 - 6} 2 L${10 + segW * 0.62 + 6} 2 L${10 + segW * 0.62} 10 Z`} className="ilx-pen" data-c="red" />
      </Sk>
      <div className="ilx-c__marks">
        {stages.map((s, i) => (
          <span key={s.n} data-c={tones[i % 3]}>
            {s.n} · {s.title}
          </span>
        ))}
      </div>
    </div>
  );
}

const CH_C = [
  ...WAITING.map((i) => ({ k: i.id, t: i.text.split(' ').slice(0, 2).join(' '), kt: i.kt, lvl: 1, c: 'amber', s: 'waiting' })),
  ...C.GALLERY.slice(0, 3).map((g) => ({ k: g.slug, t: g.title, kt: g.kt, lvl: g.life === 'building' ? 3 : 2, c: g.life === 'building' ? 'green' : 'teal', s: g.life })),
];

function TopC({ on = 0 }) {
  return (
    <header className="ilx-c__top">
      <span className="ilx-c__logo ilx-ink">
        IDEAS<b>·</b>LAB
      </span>
      <div className="ilx-c__lcds">
        {[
          ['WAITING', '02', 'amber'],
          ['PLANNED', '02', 'teal'],
          ['BUILDING', '01', 'green'],
        ].map(([k, v, c]) => (
          <span key={k} className="ilx-c__lcd ilx-ink" data-c={c}>
            <small>{k}</small>
            <b>{v}</b>
          </span>
        ))}
      </div>
      <nav className="ilx-c__nav">
        {['DECKS', 'INBOX', 'IDEAS', 'HOW'].map((t, i) => (
          <span key={t} data-on={i === on || undefined}>
            {t}
          </span>
        ))}
      </nav>
    </header>
  );
}

function HomeC() {
  return (
    <div className="ilx ilx-c ilx-paper">
      <TopC />
      <div className="ilx-c__desk">
        <section className="ilx-c__deck ilx-ink">
          <span className="ilx-c__lab">
            <i data-c="orange" /> DECK A · CAPTURE
          </span>
          <div className="ilx-c__screen">
            <span>{TYPED}</span>
            <i className="ilx-caret" />
          </div>
          <div className="ilx-c__knobs">
            <Knob label="KIND" opts={['pers', 'biz', '?']} on="biz" seed={3} c="orange" />
            <Knob label="TIER" opts={['3', '2', '1', '?']} on="3" seed={8} c="teal" />
            <Knob label="FOR" opts={['own', 'proj']} on="own" seed={12} c="pink" />
          </div>
          <div className="ilx-c__pads">
            <span className="ilx-c__pad ilx-ink">
              <I n="mic" /> MIC
            </span>
            <span className="ilx-c__pad ilx-ink">
              <I n="cam" /> PHOTO
            </span>
            <span className="ilx-c__pad ilx-c__pad--go ilx-ink" data-c="orange">
              SAVE ↵
            </span>
          </div>
        </section>
        <section className="ilx-c__mixer ilx-ink">
          <span className="ilx-c__lab">
            <i data-c="teal" /> MIXER · YOUR IDEAS
          </span>
          <div className="ilx-c__strips">
            {CH_C.map((c, i) => (
              <Strip key={c.k} n={i + 1} {...c} />
            ))}
          </div>
          <span className="ilx-c__hint ilx-hand">faders = how far along</span>
        </section>
        <section className="ilx-c__deck ilx-ink">
          <span className="ilx-c__lab">
            <i data-c="pink" /> DECK B · NOW PLANNING
          </span>
          <div className="ilx-c__title">
            <strong>Proof</strong>
            <span>business · tier 2 · draft rev A</span>
          </div>
          <Track w={420} />
          <ol className="ilx-c__glance">
            {PROOF.glance.slice(0, 2).map((g, n) => (
              <li key={g.k}>
                <b>{g.k.toUpperCase()}</b>
                <span>{g.v}</span>
                <em>{String(n + 1).padStart(2, '0')}</em>
              </li>
            ))}
          </ol>
          <div className="ilx-c__pads">
            <span className="ilx-c__pad ilx-ink">
              <I n="doc" /> PDF
            </span>
            <span className="ilx-c__pad ilx-ink" data-c="teal">
              <I n="play" s={14} /> VIDEO
            </span>
            <span className="ilx-c__pad ilx-ink">OPEN ↗</span>
          </div>
        </section>
      </div>
    </div>
  );
}

function CaptureC() {
  return (
    <div className="ilx ilx-ph ilx-ph--c ilx-paper">
      <div className="ilx-c__phead">
        <span className="ilx-c__logo ilx-ink">
          IDEAS<b>·</b>LAB
        </span>
        <span className="ilx-c__lcd ilx-ink" data-c="amber">
          <small>INBOX</small>
          <b>02</b>
        </span>
      </div>
      <div className="ilx-ph__body">
        <span className="ilx-c__lab">
          <i data-c="orange" /> DECK A · NEW IDEA
        </span>
        <div className="ilx-c__screen ilx-c__screen--ph">
          <span>{TYPED}</span>
          <i className="ilx-caret" />
        </div>
        <div className="ilx-c__knobs ilx-c__knobs--ph">
          <Knob label="KIND" opts={['pers', 'biz', '?']} on="biz" seed={4} c="orange" />
          <Knob label="TIER" opts={['3', '2', '1', '?']} on="3" seed={9} c="teal" />
        </div>
        <div className="ilx-c__pads">
          <span className="ilx-c__pad ilx-ink">
            <I n="mic" /> MIC
          </span>
          <span className="ilx-c__pad ilx-ink">
            <I n="cam" /> PHOTO
          </span>
        </div>
      </div>
      <span className="ilx-c__pad ilx-c__pad--go ilx-c__pad--big ilx-ink" data-c="orange">
        SAVE ↵
      </span>
    </div>
  );
}

function InboxC() {
  return (
    <div className="ilx ilx-ph ilx-ph--c ilx-paper">
      <div className="ilx-c__phead">
        <span className="ilx-c__logo ilx-ink">
          IDEAS<b>·</b>LAB
        </span>
        <span className="ilx-c__lcd ilx-ink" data-c="green">
          <small>SAVED</small>
          <b>OK</b>
        </span>
      </div>
      <div className="ilx-ph__body">
        <span className="ilx-c__lab">
          <i data-c="teal" /> INBOX · CHANNELS
        </span>
        {C.INBOX.map((i, n) => (
          <div className="ilx-c__row ilx-ink" key={i.id} data-s={i.state}>
            <span className="ilx-c__chn">CH {String(n + 1).padStart(2, '0')}</span>
            <span className="ilx-c__rt">{i.text}</span>
            <span className="ilx-c__meter" aria-hidden="true">
              {Array.from({ length: 8 }, (_, k) => (
                <i key={k} data-on={k < (i.state === 'planned' ? 6 : 2) || undefined} />
              ))}
            </span>
            <span className="ilx-c__chk">
              {i.kt} · {i.at}
            </span>
          </div>
        ))}
      </div>
      <div className="ilx-c__cue ilx-ink">
        <small>CUE AT A TERMINAL</small>
        <b>plan my new ideas</b>
      </div>
    </div>
  );
}

function PlanC() {
  return (
    <div className="ilx ilx-c ilx-paper">
      <TopC on={2} />
      <div className="ilx-c__desk ilx-c__desk--plan">
        <section className="ilx-c__deck ilx-ink">
          <span className="ilx-c__lab">
            <i data-c="pink" /> DECK B · PROOF · BUSINESS · TIER 2 · DRAFT REV A
          </span>
          <div className="ilx-c__title ilx-c__title--big">
            <strong>Proof</strong>
            <span>{PROOF.line}</span>
          </div>
          <Track w={620} h={86} />
          <ol className="ilx-c__glance">
            {PROOF.glance.slice(0, 5).map((g, n) => (
              <li key={g.k}>
                <b>{g.k.toUpperCase()}</b>
                <span>{g.v}</span>
                <em>{String(n + 1).padStart(2, '0')}</em>
              </li>
            ))}
          </ol>
        </section>
        <section className="ilx-c__deck ilx-ink">
          <span className="ilx-c__lab">
            <i data-c="orange" /> CUE · DESIGN OPTIONS
          </span>
          <div className="ilx-c__cues">
            {[
              ['A', 'The shop list', 'list'],
              ['B', 'Tomorrow’s tray', 'tray'],
            ].map(([l, t, k], i) => (
              <figure key={l} className="ilx-c__cuepad ilx-ink" data-on={i === 0 || undefined}>
                <OptionSketch k={k} seed={i * 9 + 4} c="teal" />
                <figcaption>
                  <b>{l}</b> {t}
                </figcaption>
              </figure>
            ))}
          </div>
          <span className="ilx-c__hint ilx-hand">note: A’s list, B’s warmth</span>
          <div className="ilx-c__pads">
            <span className="ilx-c__pad ilx-ink" data-c="orange">
              <I n="doc" /> EXPORT PDF
            </span>
            <span className="ilx-c__pad ilx-ink" data-c="teal">
              <I n="play" s={14} /> VIDEO PROMPT
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}

const SCREENS = {
  a: { Home: HomeA, Capture: CaptureA, Inbox: InboxA, Plan: PlanA },
  b: { Home: HomeB, Capture: CaptureB, Inbox: InboxB, Plan: PlanB },
  c: { Home: HomeC, Capture: CaptureC, Inbox: InboxC, Plan: PlanC },
};

/* ── figure 2.1: the three looks, one at a time ──────────────────────────── */
export function SiteMocks() {
  const { picks } = usePicks(C.PLAN_ID);
  const look = C.DECISIONS.find((d) => d.id === 'look');
  const picked = choiceOf(look, picks).option.id;
  const [dir, setDir] = useState(null);
  const cur = dir || picked;
  const L = C.LOOKS.find((l) => l.id === cur);
  const S = SCREENS[cur];
  return (
    <div className="ilx-mocks" data-dir={cur}>
      <div className="ilx-tabs" role="tablist" aria-label="Looks">
        {C.LOOKS.map((l) => (
          <button key={l.id} type="button" role="tab" aria-selected={cur === l.id} className="ilx-tab" onClick={() => setDir(l.id)}>
            <span className="ilx-tab__l">{l.id.toUpperCase()}</span>
            {l.name}
            {picked === l.id && <span className="ilx-tab__pick ilp-hand">{picks.look?.pick ? 'your pick' : 'the default'}</span>}
          </button>
        ))}
      </div>
      <p className="ilx-mocks__line">{L.line}</p>
      <div className="ilx-mocks__row">
        <Browser url={C.SITE_URL} label={`${cur.toUpperCase()} · home: capture, the inbox and your ideas`}>
          <Scaled>
            <S.Home />
          </Scaled>
        </Browser>
      </div>
      <div className="ilx-mocks__row ilx-mocks__row--phones">
        <Phone width={272} label="New idea, on the bus" className={`ilx-phone ilx-phone--${cur}`}>
          <S.Capture />
        </Phone>
        <Phone width={272} label="Saved: it waits in the inbox" className={`ilx-phone ilx-phone--${cur}`}>
          <S.Inbox />
        </Phone>
        <ol className="ilx-mocks__notes">
          <li>
            <Micro>Paper, not pixels</Micro>
            <span>Every surface is textured paper; lines are pen, fills are coloured pencil, notes are your red pencil.</span>
          </li>
          <li>
            <Micro>Phone first</Micro>
            <span>Capture is one screen and one tap. Kind, tier and “for” can stay on “?”.</span>
          </li>
          <li>
            <Micro>Nothing runs here</Micro>
            <span>The phone only writes. Planning waits for a terminal, so it costs nothing until you ask.</span>
          </li>
        </ol>
      </div>
      <div className="ilx-mocks__row">
        <Browser url={`${C.SITE_URL}/ideas/proof`} label="A plan on the site: export, the glance, and its design options to pick from">
          <Scaled>
            <S.Plan />
          </Scaled>
        </Browser>
      </div>
    </div>
  );
}

/** The capture screen alone, in the picked look (chapter 03). */
export function PickedCapture() {
  const { picks } = usePicks(C.PLAN_ID);
  const cur = choiceOf(C.DECISIONS.find((d) => d.id === 'look'), picks).option.id;
  const Cap = SCREENS[cur].Capture;
  return (
    <Phone width={272} label={`New idea, in look ${cur.toUpperCase()}`} className={`ilx-phone ilx-phone--${cur}`}>
      <Cap />
    </Phone>
  );
}

/* ── figure 2.2: three layouts, as pencil wireframes ─────────────────────── */
const P = (d, k) => <path key={k} d={d} className="ilx-wp" />;
const F = (d, k, c = 'graphite') => <path key={k} d={d} className="ilx-wf-fill" data-c={c} />;
const T = (x, y, t, k, a = 'start', s) => (
  <text key={k} x={x} y={y} textAnchor={a} className="ilx-wt" style={s ? { fontSize: s } : undefined}>
    {t}
  </text>
);

function wireDesk(kind) {
  const out = [P(rect(10, 10, 620, 380, 1, 1.2), 'frame'), P(rect(24, 22, 592, 30, 2), 'bar'), T(36, 43, 'Ideas Lab', 'logo', 'start', 17), T(600, 43, 'nav · inbox (2)', 'nav', 'end')];
  if (kind === 'a') {
    out.push(P(rect(24, 66, 360, 186, 3), 'cap'), F(hachure(24, 66, 360, 32, 9, 4), 'caph', 'yellow'), T(36, 89, 'What’s the idea?', 't1', 'start', 19));
    [118, 140, 162].forEach((y, i) => out.push(P(line(40, y, 368, y, 10 + i, 0.6), `l${i}`)));
    out.push(T(40, 198, 'kind ☐ ☑ ☐    tier ③ 2 1 ?    for ___', 'opts'), P(rect(286, 214, 84, 26, 7), 'save'), F(hachure(286, 214, 84, 26, 5, 8), 'saveh', 'yellow'), T(328, 232, 'save', 'savet', 'middle'));
    out.push(P(rect(398, 66, 218, 186, 9), 'inbox'), T(410, 88, 'Inbox · waiting', 'it'));
    [104, 152, 200].forEach((y, i) => out.push(P(rect(410, y, 194, 38, 20 + i, 0.7), `c${i}`)));
    out.push(T(24, 276, 'Recent plans', 'rp'));
    [0, 1, 2, 3].forEach((i) => {
      out.push(P(rect(24 + i * 150, 286, 138, 92, 30 + i), `p${i}`), P(line(24 + i * 150, 286, 162 + i * 150, 344, 40 + i, 0.5), `x${i}`), P(line(162 + i * 150, 286, 24 + i * 150, 344, 50 + i, 0.5), `y${i}`));
    });
  } else if (kind === 'b') {
    out.push(P(rect(24, 64, 592, 40, 3), 'cap'), T(36, 89, 'new idea …', 'cap-t'), P(ellipse(578, 84, 26, 14, 5), 'plus'), F(hachure(556, 74, 44, 20, 4, 6), 'plush', 'yellow'), T(578, 89, '+ add', 'plus-t', 'middle'));
    ['Waiting', 'Planned', 'Building', 'Shelved'].forEach((c, i) => {
      const x = 24 + i * 150;
      out.push(T(x, 128, c, `h${i}`), P(line(x, 136, x + 138, 136, 60 + i, 0.6), `u${i}`));
      Array.from({ length: [3, 2, 1, 1][i] }, (_, j) => out.push(P(rect(x, 148 + j * 76, 138, 64, 70 + i * 5 + j), `k${i}${j}`), ...(j === 0 ? [F(hachure(x, 148, 138, 16, 6, 80 + i), `kh${i}`, ['amber', 'sky', 'green', 'graphite'][i])] : [])));
    });
  } else {
    [0, 1, 2].forEach((i) => out.push(P(rect(330 + i * 74, 26, 64, 22, 3 + i, 0.6), `lcd${i}`)));
    out.push(P(rect(24, 66, 220, 312, 4), 'da'), T(36, 88, 'deck A · capture', 'dat'), P(rect(36, 98, 196, 76, 5), 'scr'), F(hachure(36, 98, 196, 76, 7, 6), 'scrh', 'graphite'));
    [0, 1, 2].forEach((i) => out.push(P(ellipse(64 + i * 70, 222, 22, 22, 9 + i), `kn${i}`), P(line(64 + i * 70, 222, 64 + i * 70 + 12, 206, 14 + i), `kp${i}`)));
    [0, 1, 2].forEach((i) => out.push(P(rect(36 + i * 68, 290, 58, 58, 17 + i), `pad${i}`)));
    out.push(F(hachure(172, 290, 58, 58, 5, 20), 'padh', 'orange'));
    out.push(P(rect(258, 66, 124, 312, 21), 'mx'), T(270, 88, 'mixer', 'mxt'));
    [0, 1, 2, 3, 4].forEach((i) => {
      const x = 272 + i * 21;
      out.push(P(line(x + 8, 110, x + 8, 340, 30 + i, 0.4), `ft${i}`), P(rect(x + 2, 300 - i * 34, 12, 12, 40 + i, 0.4), `fc${i}`), F(hachure(x + 2, 300 - i * 34, 12, 12, 3, 41 + i), `fch${i}`, ['amber', 'amber', 'teal', 'teal', 'green'][i]));
    });
    out.push(P(rect(396, 66, 220, 312, 22), 'db'), T(408, 88, 'deck B · plan', 'dbt'));
    for (let i = 0; i < 40; i += 1) out.push(P(`M${410 + i * 5} ${136 - (6 + Math.abs(Math.sin(i * 0.7) * 16))} V${136 + 6 + Math.abs(Math.sin(i * 0.7) * 16)}`, `w${i}`));
    [186, 214, 242].forEach((y, i) => out.push(P(line(410, y, 600, y, 50 + i, 0.6), `g${i}`)));
    [0, 1].forEach((i) => out.push(P(rect(410 + i * 98, 290, 88, 58, 60 + i), `bp${i}`)));
  }
  return out;
}

function wirePhone(kind) {
  const out = [P(rect(8, 8, 184, 384, 2, 1.2), 'frame'), P(line(80, 22, 120, 22, 3, 0.4), 'notch')];
  if (kind === 'a') {
    out.push(T(22, 56, 'What’s the idea?', 't', 'start', 15), P(rect(22, 66, 156, 120, 4), 'f'));
    [92, 116, 140, 164].forEach((y, i) => out.push(P(line(30, y, 170, y, 10 + i, 0.5), `l${i}`)));
    out.push(T(22, 214, 'kind  ☐ ☑ ☐', 'k'), T(22, 240, 'tier  ③ 2 1 ?', 'ti'), T(22, 266, 'for   ________', 'fo'), P(rect(22, 284, 156, 30, 7), 'ph'), T(100, 304, '+ photo', 'pht', 'middle'), P(rect(22, 330, 156, 40, 8), 's'), F(hachure(22, 330, 156, 40, 5, 9), 'sh', 'yellow'), T(100, 355, 'save', 'st', 'middle', 15));
  } else if (kind === 'b') {
    out.push(T(22, 56, 'Ideas', 't', 'start', 15));
    ['waiting', 'planned', 'building'].forEach((c, i) => {
      out.push(T(22, 88 + i * 98, c, `h${i}`), P(rect(22, 96 + i * 98, 156, 64, 20 + i), `k${i}`), F(hachure(22, 96 + i * 98, 156, 14, 6, 30 + i), `kh${i}`, ['amber', 'sky', 'green'][i]));
    });
    out.push(P(ellipse(160, 362, 18, 18, 40), 'fab'), F(hachure(144, 346, 32, 32, 4, 41), 'fabh', 'yellow'), T(160, 368, '+', 'fabt', 'middle', 18));
  } else {
    out.push(P(rect(22, 40, 156, 90, 4), 'scr'), F(hachure(22, 40, 156, 90, 7, 5), 'scrh', 'graphite'));
    [0, 1].forEach((i) => out.push(P(ellipse(62 + i * 76, 178, 24, 24, 9 + i), `kn${i}`), P(line(62 + i * 76, 178, 74 + i * 76, 162, 12 + i), `kp${i}`), T(62 + i * 76, 222, i ? 'tier' : 'kind', `knt${i}`, 'middle')));
    [0, 1].forEach((i) => out.push(P(rect(22 + i * 82, 244, 74, 50, 14 + i), `pd${i}`)));
    out.push(P(rect(22, 312, 156, 58, 18), 'go'), F(hachure(22, 312, 156, 58, 5, 19), 'goh', 'orange'), T(100, 346, 'SAVE', 'got', 'middle', 15));
  }
  return out;
}

export function Wireframes() {
  const lays = C.DECISIONS.find((d) => d.id === 'layout').options;
  return (
    <div className="ilx-wires">
      {lays.map((o, i) => (
        <section key={o.id} className="ilx-wires__col" data-b="fade">
          <div className="ilx-wires__head">
            <span className="ilx-wires__l">W{i + 1}</span>
            <strong>{o.label}</strong>
            <span>{o.line}</span>
          </div>
          <div className="ilx-wires__pair ilx-paper ilx-paper--wire" style={{ '--r': `${[-0.4, 0.3, -0.2][i]}deg` }}>
            <div className="ilx-wires__desk">
              <Scaled w={640}>
                <Sk w={640} h={400}>
                  {wireDesk(o.id)}
                </Sk>
              </Scaled>
            </div>
            <div className="ilx-wires__phone">
              <Scaled w={200}>
                <Sk w={200} h={400}>
                  {wirePhone(o.id)}
                </Sk>
              </Scaled>
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}

/* ── figure 4.3: design options by tier ──────────────────────────────────── */
function MiniScreen({ grey, tone, k }) {
  return (
    <span className="ilx-mini" data-grey={grey || undefined} data-tone={tone}>
      <i className="ilx-mini__bar" />
      <i className="ilx-mini__hero" />
      <span className="ilx-mini__rows">
        <i />
        <i />
        <i />
      </span>
      <b>{k}</b>
    </span>
  );
}

export function DesignTiers() {
  const tones = ['blue', 'magenta', 'amber'];
  return (
    <ol className="ilx-dt">
      {C.DESIGN_TIERS.map((t) => (
        <li key={t.tier} data-b="fade">
          <span className="ilx-dt__tier">
            <span className="ilx-dt__n">{t.tier}</span>
            tier {t.tier}
          </span>
          <span className="ilx-dt__minis">
            {Array.from({ length: t.n }, (_, i) => (
              <MiniScreen key={i} grey={t.tier === 3} tone={tones[i]} k={'ABC'[i]} />
            ))}
            {t.tier === 1 && <span className="ilx-dt__plus ilp-hand">+ a render</span>}
          </span>
          <strong>{t.what}</strong>
          <span>{t.d}</span>
          <Micro>drawn by {t.by}</Micro>
        </li>
      ))}
    </ol>
  );
}
