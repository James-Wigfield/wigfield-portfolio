import { useState } from 'react';
import { useWidth } from './kit/useWidth';
import { Phone, Browser } from './kit/Device';
import { Micro } from './kit/Base';
import { usePicks, choiceOf } from './kit/picks';
import { HERO_IMG } from './heroImg';
import { PROOF } from './specimen/proof';
import * as C from './content';

/* ============================================================================
   IDEAS LAB · PLAN — mock-ups of the new site (chapter 02) and its
   wireframes. Three looks (A drafting table · B night shift · C pinboard),
   each drawn as real HTML screens: home (desktop), new idea + inbox (phone),
   a plan (desktop). Screens keep their own colours in every portal theme,
   the way a screenshot would (.ilx-* in site-mocks.css). Desktop screens are
   laid out at a fixed design width and zoomed to fit the figure.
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
  mic: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3',
  cam: 'M4 8h3l2-3h6l2 3h3v11H4zM12 10.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  plus: 'M12 5v14M5 12h14',
  down: 'M6 9l6 6 6-6',
  doc: 'M7 3h7l4 4v14H7zM14 3v4h4M10 13h5M10 17h5',
  play: 'M8 5.5v13l10.5-6.5z',
  term: 'M4 6l5 5-5 5M11 17h8',
  back: 'M15 6l-6 6 6 6',
  check: 'M5 12.5l4.5 4.5L19 7',
};
function I({ n, s = 16 }) {
  return (
    <svg viewBox="0 0 24 24" width={s} height={s} className="ilx-i" aria-hidden="true">
      <path d={ICON[n]} />
    </svg>
  );
}

// small made-up thumbnails, coloured by each look's tokens
const THUMB = {
  tide: (
    <>
      <path d="M0 60 C30 40, 50 40, 80 58 S130 76, 160 50 V96 H0 Z" className="ilx-th__a" />
      <path d="M118 16 V44 M118 16 L138 24 L118 32" className="ilx-th__l" />
    </>
  ),
  kiln: (
    <>
      <path d="M50 86 V48 A30 30 0 0 1 110 48 V86 Z" className="ilx-th__a" />
      <path d="M80 76 C70 66, 78 58, 80 52 C84 60, 92 66, 80 76" className="ilx-th__l" />
    </>
  ),
  garden: (
    <>
      <rect x="26" y="60" width="108" height="20" className="ilx-th__a" />
      {[44, 66, 88, 110].map((x) => (
        <path key={x} d={`M${x} 60 v-14 M${x} 50 c-6 -2 -8 -8 -8 -10 M${x} 48 c6 -2 8 -8 8 -10`} className="ilx-th__l" />
      ))}
    </>
  ),
};
function Thumb({ hero }) {
  if (hero === 'proof' && HERO_IMG) return <img src={HERO_IMG} alt="" className="ilx-thumb ilx-thumb--img" loading="lazy" />;
  return (
    <svg viewBox="0 0 160 96" className="ilx-thumb" aria-hidden="true">
      <rect width="160" height="96" className="ilx-th" />
      {THUMB[hero]}
    </svg>
  );
}

const STATE = { waiting: 'waiting for a terminal', pulled: 'pulled · planning', planned: 'planned · open the draft' };
const LIFE = { planned: 'planned', building: 'building', shelved: 'shelved' };

function S({ s, children }) {
  return (
    <span className="ilx-dot" data-s={s}>
      <i aria-hidden="true" />
      {children}
    </span>
  );
}

function Seg({ k, opts, on }) {
  return (
    <span className="ilx-seg">
      <span className="ilx-seg__k">{k}</span>
      <span className="ilx-seg__opts">
        {opts.map((o) => (
          <span key={o} data-on={o === on || undefined}>
            {o}
          </span>
        ))}
      </span>
    </span>
  );
}

const TYPED = 'night market stall finder, a map of what’s open tonight and what each stall has';
const WAITING = C.INBOX.filter((i) => i.state === 'waiting');

/* ── A · drafting table ──────────────────────────────────────────────────── */
function HomeA() {
  return (
    <div className="ilx ilx-a">
      <header className="ilx-a__bar">
        <span className="ilx-a__logo">
          Ideas Lab<i>working name</i>
        </span>
        <nav>
          <span data-on="">Home</span>
          <span>
            Inbox <b>2</b>
          </span>
          <span>Ideas</span>
          <span>How it works</span>
        </nav>
        <span className="ilx-a__who">signed in · this PC</span>
      </header>
      <div className="ilx-a__hero">
        <section className="ilx-a__cap">
          <span className="ilx-micro">New idea · sheet 014</span>
          <h2>What’s the idea?</h2>
          <div className="ilx-a__paper">
            <span className="ilx-hand">{TYPED}</span>
            <i className="ilx-caret" />
          </div>
          <div className="ilx-a__opts">
            <Seg k="Kind" opts={['Personal', 'Business', 'Not sure']} on="Business" />
            <Seg k="Tier" opts={['3', '2', '1', '?']} on="3" />
            <Seg k="For" opts={['its own thing ▾']} on="its own thing ▾" />
          </div>
          <div className="ilx-a__go">
            <span className="ilx-a__ghost">
              <I n="mic" /> Dictate
            </span>
            <span className="ilx-a__ghost">
              <I n="cam" /> Photo
            </span>
            <span className="ilx-a__save">
              Save to inbox <I n="arrow" />
            </span>
          </div>
        </section>
        <aside className="ilx-a__inbox">
          <div className="ilx-a__head">
            <span className="ilx-micro">Inbox</span>
            <span>2 waiting for a terminal</span>
          </div>
          <ol>
            {C.INBOX.map((i) => (
              <li key={i.id}>
                <span className="ilx-a__at">{i.at}</span>
                <span className="ilx-a__q">“{i.text}”</span>
                <span className="ilx-a__meta">
                  {i.kt} · <S s={i.state}>{STATE[i.state]}</S>
                </span>
              </li>
            ))}
          </ol>
          <p className="ilx-hand ilx-a__note">at a terminal, say “plan my new ideas”</p>
        </aside>
      </div>
      <section className="ilx-a__plans">
        <div className="ilx-a__head">
          <span className="ilx-micro">Recent plans</span>
          <span>All ideas →</span>
        </div>
        <ul>
          {C.GALLERY.map((g) => (
            <li key={g.slug}>
              <Thumb hero={g.hero} />
              <span className="ilx-a__tb">
                <strong>{g.title}</strong>
                <span>{g.line}</span>
                <span className="ilx-a__meta">
                  {g.kt} · <S s={g.life}>{g.life === 'planned' ? g.status : `${LIFE[g.life]} · ${g.status}`}</S>
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/* ── B · night shift ─────────────────────────────────────────────────────── */
function HomeB() {
  const rows = [
    ...WAITING.map((i) => ({ k: i.id, s: 'waiting', t: i.text, kt: i.kt, age: i.at, act: 'plan at a terminal' })),
    ...C.GALLERY.map((g) => ({ k: g.slug, s: g.life, t: `${g.title} · ${g.line}`, kt: g.kt, age: g.status, act: g.life === 'shelved' ? 'reopen' : 'open' })),
  ];
  return (
    <div className="ilx ilx-b">
      <aside className="ilx-b__side">
        <span className="ilx-b__logo">
          ideas_lab<i />
        </span>
        <nav>
          {[
            ['Inbox', 2, 'waiting'],
            ['Planned', 2, 'planned'],
            ['Building', 1, 'building'],
            ['Shelved', 1, 'shelved'],
          ].map(([t, n, s], i) => (
            <span key={t} data-on={i === 0 || undefined}>
              <S s={s}>{t}</S>
              <b>{n}</b>
            </span>
          ))}
        </nav>
        <span className="ilx-b__sep" />
        <span className="ilx-b__link">All ideas · 6</span>
        <span className="ilx-b__link">How it works</span>
        <span className="ilx-b__foot">signed in · this PC</span>
      </aside>
      <main className="ilx-b__main">
        <span className="ilx-b__label">new idea</span>
        <div className="ilx-b__cmd">
          <span className="ilx-b__prompt">›</span>
          <span className="ilx-b__typed">{TYPED}</span>
          <i className="ilx-caret" />
          <span className="ilx-b__kbd">↵ save to inbox</span>
        </div>
        <div className="ilx-b__flags">
          <Seg k="kind" opts={['personal', 'business', '?']} on="business" />
          <Seg k="tier" opts={['3', '2', '1', '?']} on="3" />
          <Seg k="for" opts={['own ▾']} on="own ▾" />
          <span className="ilx-b__tool">
            <I n="mic" s={14} /> dictate
          </span>
          <span className="ilx-b__tool">
            <I n="cam" s={14} /> photo
          </span>
        </div>
        <div className="ilx-b__grid">
          <section className="ilx-b__queue">
            <div className="ilx-b__qh">
              <span>queue</span>
              <span>kind · tier</span>
              <span>age · status</span>
              <span />
            </div>
            {rows.map((r) => (
              <div className="ilx-b__row" key={r.k} data-s={r.s}>
                <span className="ilx-b__t">
                  <S s={r.s} />
                  {r.t}
                </span>
                <span>{r.kt}</span>
                <span>{r.age}</span>
                <span className="ilx-b__act">{r.act} →</span>
              </div>
            ))}
          </section>
          <section className="ilx-b__term">
            <span className="ilx-b__label">next, at a terminal</span>
            <pre>
              <span className="ilx-b__dim">$</span> claude{'\n'}
              <span className="ilx-b__lime">&gt;</span> plan my new ideas{'\n'}
              <span className="ilx-b__dim">  2 waiting · newest first</span>
            </pre>
            <span className="ilx-b__copy">copy</span>
          </section>
        </div>
      </main>
    </div>
  );
}

/* ── C · pinboard ────────────────────────────────────────────────────────── */
const COLS_C = [
  { t: 'Jotted', items: WAITING.map((i) => ({ k: i.id, t: i.text, kt: i.kt, s: i.at, tone: 'y' })) },
  { t: 'Planned', items: C.GALLERY.filter((g) => g.life === 'planned').map((g) => ({ k: g.slug, t: g.title, d: g.line, kt: g.kt, s: g.status, tone: 'm', hero: g.hero })) },
  { t: 'Building', items: C.GALLERY.filter((g) => g.life === 'building').map((g) => ({ k: g.slug, t: g.title, d: g.line, kt: g.kt, s: g.status, tone: 'b', hero: g.hero })) },
  { t: 'Shelved', items: C.GALLERY.filter((g) => g.life === 'shelved').map((g) => ({ k: g.slug, t: g.title, d: g.line, kt: g.kt, s: g.status, tone: 'g' })) },
];
function HomeC() {
  return (
    <div className="ilx ilx-c">
      <header className="ilx-c__bar">
        <span className="ilx-c__logo">IDEAS LAB</span>
        <nav>
          <span data-on="">Board</span>
          <span>Inbox 2</span>
          <span>How it works</span>
        </nav>
      </header>
      <section className="ilx-c__hero">
        <h2>
          Got an
          <br />
          idea?
        </h2>
        <div className="ilx-c__note">
          <i className="ilx-c__pin" />
          <span className="ilx-hand">{TYPED}</span>
          <div className="ilx-c__opts">
            <Seg k="kind" opts={['personal', 'business', '?']} on="business" />
            <Seg k="tier" opts={['3', '2', '1', '?']} on="3" />
          </div>
          <div className="ilx-c__go">
            <span className="ilx-c__ghost">
              <I n="mic" s={15} /> talk
            </span>
            <span className="ilx-c__ghost">
              <I n="cam" s={15} /> photo
            </span>
            <span className="ilx-c__save">
              Pin it <I n="arrow" s={15} />
            </span>
          </div>
        </div>
      </section>
      <section className="ilx-c__board">
        {COLS_C.map((c) => (
          <div className="ilx-c__col" key={c.t}>
            <span className="ilx-c__ch">
              {c.t} <b>{c.items.length}</b>
            </span>
            {c.items.map((it, i) => (
              <div className="ilx-c__card" key={it.k} data-tone={it.tone} style={{ '--r': `${[-1.6, 1.2, -0.6, 1.8][(i + c.t.length) % 4]}deg` }}>
                <i className="ilx-c__pin" />
                {it.hero && <Thumb hero={it.hero} />}
                {it.d ? <strong>{it.t}</strong> : <span className="ilx-hand">{it.t}</span>}
                {it.d && <span>{it.d}</span>}
                <span className="ilx-c__meta">
                  {it.kt} · {it.s}
                </span>
              </div>
            ))}
          </div>
        ))}
      </section>
    </div>
  );
}

/* ── phone: new idea + inbox (one markup, three skins) ───────────────────── */
function CaptureScreen({ dir }) {
  return (
    <div className={`ilx ilx-ph ilx-ph--${dir}`}>
      <div className="ilx-ph__bar">
        <I n="back" />
        <strong>New idea</strong>
        <span>Inbox 2</span>
      </div>
      <div className="ilx-ph__body">
        <span className="ilx-ph__k">What’s the idea?</span>
        <div className="ilx-ph__field">
          <span className={dir === 'b' ? '' : 'ilx-hand'}>{TYPED}</span>
          <i className="ilx-caret" />
        </div>
        <span className="ilx-ph__hint">
          <I n="mic" s={13} /> tap the keyboard mic to dictate
        </span>
        <Seg k="Kind" opts={['Personal', 'Business', '?']} on="Business" />
        <Seg k="Tier" opts={['3', '2', '1', '?']} on="3" />
        <Seg k="For" opts={['its own thing ▾']} on="its own thing ▾" />
        <span className="ilx-ph__photo">
          <I n="cam" s={15} /> Add a photo or sketch
        </span>
      </div>
      <span className="ilx-ph__save">
        Save to inbox <I n="arrow" s={15} />
      </span>
    </div>
  );
}

function InboxScreen({ dir }) {
  return (
    <div className={`ilx ilx-ph ilx-ph--${dir}`}>
      <div className="ilx-ph__bar">
        <I n="back" />
        <strong>Inbox</strong>
        <span>
          <I n="plus" s={15} />
        </span>
      </div>
      <div className="ilx-ph__toast">
        <I n="check" s={14} /> Saved · waits for a terminal
      </div>
      <ol className="ilx-ph__list">
        {C.INBOX.map((i, n) => (
          <li key={i.id} data-new={n === 0 || undefined}>
            <span className="ilx-ph__q">{i.text}</span>
            <span className="ilx-ph__meta">
              {i.kt} · {i.at}
            </span>
            <S s={i.state}>{STATE[i.state]}</S>
          </li>
        ))}
      </ol>
      <div className="ilx-ph__tip">
        <span>At a terminal</span>
        <code>plan my new ideas</code>
      </div>
    </div>
  );
}

/* ── a plan on the site (desktop) ────────────────────────────────────────── */
const GLANCE_MOCK = PROOF.glance.slice(0, 5);
const SPEC_N = Object.fromEntries(PROOF.chapters.map((c, i) => [c.id, String(i + 1).padStart(2, '0')]));
function PlanScreen({ dir }) {
  return (
    <div className={`ilx ilx-pl ilx-pl--${dir}`}>
      <div className="ilx-pl__crumb">
        Ideas <span>/</span> Proof
      </div>
      <div className="ilx-pl__head">
        <div>
          <span className="ilx-pl__kt">business · tier 2 · app idea · draft rev A</span>
          <h2>Proof</h2>
          <p>{PROOF.line}</p>
        </div>
        <div className="ilx-pl__exp">
          <span className="ilx-pl__pdf">
            <I n="doc" s={15} /> Export PDF
          </span>
          <span className="ilx-pl__vid">
            <I n="play" s={13} /> Video overview prompt <I n="down" s={13} />
          </span>
        </div>
      </div>
      <div className="ilx-pl__body">
        <section className="ilx-pl__glance">
          <span className="ilx-pl__label">At a glance</span>
          <ol>
            {GLANCE_MOCK.map((g) => (
              <li key={g.k}>
                <b>{g.k}</b>
                <span>{g.v}</span>
                <em>→ {SPEC_N[g.to]}</em>
              </li>
            ))}
          </ol>
        </section>
        <section className="ilx-pl__pick">
          <span className="ilx-pl__label">04 · Design options · pick one</span>
          <div className="ilx-pl__opts">
            {[
              ['A', 'The shop list', 'list'],
              ['B', 'Tomorrow’s tray', 'tray'],
            ].map(([l, t, k], i) => (
              <div className="ilx-pl__opt" key={l} data-on={i === 0 || undefined}>
                <svg viewBox="0 0 120 80" className="ilx-pl__art" aria-hidden="true">
                  <rect x="38" y="4" width="44" height="72" rx="6" className="ilx-pl__dev" />
                  {k === 'list'
                    ? [16, 28, 40, 52].map((y) => <path key={y} d={`M44 ${y}h20M70 ${y}h6`} className="ilx-pl__ln" />)
                    : [
                        [48, 22],
                        [62, 22],
                        [48, 38],
                        [62, 38],
                        [55, 54],
                      ].map(([x, y]) => <ellipse key={`${x}${y}`} cx={x + 5} cy={y} rx="6" ry="4.5" className="ilx-pl__loaf" />)}
                </svg>
                <span>
                  <b>{l}</b> {t}
                </span>
              </div>
            ))}
          </div>
          <span className="ilx-pl__note">{noteFor(dir)}</span>
        </section>
      </div>
    </div>
  );
}
function noteFor(dir) {
  return dir === 'b' ? '// your note: A’s list, B’s warmth' : dir === 'c' ? 'your note: A’s list, B’s warmth!' : 'your note: A’s list, B’s warmth';
}

const HOMES = { a: HomeA, b: HomeB, c: HomeC };

/* ── figure 2.1: the three looks, one at a time ──────────────────────────── */
export function SiteMocks() {
  const { picks } = usePicks(C.PLAN_ID);
  const look = C.DECISIONS.find((d) => d.id === 'look');
  const picked = choiceOf(look, picks).option.id;
  const [dir, setDir] = useState(null);
  const cur = dir || picked;
  const L = C.LOOKS.find((l) => l.id === cur);
  const Home = HOMES[cur];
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
      <div className="ilx-mocks__row ilx-mocks__row--home">
        <Browser url={`${C.SITE_URL}`} label={`${cur.toUpperCase()} · home, capture first: the box, the inbox, recent plans`}>
          <Scaled>
            <Home />
          </Scaled>
        </Browser>
      </div>
      <div className="ilx-mocks__row ilx-mocks__row--phones">
        <Phone width={272} label="New idea, on the bus" className={`ilx-phone ilx-phone--${cur}`}>
          <CaptureScreen dir={cur} />
        </Phone>
        <Phone width={272} label="Saved: it waits in the inbox" className={`ilx-phone ilx-phone--${cur}`}>
          <InboxScreen dir={cur} />
        </Phone>
        <ol className="ilx-mocks__notes">
          <li>
            <Micro>Phone first</Micro>
            <span>Capture is one screen and one tap. Kind, tier and “for” can stay on “?”.</span>
          </li>
          <li>
            <Micro>Nothing runs here</Micro>
            <span>The phone only writes. Planning waits for a terminal, so it costs nothing until you ask.</span>
          </li>
          <li>
            <Micro>Back at the PC</Micro>
            <span>The inbox row turns into a link to its draft plan once the skill publishes it.</span>
          </li>
        </ol>
      </div>
      <div className="ilx-mocks__row">
        <Browser url={`${C.SITE_URL}/ideas/proof`} label="A plan on the site: export, the glance, and its design options to pick from">
          <Scaled>
            <PlanScreen dir={cur} />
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
  return (
    <Phone width={272} label={`New idea, in look ${cur.toUpperCase()}`} className={`ilx-phone ilx-phone--${cur}`}>
      <CaptureScreen dir={cur} />
    </Phone>
  );
}

/* ── figure 2.2: two layouts as grey wireframes ──────────────────────────── */
function Box({ t, h, className = '', children }) {
  return (
    <div className={`ilx-wb ${className}`} style={h ? { minHeight: h } : undefined}>
      {t && <span className="ilx-wb__t">{t}</span>}
      {children}
    </div>
  );
}

function WireCapture() {
  return (
    <div className="ilx-wf">
      <Box t="logo · nav · inbox (2)" className="ilx-wb--bar" />
      <div className="ilx-wf__two">
        <Box t="What’s the idea?" h={150}>
          <span className="ilx-wb__lines" />
          <span className="ilx-wb__row">
            <i>kind</i>
            <i>tier</i>
            <i>for</i>
            <b>save</b>
          </span>
        </Box>
        <Box t="Inbox · waiting" h={150}>
          <span className="ilx-wb__list">
            <i />
            <i />
            <i />
          </span>
        </Box>
      </div>
      <Box t="Recent plans">
        <span className="ilx-wb__cards">
          <i />
          <i />
          <i />
          <i />
        </span>
      </Box>
    </div>
  );
}

function WireBoard() {
  return (
    <div className="ilx-wf">
      <Box t="logo · nav · filters" className="ilx-wb--bar">
        <b className="ilx-wb__plus">+ new idea</b>
      </Box>
      <div className="ilx-wf__cols">
        {['Jotted', 'Planned', 'Building', 'Shelved'].map((c, i) => (
          <Box key={c} t={c} h={260}>
            <span className="ilx-wb__stack">
              {Array.from({ length: [3, 2, 1, 1][i] }, (_, j) => (
                <i key={j} />
              ))}
            </span>
          </Box>
        ))}
      </div>
    </div>
  );
}

function WirePhone({ board }) {
  return (
    <div className="ilx-wf ilx-wf--ph">
      <Box t={board ? 'Board' : 'New idea'} className="ilx-wb--bar" />
      {board ? (
        <>
          <Box t="Jotted">
            <span className="ilx-wb__list">
              <i />
              <i />
            </span>
          </Box>
          <Box t="Planned">
            <span className="ilx-wb__list">
              <i />
            </span>
          </Box>
          <b className="ilx-wb__fab">+</b>
        </>
      ) : (
        <>
          <Box t="the idea" h={110}>
            <span className="ilx-wb__lines" />
          </Box>
          <Box t="kind · tier · for" />
          <Box t="photo" />
          <b className="ilx-wb__btn">save to inbox</b>
        </>
      )}
    </div>
  );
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
          <div className="ilx-wires__pair">
            <div className="ilx-wires__desk">
              <Scaled w={640}>{o.id === 'a' ? <WireCapture /> : <WireBoard />}</Scaled>
            </div>
            <div className="ilx-wires__phone">
              <Scaled w={200}>
                <WirePhone board={o.id === 'b'} />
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
