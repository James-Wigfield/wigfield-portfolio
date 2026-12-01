import { useState } from 'react';
import { useWidth } from './kit/useWidth';
import { Phone, Browser } from './kit/Device';
import { Micro } from './kit/Base';
import { usePicks, choiceOf } from './kit/picks';
import { PROOF } from './specimen/proof';
import { HERO_IMG } from './heroImg';
import shotList from './specimen/shot-list.webp';
import shotTray from './specimen/shot-tray.webp';
import heroPhone from './specimen/proof-hero-phone.webp';
import deviceList from './specimen/device-list.webp';
import deviceTray from './specimen/device-tray.webp';
import { Sk, DBox, Balloon, Leader, Dim, DimV, Arr, Knob } from './paper';
import { line, rect, ellipse, hachure, arc } from './sketch';
import * as C from './content';

/* ============================================================================
   IDEAS LAB · PLAN — mock-ups of the new site (chapter 02), rev E.
   White paper, Courier Prime, lots of air. Only diagrams and instruments
   are drawn by hand; pictures of the idea are real files (a Cycles render,
   headless-Edge shots of the specimen's screens, phones rendered lying on
   a shadow catcher).
     A · Typescript    one centred typed column; pictures are prints laid on
                       the page, numbered as plates
     B · Wide margin   a text column + a wide right margin for notes,
                       captions and small diagrams; pictures run full width
     C · Instrument    a calm panel: a fader per idea, a verdict meter, the
                       stages as a waveform; devices lie on the paper
   Each look: home (desktop), new idea + inbox (phone), an idea's plan page
   (desktop). Then the three layouts as drafting wireframes. Screens keep
   their own colours in every portal theme, like photos of the page.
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

/* ── the made-up content every look shows ────────────────────────────────── */
const TYPED = 'night market stall finder, a map of what’s open tonight and what each stall has';
const WAITING = C.INBOX.filter((i) => i.state === 'waiting');
const SHORT = { i1: 'Night market', i2: 'Glaze recipes' };
const kt = (s) => {
  const [k, t] = s.split(' · ');
  return `${k} ·\u00a0tier ${t === '?' ? 'unsure' : t}`;
};
/** meta lines: the dot stays with the word after it, so no line ends on a dot */
const meta = (...xs) => xs.filter(Boolean).join(' ·\u00a0');
/** one set of status words everywhere: planned · approved · building · shelved */
const life = (g) => {
  if (g.life === 'shelved') return 'shelved';
  if (g.life === 'building') return `building, ${g.status}`;
  return `${g.status.startsWith('approved') ? 'approved' : 'planned'}, ${g.status.split(' · ')[1] || ''}`;
};
// the specimen's own words, with plainer labels for the site's pages
const LINE = 'Pre-orders for one neighbourhood bakery: order the night before, collect at 7 am.';
const KEYS = { Looks: 'Design', Works: 'System', 'For you': 'To decide' };
const GL = PROOF.glance.map((g) => ({ ...g, k: KEYS[g.k] || g.k }));
const GLANCE = GL.filter((g) => g.k !== 'Verdict').slice(0, 5);
const TIERS = ['3 quick', '2 standard', '1 deep', 'unsure'];
// the plan's spikes run first (its verdict: "go after 2 spikes"), then the build stages
const SPIKES = { n: '', title: 'Spikes', len: '1 session', builds: ['pay now or at pickup', 'walk-in guess'], spike: true };
const STAGES = [SPIKES, ...PROOF.stages].map((s) => ({ ...s, n_s: parseFloat(s.len) || 1 }));
const SESSIONS = STAGES.reduce((n, s) => n + s.n_s, 0);
const IMG = { loading: 'lazy', decoding: 'async', draggable: false };

/* ── typed parts shared by the looks ─────────────────────────────────────── */
function Field({ text = TYPED, className = '' }) {
  return (
    <div className={`ilx-field ${className}`}>
      <span>{text}</span>
      <i className="ilx-caret" />
    </div>
  );
}

function Choice({ k, opts, on, mark }) {
  return (
    <div className="ilx-choice">
      <span className="ilx-choice__k">
        {k}
        {mark && <sup>{mark}</sup>}
      </span>
      <span className="ilx-choice__o">
        {opts.map((o) => (
          <span key={o} data-on={o === on || undefined}>
            {o}
          </span>
        ))}
      </span>
    </div>
  );
}

/* ── diagrams (the drafting line) ────────────────────────────────────────── */
/** Look A, figure 1: one night's orders, phone to counter. */
function OrdersFig() {
  const boxes = [
    ['Order', 'phone, tonight'],
    ['Orders table', 'on the Worker'],
    ['Bake sheet', 'tablet, 4 am'],
    ['Collect', 'counter, 7 am'],
  ];
  const X = (i) => 12 + i * 152;
  return (
    <Sk w={620} h={186} className="ilx-fig" label="How Proof works: order on a phone tonight, the Worker keeps the orders, the bake sheet at 4 am, collect at 7 am">
      {boxes.map(([t, s], i) => (
        <g key={t}>
          <DBox x={X(i)} y={56} w={128} h={58} seed={i * 17 + 3} />
          <text x={X(i) + 12} y={80} className="ilx-dw-t ilx-dw-t--b">
            {t}
          </text>
          <text x={X(i) + 12} y={99} className="ilx-dw-t ilx-dw-t--grey ilx-dw-t--sm">
            {s}
          </text>
          <Leader x1={X(i) + 64} y1={24} x2={X(i) + 64} y2={53} seed={i + 30} />
          <Balloon x={X(i) + 64} y={16} n={i + 1} seed={i} />
          {i < 3 && <Arr x1={X(i) + 133} y1={85} x2={X(i + 1) - 5} y2={85} seed={i + 9} />}
        </g>
      ))}
      <Dim x1={X(0)} x2={X(3) + 128} y={156} label="8 pm to 7 am · 11 hours" seed={5} />
    </Sk>
  );
}

/** Look B, margin: where a new idea goes. */
function InboxFig() {
  const boxes = [
    ['Phone', 'new idea'],
    ['Inbox', 'waiting'],
    ['Terminal', 'planned'],
  ];
  return (
    <Sk w={300} h={124} className="ilx-fig" label="A new idea goes from your phone to the inbox, then a terminal plans it">
      {boxes.map(([t, s], i) => (
        <g key={t}>
          <DBox x={10 + i * 100} y={44} w={78} h={50} seed={i * 11 + 2} over={7} />
          <text x={18 + i * 100} y={66} className="ilx-dw-t ilx-dw-t--b ilx-dw-t--sm">
            {t}
          </text>
          <text x={18 + i * 100} y={83} className="ilx-dw-t ilx-dw-t--grey ilx-dw-t--sm">
            {s}
          </text>
          <Leader x1={49 + i * 100} y1={24} x2={49 + i * 100} y2={41} seed={i + 40} />
          <Balloon x={49 + i * 100} y={15} n={i + 1} r={8} seed={i + 3} />
          {i < 2 && <Arr x1={91 + i * 100} y1={69} x2={107 + i * 100} y2={69} seed={i + 4} />}
        </g>
      ))}
    </Sk>
  );
}

/** Look B, margin: the stages, each box as tall as its sessions. */
function StagesFig() {
  const unit = 42;
  const tops = STAGES.map((_, i) => 14 + STAGES.slice(0, i).reduce((n, s) => n + s.n_s * unit + 16, 0));
  const end = tops[tops.length - 1] + STAGES[STAGES.length - 1].n_s * unit;
  return (
    <Sk w={300} h={end + 16} className="ilx-fig" label="Proof's spikes, then its three build stages, each box as tall as its sessions: five sessions in all">
      {STAGES.map((s, i) => (
        <g key={s.n}>
          <DBox x={40} y={tops[i]} w={170} h={s.n_s * unit} seed={i * 13 + 5} over={7} hatch={s.spike} />
          <text x={50} y={tops[i] + 18} className="ilx-dw-t ilx-dw-t--b ilx-dw-t--sm">
            {s.title}
          </text>
          <text x={50} y={tops[i] + 33} className="ilx-dw-t ilx-dw-t--grey ilx-dw-t--sm">
            {s.len}
          </text>
          {!s.spike && <Balloon x={16} y={tops[i] + 15} n={s.n} r={8} seed={i + 6} />}
        </g>
      ))}
      <DimV x={240} y1={tops[0]} y2={end} label={`${SESSIONS} sessions`} seed={7} />
    </Sk>
  );
}

/* ── instruments (look C) ────────────────────────────────────────────────── */
const LEVELS = ['waiting', 'planned', 'approved', 'building'];
const FADERS = [
  { t: SHORT.i1, s: kt(C.INBOX[0].kt), lvl: 0 },
  { t: SHORT.i2, s: kt(C.INBOX[1].kt), lvl: 0 },
  { t: 'Proof', s: kt(C.GALLERY[0].kt), lvl: 1 },
  { t: 'Tide Tables', s: kt(C.GALLERY[1].kt), lvl: 2 },
  { t: 'Kiln Log', s: kt(C.GALLERY[2].kt), lvl: 3 },
];
function Faders() {
  const y = (l) => 236 - l * 64;
  const X = (i) => 150 + i * 106;
  return (
    <Sk w={640} h={318} className="ilx-faders" label="A fader for each idea, set to where it is up to: waiting, planned, approved or building">
      {LEVELS.map((l, k) => (
        <text key={l} x={86} y={y(k) + 4} textAnchor="end" className="ilx-dw-t ilx-dw-t--grey ilx-dw-t--sm">
          {l}
        </text>
      ))}
      {FADERS.map((f, i) => (
        <g key={f.t}>
          <path d={line(X(i), 22, X(i), 252, i * 7 + 1, 0.2)} className="ilx-dw-slot" />
          <path d={line(X(i), 24, X(i), 250, i * 7 + 2, 0.2)} className="ilx-dw-ink ilx-dw-ink--thin" />
          {LEVELS.map((l, k) => (
            <path key={l} d={`${line(X(i) - 16, y(k), X(i) - 8, y(k), i * 3 + k, 0.2)} ${line(X(i) + 8, y(k), X(i) + 16, y(k), i * 5 + k, 0.2)}`} className="ilx-dw-ink ilx-dw-ink--hair" />
          ))}
          <path d={hachure(X(i) - 17, y(f.lvl) - 10, 34, 20, 3.4, i + 20)} className="ilx-dw-hatch" />
          <path d={rect(X(i) - 17, y(f.lvl) - 10, 34, 20, i + 31, 0.5)} className="ilx-dw-ink" />
          <path d={line(X(i) - 13, y(f.lvl), X(i) + 13, y(f.lvl), i + 41, 0.2)} className="ilx-dw-ink ilx-dw-ink--thin" />
          <text x={X(i)} y={280} textAnchor="middle" className="ilx-dw-t ilx-dw-t--b ilx-dw-t--sm">
            {f.t}
          </text>
          <text x={X(i)} y={298} textAnchor="middle" className="ilx-dw-t ilx-dw-t--grey ilx-dw-t--sm">
            {f.s.split(' ·')[0]}
          </text>
        </g>
      ))}
    </Sk>
  );
}

const VERDICTS = ['No', 'Park', 'Go after spikes', 'Go'];
function Meter() {
  const cx = 150;
  const cy = 132;
  const a = (k) => 200 + (140 * k) / (VERDICTS.length - 1);
  const rad = (d) => (d * Math.PI) / 180;
  const on = 2;
  return (
    <Sk w={300} h={150} className="ilx-meter" label="Verdict meter: the needle points to go after spikes">
      <path d={arc(cx, cy, 104, 196, 344, 3)} className="ilx-dw-ink" />
      <path d={arc(cx, cy, 92, 198, 342, 5)} className="ilx-dw-ink ilx-dw-ink--hair" />
      {VERDICTS.map((v, k) => (
        <g key={v}>
          <path d={line(cx + Math.cos(rad(a(k))) * 92, cy + Math.sin(rad(a(k))) * 92, cx + Math.cos(rad(a(k))) * 104, cy + Math.sin(rad(a(k))) * 104, k + 3, 0.2)} className="ilx-dw-ink" />
          <text x={cx + Math.cos(rad(a(k))) * 114} y={cy + Math.sin(rad(a(k))) * 112 + 2} textAnchor={k < 2 ? 'end' : 'start'} className="ilx-dw-t ilx-dw-t--sm" data-on={k === on || undefined}>
            {v}
          </text>
        </g>
      ))}
      <path d={line(cx, cy, cx + Math.cos(rad(a(on))) * 86, cy + Math.sin(rad(a(on))) * 86, 9, 0.2)} className="ilx-dw-red" />
      <path d={ellipse(cx, cy, 6, 6, 11, 0.4)} className="ilx-dw-ink" />
    </Sk>
  );
}

/** The plan's stages as a waveform, as wide as their sessions; a red playhead at "now". */
function Wave() {
  const W = 936;
  const H = 72;
  const total = STAGES.reduce((n, s) => n + s.n_s, 0);
  const starts = STAGES.map((_, i) => (STAGES.slice(0, i).reduce((n, s) => n + s.n_s, 0) / total) * W);
  const bars = Array.from({ length: Math.floor(W / 6) }, (_, i) => {
    const x = 3 + i * 6;
    const seg = starts.filter((s) => s <= x).length - 1;
    const t = (x - starts[seg]) / ((STAGES[seg].n_s / total) * W);
    const peaks = STAGES[seg].builds.length;
    const env = Math.abs(Math.sin(Math.PI * Math.min(1, Math.max(0, t)) * peaks)) ** 2.2;
    const amp = 1.5 + env * (27 + Math.sin(i * 1.7) * 2);
    return line(x, H / 2 - amp, x, H / 2 + amp, i + 3, 0.35);
  });
  return (
    <div className="ilx-wave">
      <Sk w={W} h={H + 8} label="The three stages as a waveform, each as wide as its sessions">
        <path d={line(0, H / 2, W, H / 2, 3, 0.2)} className="ilx-dw-ink ilx-dw-ink--hair" />
        <path d={bars.join(' ')} className="ilx-dw-ink ilx-dw-ink--wave" />
        {starts.slice(1).map((x, i) => (
          <path key={x} d={line(x, 0, x, H + 6, i + 50, 0.25)} className="ilx-dw-ink ilx-dw-ink--thin" />
        ))}
        <path d={line(2, 0, 2, H + 6, 77, 0.2)} className="ilx-dw-ink ilx-dw-ink--bold" />
        <text x={9} y={10} className="ilx-dw-t ilx-dw-t--sm ilx-dw-t--grey">
          now
        </text>
      </Sk>
      <div className="ilx-wave__marks">
        {STAGES.map((s, i) => (
          <span key={s.n} style={{ left: `${(starts[i] / W) * 100}%`, width: `${(s.n_s / total) * 100}%` }}>
            <b>{s.spike ? s.title : `${s.n} ${s.title}`}</b>
            {s.len}
          </span>
        ))}
      </div>
      <p className="ilx-wave__key">Width shows sessions. Each peak is one task in that stage.</p>
    </div>
  );
}

/* ═══ A · TYPESCRIPT ═══════════════════════════════════════════════════════ */
function TopA({ on }) {
  return (
    <header className="ilx-top">
      <span className="ilx-top__name">Ideas Lab</span>
      <nav>
        {['New idea', 'Inbox (2)', 'Ideas'].map((t, i) => (
          <span key={t} data-on={i === on || undefined}>
            {t}
          </span>
        ))}
      </nav>
    </header>
  );
}

function PlanTop() {
  return (
    <header className="ilx-top">
      <span className="ilx-top__crumb">
        Ideas Lab / Ideas / <b>Proof</b>
      </span>
      <nav>
        <span className="ilx-link">Export PDF</span>
        <span className="ilx-link">Video prompt</span>
      </nav>
    </header>
  );
}

function HomeA() {
  return (
    <div className="ilx ilx-a ilx-paper">
      <TopA on={0} />
      <div className="ilx-a__col">
        <section>
          <h2 className="ilx-lab">New idea</h2>
          <Field className="ilx-a__field" />
          <Choice k="Kind" opts={['personal', 'business', 'unsure']} on="business" />
          <Choice k="Tier" opts={TIERS} on="3 quick" />
          <Choice k="For" opts={['its own thing', 'a project']} on="its own thing" />
          <div className="ilx-a__acts">
            <span className="ilx-btn ilx-btn--solid">Save to inbox</span>
            <span className="ilx-link">Add photo</span>
          </div>
        </section>
        <section>
          <h2 className="ilx-lab">
            Inbox <span>2 waiting to be planned</span>
          </h2>
          <ol className="ilx-a__list">
            {WAITING.map((i, n) => (
              <li key={i.id}>
                <span>{n + 1}.</span>
                <span>
                  {i.text}
                  <small>{meta(kt(i.kt), i.at)}</small>
                </span>
              </li>
            ))}
          </ol>
        </section>
        <section>
          <h2 className="ilx-lab">Ideas</h2>
          <ul className="ilx-a__plans">
            {C.GALLERY.map((g) => (
              <li key={g.slug}>
                <b>{g.title}</b>
                <span>{g.line}</span>
                <small>{life(g)}</small>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function CaptureA() {
  return (
    <div className="ilx ilx-ph ilx-ph--a">
      <header className="ilx-ph__top">
        <b>Ideas Lab</b>
        <span>Inbox (2)</span>
      </header>
      <div className="ilx-ph__body">
        <h4 className="ilx-lab">New idea</h4>
        <Field className="ilx-ph__field" />
        <Choice k="Kind" opts={['personal', 'business', 'unsure']} on="business" />
        <Choice k="Tier" opts={TIERS} on="3 quick" />
        <Choice k="For" opts={['its own thing', 'a project']} on="its own thing" />
        <span className="ilx-link">Add photo</span>
      </div>
      <span className="ilx-btn ilx-btn--solid ilx-btn--ph">Save to inbox</span>
    </div>
  );
}

function InboxA() {
  return (
    <div className="ilx ilx-ph ilx-ph--a">
      <header className="ilx-ph__top">
        <b>Ideas Lab</b>
        <span>New idea</span>
      </header>
      <div className="ilx-ph__body">
        <h4 className="ilx-ph__title">Inbox</h4>
        <p className="ilx-ph__meta">Saved. Waiting to be planned.</p>
        <ol className="ilx-a__list ilx-a__list--ph">
          {C.INBOX.map((i, n) => (
            <li key={i.id}>
              <span>{n + 1}.</span>
              <span>
                {i.text}
                <small>{meta(kt(i.kt), i.state)}</small>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <p className="ilx-ph__foot">
        <span className="ilx-lab">At a terminal, type</span>
        <b>plan my new ideas</b>
      </p>
    </div>
  );
}

function PlanA() {
  return (
    <div className="ilx ilx-a ilx-a--plan ilx-paper">
      <PlanTop />
      <div className="ilx-a__col">
        <p className="ilx-lab">
          Business · tier 2 · rev A, draft <span className="ilx-open">2 decisions open</span>
        </p>
        <h1 className="ilx-title">Proof</h1>
        <p className="ilx-lead">{LINE}</p>
        <p className="ilx-verdict">
          <span className="ilx-lab">Verdict</span> Go after 2 spikes · about 5 sessions · $2 a month to run
        </p>
      </div>
      <figure className="ilx-plate ilx-a__plate">
        <span className="ilx-print">
          <img src={heroPhone} alt="Render: the Proof order list on a phone, on a bakery counter" {...IMG} />
        </span>
        <figcaption>Plate 1. Saturday’s order list on a phone at the bakery counter (3D render).</figcaption>
      </figure>
      <div className="ilx-a__col">
        <section>
          <h2 className="ilx-lab">At a glance</h2>
          <ol className="ilx-a__glance">
            {GLANCE.map((g) => (
              <li key={g.k}>
                <b>{g.k}</b>
                <span>{g.v}</span>
              </li>
            ))}
          </ol>
        </section>
        <section>
          <h2 className="ilx-lab">System</h2>
          <OrdersFig />
          <p className="ilx-figcap">Fig. 1. One night’s orders, from phone to counter.</p>
        </section>
        <section>
          <h2 className="ilx-lab">
            Design options <span>decision 1 of 2: the look</span>
          </h2>
          <div className="ilx-a__opts">
            <figure className="ilx-plate">
              <span className="ilx-print ilx-print--sm">
                <img src={shotList} alt="Option A, the shop list: tomorrow’s loaves as a list" {...IMG} />
              </span>
              <figcaption>
                Plate 2. Option A: the shop list (recommended).
                <span className="ilx-pickrow">
                  <span className="ilx-link">Pick</span>
                </span>
              </figcaption>
            </figure>
            <figure className="ilx-plate">
              <span className="ilx-print ilx-print--sm">
                <img src={shotTray} alt="Option B, tomorrow’s tray: the morning’s bake as a tray" {...IMG} />
              </span>
              <figcaption>
                Plate 3. Option B: tomorrow’s tray.
                <span className="ilx-pickrow">
                  <span className="ilx-link">Pick</span>
                </span>
              </figcaption>
            </figure>
          </div>
          <div className="ilx-note">
            <span className="ilx-lab">Note</span>
            <span>
              <i className="ilx-caret" />
              <span className="ilx-hint">e.g. A’s list, with B’s warmth</span>
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}

/* ═══ B · WIDE MARGIN ══════════════════════════════════════════════════════ */
function TopB({ on, crumb }) {
  return (
    <div className="ilx-b__row ilx-b__top">
      {crumb ? (
        <span className="ilx-top__crumb">
          Ideas Lab / Ideas / <b>Proof</b>
        </span>
      ) : (
        <span className="ilx-top__name">Ideas Lab</span>
      )}
      <nav className="ilx-b__nav">
        {crumb
          ? ['Export PDF', 'Video prompt'].map((t) => (
              <span key={t} className="ilx-link">
                {t}
              </span>
            ))
          : ['New idea', 'Inbox (2)', 'Ideas'].map((t, i) => (
              <span key={t} data-on={i === on || undefined}>
                {t}
              </span>
            ))}
      </nav>
    </div>
  );
}

function HomeB() {
  return (
    <div className="ilx ilx-b ilx-paper">
      <TopB on={0} />
      <div className="ilx-b__row">
        <section className="ilx-b__main">
          <h2 className="ilx-lab">New idea</h2>
          <Field className="ilx-b__field" />
          <Choice k="Kind" mark="1" opts={['personal', 'business', 'unsure']} on="business" />
          <Choice k="Tier" mark="1" opts={TIERS} on="3 quick" />
          <Choice k="For" opts={['its own thing', 'a project']} on="its own thing" />
          <div className="ilx-b__acts">
            <span className="ilx-btn ilx-btn--line">Save to inbox</span>
            <span className="ilx-link">Add photo</span>
          </div>
        </section>
        <aside className="ilx-b__side">
          <p className="ilx-side">
            <sup>1</sup> Kind and tier can stay on unsure; planning asks for them later.
          </p>
          <InboxFig />
          <p className="ilx-side">
            <b>Fig. 1</b> Where a new idea goes.
          </p>
        </aside>
      </div>
      <div className="ilx-b__row">
        <section className="ilx-b__main">
          <h2 className="ilx-lab">
            Inbox <span>2 waiting to be planned</span>
          </h2>
          <ul className="ilx-b__ideas ilx-b__ideas--inbox">
            {WAITING.map((i) => (
              <li key={i.id}>
                <span>{i.text}</span>
                <small>{meta(kt(i.kt), i.at)}</small>
              </li>
            ))}
          </ul>
        </section>
        <aside className="ilx-b__side">
          <p className="ilx-side">
            At a terminal, type <span className="ilx-cmd">plan my new ideas</span>. Ideas are planned one at a time, newest first.
          </p>
        </aside>
      </div>
      <div className="ilx-b__row">
        <section className="ilx-b__main">
          <h2 className="ilx-lab">Ideas</h2>
          <ul className="ilx-b__ideas">
            {C.GALLERY.map((g) => (
              <li key={g.slug}>
                <b>{g.title}</b>
                <span>{g.line}</span>
                <small>{life(g)}</small>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function CaptureB() {
  return (
    <div className="ilx ilx-ph ilx-ph--b">
      <header className="ilx-ph__top">
        <b>Ideas Lab</b>
        <span>Inbox (2)</span>
      </header>
      <div className="ilx-ph__body">
        <h4 className="ilx-lab">New idea</h4>
        <Field className="ilx-ph__field" />
        <Choice k="Kind" mark="1" opts={['personal', 'business', 'unsure']} on="business" />
        <Choice k="Tier" mark="1" opts={TIERS} on="3 quick" />
        <Choice k="For" opts={['its own thing', 'a project']} on="its own thing" />
        <span className="ilx-link">Add photo</span>
        <span className="ilx-btn ilx-btn--line ilx-btn--ph-in">Save to inbox</span>
      </div>
      <p className="ilx-ph__notes">
        <sup>1</sup> Can stay on unsure.
      </p>
    </div>
  );
}

function InboxB() {
  return (
    <div className="ilx ilx-ph ilx-ph--b">
      <header className="ilx-ph__top">
        <b>Ideas Lab</b>
        <span>New idea</span>
      </header>
      <div className="ilx-ph__body">
        <h4 className="ilx-ph__title">Inbox</h4>
        <ul className="ilx-b__inbox">
          {C.INBOX.map((i) => (
            <li key={i.id}>
              {i.text}
              <small>{meta(kt(i.kt), i.at, i.state)}</small>
            </li>
          ))}
        </ul>
      </div>
      <p className="ilx-ph__notes">
        At a terminal, type <span className="ilx-cmd">plan my new ideas</span>. Ideas are planned one at a time, newest first.
      </p>
    </div>
  );
}

function PlanB() {
  return (
    <div className="ilx ilx-b ilx-b--plan ilx-paper">
      <TopB crumb />
      <div className="ilx-b__row ilx-b__head">
        <div className="ilx-b__main">
          <h1 className="ilx-title">Proof</h1>
          <p className="ilx-lead">{LINE}</p>
        </div>
        <dl className="ilx-b__side ilx-b__facts">
          <div>
            <dt>Kind</dt>
            <dd>Business · tier 2</dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>Rev A, draft · 1 Dec 2026</dd>
          </div>
          <div>
            <dt>To decide</dt>
            <dd className="ilx-open">2 decisions</dd>
          </div>
        </dl>
      </div>
      <figure className="ilx-bleed ilx-bleed--tall">
        {HERO_IMG ? <img src={HERO_IMG} alt="Render: the Proof order list on a phone, on a bakery counter" {...IMG} /> : null}
        <figcaption className="ilx-b__row">
          <span className="ilx-b__main">
            <b>Fig. 1</b> Saturday’s order list on a phone at the bakery counter (3D render).
          </span>
        </figcaption>
      </figure>
      <div className="ilx-b__row">
        <section className="ilx-b__main">
          <h2 className="ilx-lab">At a glance</h2>
          <dl className="ilx-b__glance">
            {GL.slice(0, 6).map((g) => (
              <div key={g.k}>
                <dt>{g.k}</dt>
                <dd>{g.v}</dd>
              </div>
            ))}
          </dl>
        </section>
        <aside className="ilx-b__side ilx-b__side--fig">
          <StagesFig />
          <p className="ilx-side">
            <b>Fig. 2</b> Spikes first, then the build stages, one prompt each. Box height shows sessions.
          </p>
        </aside>
      </div>
      <div className="ilx-b__row">
        <section className="ilx-b__main">
          <h2 className="ilx-lab">
            Design options <span>decision 1 of 2: the look</span>
          </h2>
          <div className="ilx-b__figs">
            <figure>
              <div className="ilx-frame">
                <img src={shotList} alt="Option A, the shop list: tomorrow’s loaves as a list" {...IMG} />
              </div>
              <figcaption>
                <b>Fig. 3a</b> Option A: the shop list (recommended). One row per loaf, with a count.
                <span className="ilx-pickrow">
                  <span className="ilx-link">Pick</span>
                </span>
              </figcaption>
            </figure>
            <figure>
              <div className="ilx-frame">
                <img src={shotTray} alt="Option B, tomorrow’s tray: the morning’s bake as a tray" {...IMG} />
              </div>
              <figcaption>
                <b>Fig. 3b</b> Option B: tomorrow’s tray. Tap a loaf to hold it.
                <span className="ilx-pickrow">
                  <span className="ilx-link">Pick</span>
                </span>
              </figcaption>
            </figure>
          </div>
          <div className="ilx-note">
            <span className="ilx-lab">Note</span>
            <span>
              <i className="ilx-caret" />
              <span className="ilx-hint">e.g. A’s list, with B’s warmth</span>
            </span>
          </div>
        </section>
        <aside className="ilx-b__side ilx-b__side--opts">
          <p className="ilx-side">Your pick and note go to the next revision of this plan.</p>
        </aside>
      </div>
    </div>
  );
}

/* ═══ C · INSTRUMENT ═══════════════════════════════════════════════════════ */
/** A phone-sized selector: a small dial, the positions typed beside it. */
function DialRow({ k, opts, on, seed = 1 }) {
  const i = Math.max(0, opts.indexOf(on));
  const a = (n) => ((-150 + (120 * n) / Math.max(1, opts.length - 1)) * Math.PI) / 180;
  return (
    <div className="ilx-dial">
      <Sk w={44} h={44} label={`${k}: ${on}`}>
        <path d={ellipse(22, 24, 15, 15, seed)} className="ilx-dw-ink" />
        {opts.map((o, n) => (
          <path key={o} d={line(22 + Math.cos(a(n)) * 17, 24 + Math.sin(a(n)) * 17, 22 + Math.cos(a(n)) * 21, 24 + Math.sin(a(n)) * 21, seed + n, 0.1)} className="ilx-dw-ink ilx-dw-ink--thin" />
        ))}
        <path d={line(22, 24, 22 + Math.cos(a(i)) * 11, 24 + Math.sin(a(i)) * 11, seed + 7, 0.1)} className="ilx-dw-ink ilx-dw-ink--bold" />
        <circle cx={22 + Math.cos(a(i)) * 11} cy={24 + Math.sin(a(i)) * 11} r="2.2" className="ilx-dw-reddot" />
      </Sk>
      <Choice k={k} opts={opts} on={on} />
    </div>
  );
}

function HomeC() {
  return (
    <div className="ilx ilx-c ilx-paper">
      <TopA on={0} />
      <div className="ilx-c__home">
        <section className="ilx-c__new">
          <h2 className="ilx-lab">New idea</h2>
          <Field className="ilx-c__field" />
          <div className="ilx-c__knobs">
            <Knob label="Kind" opts={['personal', 'business', 'unsure']} on="business" seed={3} />
            <Knob label="Tier" opts={TIERS} on="3 quick" seed={8} />
          </div>
          <Choice k="For" opts={['its own thing', 'a project']} on="its own thing" />
          <div className="ilx-c__acts">
            <span className="ilx-btn ilx-key">Save to inbox</span>
            <span className="ilx-link">Add photo</span>
          </div>
        </section>
        <section className="ilx-c__bank">
          <h2 className="ilx-lab">Ideas</h2>
          <Faders />
        </section>
      </div>
    </div>
  );
}

function CaptureC() {
  return (
    <div className="ilx ilx-ph ilx-ph--c">
      <header className="ilx-ph__top">
        <b>Ideas Lab</b>
        <span>Inbox (2)</span>
      </header>
      <div className="ilx-ph__body">
        <h4 className="ilx-lab">New idea</h4>
        <Field className="ilx-ph__field" />
        <DialRow k="Kind" opts={['personal', 'business', 'unsure']} on="business" seed={4} />
        <DialRow k="Tier" opts={TIERS} on="3 quick" seed={9} />
        <Choice k="For" opts={['its own thing', 'a project']} on="its own thing" />
        <span className="ilx-link">Add photo</span>
      </div>
      <span className="ilx-btn ilx-key ilx-btn--ph">Save to inbox</span>
    </div>
  );
}

const STEPS = { waiting: 1, pulled: 1, planned: 2 };
function InboxC() {
  return (
    <div className="ilx ilx-ph ilx-ph--c">
      <header className="ilx-ph__top">
        <b>Ideas Lab</b>
        <span>New idea</span>
      </header>
      <div className="ilx-ph__body">
        <h4 className="ilx-ph__title">Inbox</h4>
        <ul className="ilx-c__rows">
          {C.INBOX.map((i, n) => (
            <li key={i.id}>
              <span>{i.text}</span>
              <span className="ilx-c__step">
                <Sk w={72} h={12} label={`${STEPS[i.state]} of 4: ${i.state}`}>
                  {[0, 1, 2, 3].map((k) => (
                    <g key={k}>
                      {k < STEPS[i.state] && <path d={hachure(1 + k * 18, 1, 15, 9, 2.4, n * 5 + k)} className="ilx-dw-hatch ilx-dw-hatch--dark" />}
                      <path d={rect(1 + k * 18, 1, 15, 9, n * 3 + k + 1, 0.3)} className="ilx-dw-ink ilx-dw-ink--thin" />
                    </g>
                  ))}
                </Sk>
                {meta(i.state, i.at)}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <p className="ilx-ph__foot">
        <span className="ilx-lab">At a terminal, type</span>
        <b>plan my new ideas</b>
      </p>
    </div>
  );
}

function PlanC() {
  return (
    <div className="ilx ilx-c ilx-c--plan ilx-paper">
      <PlanTop />
      <div className="ilx-c__head">
        <div>
          <p className="ilx-lab">
            Business · tier 2 · rev A, draft <span className="ilx-open">2 decisions open</span>
          </p>
          <h1 className="ilx-title">Proof</h1>
          <p className="ilx-lead">{LINE}</p>
        </div>
        <figure className="ilx-c__meter">
          <Meter />
          <figcaption>
            <span className="ilx-lab">Verdict</span>
            <b>Go after 2 spikes</b>
            <small>About 5 sessions · $2 a month to run</small>
          </figcaption>
        </figure>
      </div>
      <figure className="ilx-plate ilx-c__hero">
        <span className="ilx-print">{HERO_IMG ? <img src={HERO_IMG} alt="Render: the Proof order list on a phone, on a bakery counter" {...IMG} /> : null}</span>
        <figcaption>Saturday’s order list on a phone at the bakery counter (3D render).</figcaption>
      </figure>
      <section className="ilx-c__stages">
        <h2 className="ilx-lab">Stages</h2>
        <Wave />
      </section>
      <section className="ilx-c__glancewrap">
        <h2 className="ilx-lab">At a glance</h2>
        <dl className="ilx-c__glance">
          {GL.filter((g) => ['What', 'System', 'Potential', 'To decide'].includes(g.k)).map((g) => (
            <div key={g.k}>
              <dt>{g.k}</dt>
              <dd>{g.v}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="ilx-c__opts">
        <h2 className="ilx-lab">
          Design options <span>decision 1 of 2: the look</span>
        </h2>
        <div className="ilx-c__devices">
          <figure>
            <img src={deviceList} alt="Option A, the shop list, on a phone lying on the page" {...IMG} />
            <figcaption>
              <b>A</b> The shop list (recommended)
              <span className="ilx-pickrow">
                <span className="ilx-link">Pick</span>
              </span>
            </figcaption>
          </figure>
          <figure>
            <img src={deviceTray} alt="Option B, tomorrow’s tray, on a phone lying on the page" {...IMG} />
            <figcaption>
              <b>B</b> Tomorrow’s tray
              <span className="ilx-pickrow">
                <span className="ilx-link">Pick</span>
              </span>
            </figcaption>
          </figure>
        </div>
        <div className="ilx-note ilx-c__note">
          <span className="ilx-lab">Note</span>
          <span>
            <i className="ilx-caret" />
            <span className="ilx-hint">e.g. A’s list, with B’s warmth</span>
          </span>
        </div>
      </section>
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
        <Browser url={C.SITE_URL} label={`${cur.toUpperCase()} · home (desktop): new idea, the inbox and your ideas`}>
          <Scaled>
            <S.Home />
          </Scaled>
        </Browser>
      </div>
      <div className="ilx-mocks__row ilx-mocks__row--phones">
        <Phone width={272} label="New idea (phone)" className={`ilx-phone ilx-phone--${cur}`}>
          <S.Capture />
        </Phone>
        <Phone width={272} label="Inbox (phone)" className={`ilx-phone ilx-phone--${cur}`}>
          <S.Inbox />
        </Phone>
        <ol className="ilx-mocks__notes">
          {C.SITE_NOTES.map((n) => (
            <li key={n.k}>
              <Micro>{n.k}</Micro>
              <span>{n.v}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="ilx-mocks__row">
        <Browser url={`${C.SITE_URL}/ideas/proof`} label="An idea’s plan page (desktop): what you read every time an idea is planned">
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

/* ── figure 2.2: three layouts, as drafting wireframes ───────────────────── */
const T = (x, y, t, k, a = 'start', cls = '') => (
  <text key={k} x={x} y={y} textAnchor={a} className={`ilx-dw-t ${cls}`}>
    {t}
  </text>
);
const Ln = (x1, y1, x2, y2, s, k, cls = 'ilx-dw-ink ilx-dw-ink--thin') => <path key={k} d={line(x1, y1, x2, y2, s, 0.3)} className={cls} />;
const Bx = (x, y, w, h, s, k, hatch) => <DBox key={k} x={x} y={y} w={w} h={h} seed={s} hatch={hatch} over={6} />;
const Bl = (x, y, n, tx, ty, k) => (
  <g key={k}>
    <Leader x1={x} y1={y} x2={tx} y2={ty} seed={n + 60} />
    <Balloon x={x} y={y} n={n} seed={n + 20} />
  </g>
);

function wireTop(w, s = 1) {
  return [Bx(10, 10, w - 20, 380, s, 'frame'), Ln(10, 44, w - 10, 44, s + 2, 'bar'), T(26, 32, 'Ideas Lab', 'logo', 'start', 'ilx-dw-t--b')];
}

function wireDesk(kind) {
  const out = [...wireTop(640), T(614, 32, 'New idea   Inbox   Ideas', 'nav', 'end', 'ilx-dw-t--grey')];
  if (kind === 'a') {
    out.push(<Dim key="dim" x1={170} x2={470} y={66} label="600 px" seed={3} />);
    out.push(Bx(170, 80, 300, 66, 4, 'field'), T(180, 99, 'New idea', 'ft', 'start', 'ilx-dw-t--grey'));
    [166, 182, 198].forEach((y, i) => out.push(Ln(170, y, 300 - i * 30, y, 10 + i, `o${i}`)));
    out.push(Bx(170, 212, 96, 24, 7, 'save', true), T(218, 228, 'Save', 'st', 'middle'));
    out.push(T(170, 266, 'Inbox', 'it', 'start', 'ilx-dw-t--grey'), Ln(170, 280, 440, 280, 21, 'i1'), Ln(170, 296, 400, 296, 22, 'i2'));
    out.push(T(170, 326, 'Ideas', 'pt', 'start', 'ilx-dw-t--grey'));
    [340, 356, 372].forEach((y, i) => out.push(Ln(170, y, 470, y, 30 + i, `p${i}`, 'ilx-dw-ink ilx-dw-ink--hair')));
    out.push(Bl(130, 112, 1, 168, 112, 'b1'), Bl(130, 286, 2, 168, 286, 'b2'), Bl(130, 352, 3, 168, 352, 'b3'));
  } else if (kind === 'b') {
    out.push(Bx(40, 62, 560, 34, 4, 'new'), T(52, 84, 'New idea …', 'nt', 'start', 'ilx-dw-t--grey'), Bx(526, 68, 64, 22, 6, 'save', true), T(558, 83, 'Save', 'st', 'middle'));
    out.push(T(40, 124, 'Idea', 'h1', 'start', 'ilx-dw-t--grey'), T(400, 124, 'Status', 'h2', 'start', 'ilx-dw-t--grey'), T(520, 124, 'When', 'h3', 'start', 'ilx-dw-t--grey'), Ln(40, 132, 600, 132, 8, 'hr'));
    const rows = ['waiting', 'waiting', 'planned', 'approved', 'building', 'shelved', 'planned'];
    rows.forEach((st, i) => {
      const y = 152 + i * 30;
      out.push(Ln(40, y, 200 + ((i * 47) % 130), y, 40 + i, `t${i}`), T(400, y + 4, st, `s${i}`, 'start', 'ilx-dw-t--sm'), T(520, y + 4, ['9:42 pm', 'yesterday', 'Mon', '28 Nov', '20 Nov', '12 Nov', '2 Nov'][i], `d${i}`, 'start', 'ilx-dw-t--sm ilx-dw-t--grey'));
    });
    out.push(Bl(22, 79, 1, 38, 79, 'b1'), Bl(22, 200, 2, 38, 200, 'b2'), Bl(474, 106, 3, 446, 112, 'b3'));
  } else {
    out.push(Bx(40, 66, 230, 304, 4, 'cap'), T(54, 88, 'New idea', 'ct', 'start', 'ilx-dw-t--grey'), Bx(54, 98, 202, 66, 5, 'field'));
    [0, 1].forEach((i) => {
      const cx = 104 + i * 102;
      out.push(<path key={`k${i}`} d={ellipse(cx, 222, 26, 26, 9 + i)} className="ilx-dw-ink ilx-dw-ink--thin" />, Ln(cx, 222, cx + 14, 202, 14 + i, `kp${i}`), T(cx, 268, i ? 'Tier' : 'Kind', `kt${i}`, 'middle', 'ilx-dw-t--sm'));
    });
    out.push(Bx(54, 312, 202, 36, 17, 'key', true), T(155, 335, 'Save', 'kt', 'middle'));
    out.push(Bx(300, 66, 300, 304, 21, 'bank'), T(314, 88, 'Ideas', 'bt', 'start', 'ilx-dw-t--grey'));
    [0, 1, 2, 3, 4].forEach((i) => {
      const x = 350 + i * 52;
      const cy = [300, 300, 236, 190, 140][i];
      out.push(<path key={`f${i}`} d={rect(x - 2, 110, 4, 214, 30 + i, 0.2)} className="ilx-dw-ink ilx-dw-ink--hair" />, Bx(x - 13, cy - 7, 26, 14, 40 + i, `c${i}`, true), T(x, 346, `idea ${i + 1}`, `ft${i}`, 'middle', 'ilx-dw-t--sm ilx-dw-t--grey'));
    });
    out.push(Bl(24, 130, 1, 52, 130, 'b1'), Bl(155, 186, 2, 128, 212, 'b2'), Bl(620, 236, 3, 604, 236, 'b3'));
  }
  return out;
}

function wirePhone(kind) {
  const out = [Bx(10, 10, 180, 380, 2, 'frame'), Ln(10, 44, 190, 44, 4, 'bar'), T(22, 32, 'Ideas Lab', 'logo', 'start', 'ilx-dw-t--b ilx-dw-t--sm')];
  if (kind === 'a') {
    out.push(T(22, 70, 'New idea', 't', 'start', 'ilx-dw-t--grey ilx-dw-t--sm'), Bx(22, 80, 156, 96, 4, 'f'));
    [196, 214, 232].forEach((y, i) => out.push(Ln(22, y, 140 - i * 20, y, 10 + i, `o${i}`)));
    out.push(T(22, 268, 'Add photo', 'ph', 'start', 'ilx-dw-t--sm ilx-dw-t--grey'), Bx(22, 334, 156, 36, 8, 's', true), T(100, 357, 'Save', 'st', 'middle'));
  } else if (kind === 'b') {
    out.push(Bx(22, 58, 156, 28, 4, 'new'), T(30, 77, 'New idea …', 'nt', 'start', 'ilx-dw-t--sm ilx-dw-t--grey'));
    ['waiting', 'waiting', 'planned', 'approved', 'building', 'shelved'].forEach((st, i) => {
      const y = 112 + i * 42;
      out.push(Ln(22, y, 120 + ((i * 37) % 50), y, 20 + i, `t${i}`), T(22, y + 19, st, `s${i}`, 'start', 'ilx-dw-t--sm ilx-dw-t--grey'));
    });
  } else {
    out.push(T(22, 70, 'New idea', 't', 'start', 'ilx-dw-t--grey ilx-dw-t--sm'), Bx(22, 80, 156, 70, 4, 'scr'));
    [0, 1].forEach((i) => {
      const cx = 62 + i * 76;
      out.push(<path key={`k${i}`} d={ellipse(cx, 204, 24, 24, 9 + i)} className="ilx-dw-ink ilx-dw-ink--thin" />, Ln(cx, 204, cx + 12, 186, 12 + i, `kp${i}`), T(cx, 248, i ? 'Tier' : 'Kind', `knt${i}`, 'middle', 'ilx-dw-t--sm'));
    });
    out.push(Bx(22, 330, 156, 40, 18, 'go', true), T(100, 355, 'Save', 'got', 'middle'));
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
          <div className="ilx-wires__pair ilx-paper">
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
