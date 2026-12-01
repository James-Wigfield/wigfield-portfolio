import { Chapter, Fig, Text, Micro, Dot, Ruled, AgentMark, Glyph } from './kit/Base';
import Flow from './kit/Flow';
import Arch from './kit/Arch';
import Tree from './kit/Tree';
import Schema from './kit/Schema';
import Bars from './kit/Bars';
import Timeline from './kit/Timeline';
import Matrix from './kit/Matrix';
import Roster from './kit/Roster';
import Cycle from './kit/Cycle';
import Feasibility from './kit/Gauge';
import Decision, { DecisionLedger } from './kit/Decision';
import { Fragment } from 'react';
import PlanRenderer from './kit/PlanRenderer';
import Glance from './kit/Glance';
import ExportBar from './kit/ExportBar';
import Stages from './kit/Stages';
import { Stamp, StatusTrack, Revisions } from './kit/Status';
import { Phone, Browser } from './kit/Device';
import { usePicks, choiceOf, picksMarkdown } from './kit/picks';
import { agentOf } from './kit/agents';
import { HeroArt, OptionArt, SpecimenArt } from './art';
import { HERO_IMG } from './heroImg';
import KitSheet from './kitSamples';
import { ProofList } from './specimen/ProofScreens';
import { PROOF } from './specimen/proof';
import * as C from './content';

/* ============================================================================
   IDEA LAB · PLAN — the chapters. Each opens with a picture; text only
   supports it. Built from the kit so the page is the first specimen of the
   format it proposes.
   ========================================================================== */

const OF = String(C.CHAPTERS.length - 1).padStart(2, '0');
const optionArt = (id) => <OptionArt id={id} />;
const specimenArt = (id) => <SpecimenArt id={id} />;
const dec = (id) => C.DECISIONS.find((d) => d.id === id);
const decN = (id) => C.DECISIONS.findIndex((d) => d.id === id) + 1;

function D({ id }) {
  return <Decision planId={C.PLAN_ID} d={dec(id)} n={String(decN(id)).padStart(2, '0')} art={optionArt} />;
}

/* ── 00 · hero ───────────────────────────────────────────────────────────── */
export function Hero() {
  return (
    <section className="ilp-hero" id="ch-idea" data-ch="idea" aria-labelledby="ilp-title">
      <div className="ilp-hero__top">
        <div className="ilp-hero__titles">
          <Micro>{C.META.kicker}</Micro>
          <h1 className="ilp-hero__title" id="ilp-title">
            {C.META.title}
            <span className="ilp-hero__alt">working name · see sheet 08</span>
          </h1>
          <p className="ilp-hero__stand">{C.META.standfirst}</p>
        </div>
        <div className="ilp-hero__marks">
          <Stamp status={C.META.status} rev={C.META.rev} note={C.META.date} />
          <span className="ilp-hero__signed">
            <AgentMark id="editor" label="Drawn by the editor" quiet />
            <AgentMark id="sceptic" label="Checked by a fresh-context design review" quiet />
          </span>
        </div>
      </div>
      <Glance items={C.GLANCE} chapters={C.CHAPTERS} note="the one screen every plan opens with" />
      <Fig n="0.1" caption="The idea in one picture: you talk, a team draws, you pick, it goes round, an approved plan becomes stage prompts." by="editor">
        <HeroArt />
      </Fig>
      <Fig n="0.2" caption="Feasibility of building Idea Lab itself, in the format every plan will use." by="architect">
        <Feasibility verdict={C.HERO_VERDICT} />
      </Fig>
      <Text>{C.HERO_TEXT}</Text>
    </section>
  );
}

/* ── 01 · workflow ───────────────────────────────────────────────────────── */
export function Workflow() {
  return (
    <Chapter id="workflow" n="01" of={OF} rev={C.META.rev} status={C.META.status} kicker="Before and after" title="The workflow" by="editor">
      <div className="ilp-split ilp-split--before">
        <Fig n="1.1" caption="Before: one session, one pass, final on arrival." by="editor">
          <Flow {...C.BEFORE} narrowAt={520} title="The workflow today" />
        </Fig>
        <ol className="ilp-moves" aria-label="Your five moves after">
          {C.YOU_DO.map((m, i) => (
            <li key={m.t} data-b="fade">
              <span className="ilp-moves__n ilp-hand">{i + 1}</span>
              <strong>{m.t}</strong>
              <span>{m.d}</span>
            </li>
          ))}
        </ol>
      </div>
      <Fig n="1.2" caption="After: the pick → revise loop is a loop. A plan goes round it as often as you want before you approve it." by="editor" className="ilp-fig--wide">
        <Flow {...C.AFTER} title="The workflow with Idea Lab" />
      </Fig>
      <Text>{C.WORKFLOW_TEXT}</Text>
    </Chapter>
  );
}

/* ── 02 · plan format ────────────────────────────────────────────────────── */
const ADAPT_ART = {
  app: (
    <g>
      <rect x="40" y="6" width="30" height="54" rx="6" className="ilp-a-dev" />
      <path d="M46 20h18M46 27h14M46 34h18M46 41h10" className="ilp-a-hair" />
    </g>
  ),
  game: (
    <g>
      {[[3, 1], [4, 1], [2, 2], [3, 2], [4, 2], [5, 2], [3, 3], [4, 3], [2, 4], [5, 4]].map(([x, y]) => (
        <rect key={`${x}${y}`} x={28 + x * 8} y={6 + y * 9} width="8" height="9" className="ilp-a-px" />
      ))}
    </g>
  ),
  biz: (
    <g>
      <rect x="28" y="6" width="54" height="54" className="ilp-a-sheet" />
      <path d="M55 6v54M28 33h54" className="ilp-a-hair" />
      <circle cx="68" cy="18" r="4" className="ilp-a-solid" data-tone="pencil" />
      <circle cx="38" cy="48" r="3" className="ilp-a-dotfill" />
    </g>
  ),
  phys: (
    <g>
      <path d="M55 8 L80 20 L80 46 L55 58 L30 46 L30 20 Z" className="ilp-a-solid" data-tone="amber" />
      <path d="M55 8 V34 M30 20 L55 34 L80 20" className="ilp-a-line" />
      <path d="M24 22 V46 M21 22h6M21 46h6" className="ilp-a-line" data-tone="blue" />
    </g>
  ),
  res: (
    <g>
      <path d="M26 58 H86 M26 58 V6" className="ilp-a-line" />
      <path d="M28 52 C40 50, 48 30, 58 22 S78 12, 84 11" className="ilp-a-line" data-tone="blue" />
      <path d="M28 54 C44 52, 56 44, 84 38" className="ilp-a-line" data-tone="later" data-dash="" />
    </g>
  ),
};

function KindTier() {
  const max = Math.max(...C.COMBOS.map((c) => c.tok));
  return (
    <div className="ilp-kt" role="table" aria-label="Plans by kind and tier">
      <div className="ilp-kt__corner" role="presentation">
        <span className="ilp-hand">you say both</span>
      </div>
      {C.TIERS.map((t) => (
        <div className="ilp-kt__tier" key={t.k} role="columnheader">
          <span className="ilp-kt__tn">{t.k}</span>
          <strong>{t.name}</strong>
          <span>{t.line}</span>
        </div>
      ))}
      {C.KINDS.map((kd) => (
        <Fragment key={kd.k}>
          <div className="ilp-kt__kind" role="rowheader">
            <strong>{kd.label}</strong>
            <span>{kd.line}</span>
          </div>
          {C.TIERS.map((t) => {
            const c = C.COMBOS.find((x) => x.kind === kd.k && x.tier === t.k);
            return (
              <div className="ilp-kt__cell" key={c.k} data-def={c.def || undefined} data-kind={kd.k} role="cell" data-b="fade">
                <span className="ilp-kt__ct">
                  {kd.label} · tier {t.k} · {t.name}
                </span>
                {c.def && <span className="ilp-kt__def ilp-hand">the default</span>}
                <span className="ilp-kt__gets">{c.gets}</span>
                <span className="ilp-kt__team" aria-label={`Team: ${c.team.map((id) => agentOf(id).label).join(', ')}`}>
                  {c.team.map((id) => (
                    <span key={id} data-tone={agentOf(id).tone} title={agentOf(id).label}>
                      <Glyph name={agentOf(id).glyph} size={15} />
                    </span>
                  ))}
                </span>
                <span className="ilp-kt__tok">
                  <span className="ilp-kt__bar" aria-hidden="true">
                    <i style={{ width: `${(c.tok / max) * 100}%` }} />
                  </span>
                  ≈ {c.tok}k tokens
                </span>
              </div>
            );
          })}
        </Fragment>
      ))}
    </div>
  );
}

export function Format() {
  return (
    <Chapter id="format" n="02" of={OF} rev={C.META.rev} status={C.META.status} kicker="Two settings, said out loud" title="Kind and depth" by="editor">
      <Fig n="2.1" caption="Six kinds of plan: personal or business, by tier 3 (quick) to tier 1 (deep). The glyphs are the sub-agents that run; the bar is the rough token cost." by="editor" className="ilp-fig--wide">
        <KindTier />
      </Fig>
      <Text>{C.FORMAT_TEXT}</Text>
      <Fig n="2.2" caption="The spine: fourteen chapters, always in this order, and which ones each kind of plan gets. A half dot means a light version." by="editor" className="ilp-fig--wide">
        <Matrix
          rows={C.SPINE.map((s, i) => ({ k: s.k, label: `${String(i + 1).padStart(2, '0')}  ${s.label}`, sub: s.pic }))}
          cols={C.COMBOS.map((c) => ({ k: c.k, label: c.short }))}
          cells={C.SPINE_CELLS}
          marks={{ all: 'full', some: 'light', no: 'skipped' }}
          caption="Plan spine by kind and tier"
          className="ilp-matrix--spine"
        />
      </Fig>
      <D id="defaults" />
      <Fig n="2.3" caption="The type of thing still picks the pictures: what opens “what it looks like” and “how it works” for each." by="designer">
        <ol className="ilp-adapt">
          {C.ADAPT.map((a) => (
            <li key={a.k} data-b="fade">
              <svg viewBox="0 0 110 66" className="ilp-adapt__art" aria-hidden="true">
                {ADAPT_ART[a.k]}
              </svg>
              <strong>{a.label}</strong>
              <span>
                <em>looks</em> {a.looks}
              </span>
              <span>
                <em>works</em> {a.works}
              </span>
            </li>
          ))}
        </ol>
      </Fig>
      <Ruled className="ilp-rules" items={C.RULES} />
    </Chapter>
  );
}

/* ── 03 · reading a plan ─────────────────────────────────────────────────── */
const SPEC_CHAPTERS = PROOF.chapters.map((c, i) => ({ id: c.id, n: String(i + 1).padStart(2, '0'), short: c.title }));
const DEMO_STAGES = PROOF.stages.map((s, i) => ({
  ...s,
  status: ['done', 'building', 'todo'][i] || 'todo',
  handover: i === 0 ? 'Checkout runs in test mode; live keys wait for Mel’s bank.' : undefined,
}));
const demoPrompt = (s) =>
  `# Proof · stage ${s.n} of ${PROOF.stages.length}: ${s.title}\n\n(Made-up example of a stage prompt.)\n\n## Build\n${s.builds.map((b) => `- ${b}`).join('\n')}\n\n## Done when\n- ${s.done}\n\n## Then\n- Run the checks, write \`handover-proof-stage-${s.n}.md\`, mark stage ${s.n} done, stop.\n`;

function PlanTop() {
  return (
    <Browser url="jameswigfield.com/portal/ideas/proof" label="The top of every plan, shown on the made-up specimen (sheet 10). The dropdown and the links work.">
      <div className="ilp-top">
        <div className="ilp-top__head">
          <div className="ilp-top__titles">
            <Micro>
              {PROOF.kind} · tier {PROOF.tier} · {PROOF.type} idea
            </Micro>
            <strong className="ilp-top__title">{PROOF.title}</strong>
            <span className="ilp-top__line">{PROOF.line}</span>
          </div>
          <ExportBar plan={PROOF} />
        </div>
        <Glance items={PROOF.glance} chapters={SPEC_CHAPTERS} idFor={(to) => `${PROOF.slug}-${to}`} note="a minute to read" />
      </div>
    </Browser>
  );
}

export function Reading() {
  return (
    <Chapter id="reading" n="03" of={OF} rev={C.META.rev} status={C.META.status} kicker="Skim first, dig second" title="Reading a plan" by="designer">
      <Fig n="3.1" caption="The top of every plan: kind · tier, Export PDF with the video-overview prompt under it, then the glance. Each glance line jumps to its chapter." by="designer" className="ilp-fig--wide">
        <PlanTop />
      </Fig>
      <Text>{C.READING_TEXT}</Text>
      <Fig n="3.2" caption="Build stages on an approved plan, mid-build: one done with its handover, one building, one to do. Each card copies its own prompt." by="architect" className="ilp-fig--wide">
        <Stages stages={DEMO_STAGES} promptFor={demoPrompt} slug="proof" showEditor={false} />
      </Fig>
      <Text>{C.STAGES_TEXT}</Text>
      <D id="stageSize" />
      <Fig n="3.3" caption="From plan to video: export, one source, paste the plan’s own prompt." by="editor" className="ilp-fig--wide">
        <Flow {...C.EXPORT_FLOW} title="Export PDF to a NotebookLM video overview" />
      </Fig>
      <Text>{C.EXPORT_TEXT}</Text>
      <D id="pdf" />
    </Chapter>
  );
}

/* ── 03 · the render tools, one column per type of idea ─────────────────── */
const TOOL_ICON = {
  svg: <path d="M3 18l5-8 4 5 3-4 6 7M3 18h18" />,
  html: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14" />,
  edge: <path d="M4 8h3l2-3h6l2 3h3v11H4zM12 11a3 3 0 110 6 3 3 0 010-6z" />,
  blender: <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zM12 3v18M4 7.5l8 4.5 8-4.5" />,
  pixellab: <path d="M5 5h4v4H5zM10 5h4v4h-4zM15 10h4v4h-4zM5 10h4v4H5zM10 15h4v4h-4z" />,
};

function ToolIcon({ k, size = 22 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className="ilp-toolicon" aria-hidden="true">
      {TOOL_ICON[k]}
    </svg>
  );
}

function RenderPicks() {
  return (
    <ol className="ilp-rpicks">
      {C.RENDER_TYPES.map((t) => {
        const def = C.RENDER_TOOLS.find((tool) => C.RENDER_CELLS[tool.k][t.k] === 'default');
        const also = C.RENDER_TOOLS.filter((tool) => tool !== def && ['all', 'some'].includes(C.RENDER_CELLS[tool.k][t.k]));
        return (
          <li key={t.k} data-b="fade">
            <Micro>{t.label}</Micro>
            <span className="ilp-rpicks__def">
              <ToolIcon k={def.k} size={30} />
              <strong>{def.label}</strong>
            </span>
            <Dot tone="go">the default</Dot>
            <span className="ilp-rpicks__sub">{def.sub}</span>
            <span className="ilp-rpicks__also">
              {also.map((a) => (
                <span key={a.k}>
                  <ToolIcon k={a.k} size={15} />
                  {a.label}
                </span>
              ))}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* ── 03 · visual kit ─────────────────────────────────────────────────────── */
export function Kit({ heroImg }) {
  return (
    <Chapter id="kit" n="04" of={OF} rev={C.META.rev} status={C.META.status} kicker="Twenty components" title="The visual kit" by="designer">
      <Fig n="4.1" caption="The kit, every component live at small size. The decision picker works: try it." by="designer" className="ilp-fig--wide">
        <KitSheet />
      </Fig>
      <Text>{C.KIT_TEXT}</Text>
      <Fig n="4.2" caption="How pictures get made, by type of idea: the default tool for each type’s hero, and what else it uses." by="architect">
        <RenderPicks />
      </Fig>
      <Text>{C.RENDER_TEXT}</Text>
      <Fig n="4.3" caption="The specimen’s hero, made the way the kit recommends: a live HTML mock, shot headless, textured onto a phone in Blender." by="designer" className="ilp-fig--wide">
        <ol className="ilp-pipe">
          <li data-b="fade">
            <div className="ilp-pipe__pic ilp-pipe__pic--phone">
              <Phone width={262}>
                <ProofList />
              </Phone>
            </div>
            <span className="ilp-pipe__n">1</span>
            <strong>{C.PIPE[0].t}</strong>
            <span>{C.PIPE[0].d}</span>
          </li>
          <li data-b="fade">
            <div className="ilp-pipe__pic">
              <svg viewBox="0 0 120 150" aria-hidden="true" className="ilp-pipe__svg">
                <rect x="30" y="10" width="60" height="128" rx="2" className="ilp-a-sheet" />
                <path d="M24 10h10M30 4v10M96 10h-10M90 4v10M24 138h10M30 144v-10M96 138h-10M90 144v-10" className="ilp-a-line" data-tone="pencil" />
                <path d="M38 26h40M38 34h30M38 50h44M38 58h36M38 74h44M38 82h28M38 98h44M38 106h32" className="ilp-a-hair" />
                <text x="60" y="128" textAnchor="middle" className="ilp-a-code">3× PNG</text>
              </svg>
            </div>
            <span className="ilp-pipe__n">2</span>
            <strong>{C.PIPE[1].t}</strong>
            <span>{C.PIPE[1].d}</span>
          </li>
          <li data-b="fade">
            <div className="ilp-pipe__pic">
              <svg viewBox="0 0 150 150" aria-hidden="true" className="ilp-pipe__svg">
                <path d="M40 36 L96 22 L118 108 L62 122 Z" className="ilp-a-line" data-tone="blue" />
                <path d="M46 40 L94 28 L112 104 L64 116 Z" className="ilp-a-hair" />
                <path d="M40 36 L46 40 M96 22 L94 28 M118 108 L112 104 M62 122 L64 116" className="ilp-a-line" data-tone="blue" />
                <path d="M20 128 L130 100 M20 140 L134 112" className="ilp-a-hair" />
                <ellipse cx="34" cy="96" rx="14" ry="8" className="ilp-a-line" data-tone="amber" />
                <ellipse cx="124" cy="60" rx="12" ry="7" className="ilp-a-line" data-tone="amber" />
              </svg>
            </div>
            <span className="ilp-pipe__n">3</span>
            <strong>{C.PIPE[2].t}</strong>
            <span>{C.PIPE[2].d}</span>
          </li>
          <li data-b="fade">
            <div className="ilp-pipe__pic ilp-pipe__pic--img">{heroImg ? <img src={heroImg} alt="The finished Cycles still of the specimen's phone on a bakery counter." loading="lazy" /> : null}</div>
            <span className="ilp-pipe__n">4</span>
            <strong>{C.PIPE[3].t}</strong>
            <span>{C.PIPE[3].d}</span>
          </li>
        </ol>
      </Fig>
      <D id="renders" />
    </Chapter>
  );
}

/* ── 04 · data shape ─────────────────────────────────────────────────────── */
export function DataShape() {
  return (
    <Chapter id="data" n="05" of={OF} rev={C.META.rev} status={C.META.status} kicker="Plans are data" title="The data shape" by="architect">
      <Fig n="5.1" caption="The schema. Pencil boxes hold your side of the loop: decisions and the feedback that answers them." by="architect" className="ilp-fig--wide">
        <Schema entities={C.ENTITIES} rels={C.RELS} order={C.SCHEMA_ORDER} />
      </Fig>
      <Text>{C.DATA_TEXT}</Text>
      <Fig n="5.2" caption="Where a pick goes: your browser → the Worker → a row → the next session’s revise pass." by="architect">
        <Arch {...C.PICKS_PATH} narrowAt={600} />
      </Fig>
      <Text>{C.PICKS_TEXT}</Text>
    </Chapter>
  );
}

/* ── 05 · privacy ────────────────────────────────────────────────────────── */
export function Privacy() {
  return (
    <Chapter id="privacy" n="06" of={OF} rev={C.META.rev} status={C.META.status} kicker="Decide this one carefully" title="Privacy and storage" by="architect">
      <Fig n="6.1" caption="One line through the system: what anyone on GitHub can read, and what only the signed-in portal can." by="architect">
        <div className="ilp-wall">
          <div className="ilp-wall__side" data-side="public">
            <span className="ilp-wall__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </span>
            <Micro>Public · GitHub + the site bundle</Micro>
            <ul>
              {C.PUBLIC_SIDE.map((x) => (
                <li key={x} data-b="fade">
                  {x}
                </li>
              ))}
            </ul>
          </div>
          <div className="ilp-wall__line" aria-hidden="true">
            <span>portal password · Worker</span>
          </div>
          <div className="ilp-wall__side" data-side="private">
            <span className="ilp-wall__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <rect x="5" y="11" width="14" height="10" rx="2" />
                <path d="M8 11V8a4 4 0 018 0v3" />
              </svg>
            </span>
            <Micro>Private · Supabase + R2, signed in</Micro>
            <ul>
              {C.PRIVATE_SIDE.map((x) => (
                <li key={x} data-b="fade">
                  {x}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Fig>
      <Text>{C.PRIVACY_TEXT}</Text>
      <D id="storage" />
    </Chapter>
  );
}

/* ── 06 · the skill ──────────────────────────────────────────────────────── */
const VERDICT_KEY = [
  { tone: 'go', t: 'Go', d: 'Every dial green or amber, nothing unknown that blocks the build.' },
  { tone: 'maybe', t: 'Go, after spikes', d: 'Unknowns a one-session experiment can settle. Spikes go first in the build path.' },
  { tone: 'later', t: 'Park', d: 'Doable, but the effort or cost is wrong for now. Shelved with the reason.' },
  { tone: 'no', t: 'No', d: 'Infeasible or a duplicate of something you have. Stops before any drawing.' },
];

export function Skill() {
  return (
    <Chapter id="skill" n="07" of={OF} rev={C.META.rev} status={C.META.status} kicker="How a plan gets written" title="The skill" by="editor">
      <Fig n="7.1" caption="One run of the skill, from your voice note to a published draft." by="editor" className="ilp-fig--wide">
        <Flow {...C.PIPELINE} title="The idea-lab skill, step by step" />
      </Fig>
      <div className="ilp-cmd" data-b="fade">
        <span className="ilp-cmd__name">
          <span className="ilp-cmd__slash">/</span>
          {C.SKILL.name}
        </span>
        <ul className="ilp-cmd__triggers" aria-label="Triggers">
          {C.SKILL.triggers.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>
      <Fig n="7.2" caption="Intake: a messy (made-up) voice note, restated as “what I heard”, with the questions worth asking." by="editor" className="ilp-fig--wide">
        <div className="ilp-heard">
          <div className="ilp-memo">
            <div className="ilp-memo__head">
              <span className="ilp-memo__rec" aria-hidden="true" />
              <Micro>Voice note · 0:48 · transcript</Micro>
            </div>
            <p className="ilp-memo__t">{C.HEARD.transcript}</p>
          </div>
          <svg className="ilp-heard__arrow" viewBox="0 0 40 24" aria-hidden="true">
            <path d="M2 12h32M26 4l8 8-8 8" />
          </svg>
          <div className="ilp-heard__card">
            <Micro>What I heard</Micro>
            <dl>
              {C.HEARD.heard.map((h) => (
                <div key={h.k} data-b="fade">
                  <dt>{h.k}</dt>
                  <dd>{h.v}</dd>
                </div>
              ))}
            </dl>
            <Micro>Questions · at most three</Micro>
            <ol className="ilp-heard__qs">
              {C.HEARD.questions.map((q, i) => (
                <li key={q.q} data-b="fade">
                  <span className="ilp-ruled__n">{String(i + 1).padStart(2, '0')}</span>
                  <span>
                    <strong>{q.q}</strong>
                    <Dot tone={q.why.endsWith('Not asked.') ? 'later' : 'go'}>{q.why}</Dot>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </Fig>
      <Text>{C.HEARD_TEXT}</Text>
      <Fig n="7.3" caption="The full team (tier 1): two waves in parallel, then a fresh-context sceptic. The editor briefs each wave and merges what comes back." by="editor" className="ilp-fig--wide">
        <Roster waves={C.TEAM_WAVES} />
      </Fig>
      <Fig n="7.4" caption="Who runs at each kind · tier. A half dot is a light run: business tier 3 research checks feasibility only, with no prices or competitors." by="editor" className="ilp-fig--wide">
        <Matrix
          rows={C.TEAM_ROWS}
          cols={C.COMBOS.map((c) => ({ k: c.k, label: c.short }))}
          cells={C.TEAM_CELLS}
          marks={{ all: 'runs', some: 'light', no: 'skipped' }}
          caption="Sub-agents by kind and tier"
        />
      </Fig>
      <Fig n="7.5" caption="What each member gives back and why it earns its place. Open one for its brief and when it’s skipped." by="editor" className="ilp-fig--wide">
        <ol className="ilp-team">
          {C.TEAM_SPEC.map((m) => (
            <li key={m.id} data-tone={agentOf(m.id).tone} data-b="fade">
              <span className="ilp-team__who">
                <span className="ilp-team__disc" aria-hidden="true">
                  <Glyph name={agentOf(m.id).glyph} size={18} />
                </span>
                {agentOf(m.id).label}
              </span>
              <Micro>Returns</Micro>
              <strong className="ilp-team__ret">{m.ret}</strong>
              <Micro>Earns its place</Micro>
              <span className="ilp-team__earn">{m.earn}</span>
              <details className="ilp-team__more">
                <summary>Brief · when it’s skipped</summary>
                <p>{m.brief}</p>
                <p>
                  <em>Skipped:</em> {m.skip}
                </p>
              </details>
            </li>
          ))}
        </ol>
      </Fig>
      <div className="ilp-split ilp-split--pair">
        <Fig n="7.6" caption="Cut from the team, and why." by="sceptic">
          <ol className="ilp-cut">
            {C.CUT.map((c) => (
              <li key={c.t} data-b="fade">
                <s>{c.t}</s>
                <span>{c.d}</span>
              </li>
            ))}
          </ol>
        </Fig>
        <Fig n="7.7" caption="Rough cost per plan by kind · tier, in thousands of tokens." by="architect">
          <Bars rows={C.TOKEN_ROWS} unit={(v) => `${v}k`} />
        </Fig>
      </div>
      <Text>{C.TOKEN_TEXT}</Text>
      <div className="ilp-split ilp-split--pair">
        <Fig n="7.8" caption="The feasibility verdict: four calls, judged from the dials (sheet 00 has one in use)." by="architect">
          <ol className="ilp-vkey">
            {VERDICT_KEY.map((v) => (
              <li key={v.t} data-b="fade">
                <span className="ilp-stamp ilp-stamp--sm" data-tone={v.tone}>
                  {v.t}
                </span>
                <span>{v.d}</span>
              </li>
            ))}
          </ol>
        </Fig>
        <Fig n="7.9" caption="The prototype checker, run for real on the specimen in sheet 10. In the skill a failure stops the publish." by="editor">
          <div className="ilp-term" role="img" aria-label="Checker output">
            <div className="ilp-term__bar">
              <i />
              <i />
              <i />
              <span>Terminal · wigfield-portfolio</span>
            </div>
            <pre>
              {C.CHECK_LINES.map(([k, t], i) => (
                <span key={i} className="ilp-term__line" data-k={k || undefined} data-b="fade">
                  <b>{k === 'ok' ? '✓' : k === '!!' ? '!' : k}</b> {t}
                  {'\n'}
                </span>
              ))}
            </pre>
          </div>
        </Fig>
      </div>
      <Fig n="7.10" caption="The revise pass is a loop: only the agents whose chapters got notes run again. Approving is the only way out." by="editor" className="ilp-fig--wide">
        <Cycle {...C.LOOP} title="Revise and approve" />
      </Fig>
      <Text>{C.LOOP_TEXT}</Text>
      <D id="capture" />
      <D id="skillHome" />
    </Chapter>
  );
}

/* ── 07 · the section ────────────────────────────────────────────────────── */
const THUMB = {
  proof: (
    <g>
      <rect width="160" height="96" className="ilp-th" data-tone="amber" />
      <ellipse cx="62" cy="62" rx="34" ry="16" className="ilp-th__loaf" />
      <path d="M44 58 C56 50, 72 50, 82 58" className="ilp-th__score" />
      <rect x="104" y="22" width="30" height="56" rx="5" className="ilp-th__dev" />
    </g>
  ),
  tide: (
    <g>
      <rect width="160" height="96" className="ilp-th" data-tone="blue" />
      <path d="M0 60 C30 40, 50 40, 80 58 S130 76, 160 50 V96 H0 Z" className="ilp-th__sea" />
      <path d="M118 16 V44 M118 16 L138 24 L118 32" className="ilp-th__flag" />
    </g>
  ),
  kiln: (
    <g>
      <rect width="160" height="96" className="ilp-th" data-tone="magenta" />
      <path d="M50 86 V48 A30 30 0 0 1 110 48 V86 Z" className="ilp-th__kiln" />
      <path d="M80 76 C70 66, 78 58, 80 52 C84 60, 92 66, 80 76" className="ilp-th__flame" />
    </g>
  ),
  market: (
    <g>
      <rect width="160" height="96" className="ilp-th" data-tone="violet" />
      {[0, 1, 2].map((i) => (
        <path key={i} d={`M${20 + i * 44} 50 l18 -16 l18 16 v30 h-36 z`} className="ilp-th__stall" />
      ))}
      <circle cx="132" cy="22" r="7" className="ilp-th__pin" />
    </g>
  ),
  garden: (
    <g>
      <rect width="160" height="96" className="ilp-th" data-tone="green" />
      <rect x="26" y="60" width="108" height="20" className="ilp-th__bed" />
      {[44, 66, 88, 110].map((x) => (
        <path key={x} d={`M${x} 60 v-14 M${x} 50 c-6 -2 -8 -8 -8 -10 M${x} 48 c6 -2 8 -8 8 -10`} className="ilp-th__sprout" />
      ))}
    </g>
  ),
};

const LIFE = { captured: 'later', planned: 'blue', building: 'go', shelved: 'no' };

function GalleryMock({ name }) {
  return (
    <Browser url="jameswigfield.com/portal/ideas" label="The gallery (made-up sample ideas)">
      <div className="ilp-gal">
        <aside className="ilp-gal__side" aria-hidden="true">
          <span className="ilp-gal__brand">[ WIGZY PORTAL ]</span>
          <span>Overview</span>
          <span>University</span>
          <span>Personal</span>
          <span className="ilp-gal__sec">
            <svg viewBox="0 0 24 24" className="ilp-gal__icon">
              <path d="M4 20V6l14 14z" />
              <path d="M7.5 16.5v-4l4 4z" />
              <path d="M13 4l7 7" />
            </svg>
            {name}
          </span>
          <span className="ilp-gal__child" data-on="">
            Ideas
          </span>
        </aside>
        <div className="ilp-gal__main">
          <div className="ilp-gal__top">
            <strong>Ideas</strong>
            <span className="ilp-gal__filters">
              <b>All 5</b>
              <span>Personal</span>
              <span>Business</span>
              <span>Captured</span>
              <span>Planned</span>
              <span>Building</span>
              <span>Shelved</span>
            </span>
          </div>
          <ul className="ilp-gal__grid">
            {C.GALLERY.map((g) => (
              <li key={g.slug} data-life={g.life}>
                {g.hero === 'proof' && HERO_IMG ? (
                  <img src={HERO_IMG} alt="" className="ilp-gal__thumb ilp-gal__thumb--img" loading="lazy" />
                ) : (
                  <svg viewBox="0 0 160 96" className="ilp-gal__thumb" aria-hidden="true">
                    {THUMB[g.hero]}
                  </svg>
                )}
                <strong>{g.title}</strong>
                <span>{g.line}</span>
                <span className="ilp-gal__kt">{g.kt}</span>
                <Dot tone={LIFE[g.life]}>{g.life === 'planned' ? g.status : `${g.life} · ${g.status}`}</Dot>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Browser>
  );
}

export function Section() {
  const { picks } = usePicks(C.PLAN_ID);
  const name = choiceOf(dec('name'), picks).option.label;
  const routes = { ...C.ROUTES, groups: C.ROUTES.groups.map((g, i) => (i === 0 ? { ...g, label: name } : g)) };
  return (
    <Chapter id="section" n="08" of={OF} rev={C.META.rev} status={C.META.status} kicker="Where ideas live" title="The new section" by="designer">
      <Fig n="8.1" caption={`The section’s one page: a gallery with each idea’s hero and where it’s up to. The name follows your pick below (now “${name}”).`} by="designer" className="ilp-fig--wide">
        <GalleryMock name={name} />
      </Fig>
      <Text>{C.SECTION_TEXT}</Text>
      <Fig n="8.2" caption="Routes: the gallery, a plan, and the older plan pages left where they are." by="architect">
        <Tree {...routes} />
      </Fig>
      <D id="name" />
      <D id="migrate" />
    </Chapter>
  );
}

/* ── 08 · build path ─────────────────────────────────────────────────────── */
export function BuildPath({ promptFor }) {
  const { picks } = usePicks(C.PLAN_ID);
  const tail = picksMarkdown(C.DECISIONS, picks);
  return (
    <Chapter id="build" n="09" of={OF} rev={C.META.rev} status={C.META.status} kicker="Phased, checked as we go" title="The build path" by="architect">
      <Fig n="9.1" caption="Milestones in sessions. Diamonds are spikes; a pencil tick is where you check the result before the next one starts." by="architect" className="ilp-fig--wide">
        <Timeline items={C.MILESTONES} unit="session" legend={C.MILESTONE_KEY} />
      </Fig>
      <Text>{C.BUILD_TEXT}</Text>
      <Fig n="9.2" caption="This plan’s own status, and its revisions so far." by="editor">
        <div className="ilp-statusfig">
          <StatusTrack current="revised" />
          <Revisions
            items={[
              { rev: 'A', status: 'draft', by: 'editor', what: 'First draft from the brief. A fresh-context design review of the screenshots found 20 issues; the visible ones are fixed (agent table → cards, the revise loop drawn as a cycle, real renders for placeholders, phone layout).' },
              { rev: 'B', status: 'revised', by: 'editor', what: 'Your notes: kind (personal or business) × tier 1–3, business tier 3 without pricing or competitors; an At a glance screen on every plan; Export PDF + a video-overview prompt; the build cut into stages, one prompt each. New chapters 02–03, 3 new decisions.' },
            ]}
          />
        </div>
      </Fig>
      <Fig n="9.3" caption="Your decisions on this page. They save in this browser for now; the build moves them to the API." by="editor">
        <DecisionLedger planId={C.PLAN_ID} decisions={C.DECISIONS} />
      </Fig>
      <Text>{C.LEDGER_TEXT}</Text>
      <Fig n="9.4" caption="Building Idea Lab, in the stage format every plan will use: four sessions, one prompt each. Your picks go with whatever you copy." by="architect" className="ilp-fig--wide" id="build-prompt">
        <Stages stages={C.BUILD_STAGES} promptFor={(s) => promptFor(s.n)} tail={tail} slug="idea-lab" status="revised · rev B" />
      </Fig>
    </Chapter>
  );
}

/* ── 09 · specimen ───────────────────────────────────────────────────────── */
export function Specimen({ heroImg }) {
  return (
    <Chapter id="specimen" n="10" of={OF} rev={C.META.rev} status={C.META.status} kicker="Made up, clearly · drawn from plain data" title="A worked specimen" by="editor">
      <Fig n="10.1" caption="Proof: a made-up bakery idea, drawn entirely from the data in specimen/proof.js." by="editor" className="ilp-fig--wide">
        <PlanRenderer plan={PROOF} assets={{ 'proof-hero': heroImg }} art={specimenArt} />
      </Fig>
      <Text>{C.SPECIMEN_TEXT}</Text>
    </Chapter>
  );
}

/* the agent legend shown under the hero */
export function AgentLegend() {
  const ids = ['james', 'editor', 'research', 'reuse', 'architect', 'designer', 'sceptic'];
  return (
    <ul className="ilp-legend" aria-label="Who drew what">
      {ids.map((id) => (
        <li key={id}>
          <Glyph name={agentOf(id).glyph} size={14} />
          <span data-tone={agentOf(id).tone}>{agentOf(id).label}</span>
        </li>
      ))}
    </ul>
  );
}
