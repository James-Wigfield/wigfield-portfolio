import { useState } from 'react';
import { Fig, Text, TitleBlock, Micro } from './kit/Base';
import Flow from './kit/Flow';
import Arch from './kit/Arch';
import Tree from './kit/Tree';
import Schema from './kit/Schema';
import Bars from './kit/Bars';
import Timeline from './kit/Timeline';
import Map2x2 from './kit/Map2x2';
import Matrix from './kit/Matrix';
import DayStrip from './kit/DayStrip';
import Decision from './kit/Decision';
import Roster from './kit/Roster';
import { Dial } from './kit/Gauge';
import { Stamp } from './kit/Status';
import { Phone, Browser } from './kit/Device';
import { OptionArt } from './art';
import { HERO_IMG } from './heroImg';

/* ============================================================================
   IDEA LAB · PLAN — chapter 03's specimen sheet: every kit component, drawn
   small with tiny sample data. These are the real components, not pictures
   of them, so the sheet doubles as a smoke test of the kit.
   ========================================================================== */

const optionArt = (id) => <OptionArt id={id} />;

const SAMPLE_DECISION = {
  id: 'kit-sample',
  q: 'Sample: which look?',
  rec: 'a',
  options: [
    { id: 'a', label: 'Familiar', line: 'A layout people know.', art: 'name-board' },
    { id: 'b', label: 'Bold', line: 'A new arrangement.', art: 'name-blue' },
  ],
};

function MiniPrompt() {
  return (
    <div className="ilp-miniprompt" aria-hidden="true">
      <div className="ilp-miniprompt__bar">
        <i />
        <i />
        <i />
        <span>build-prompt.md</span>
      </div>
      <pre>
        <span className="ilp-md-head"># Build: Proof</span>
        {'\n'}
        <span className="ilp-md-mark">- </span>approved <span className="ilp-md-code">rev B</span>
        {'\n'}
        <span className="ilp-md-mark">- </span>direction <span className="ilp-md-bold">A</span>
      </pre>
    </div>
  );
}

function MiniScreen() {
  return (
    <div className="ilp-miniscreen">
      <strong>Tide Tables</strong>
      <span>Sat · Rottnest</span>
      <svg viewBox="0 0 120 40" aria-hidden="true">
        <path d="M0 26 C20 8, 40 8, 60 22 S100 36, 120 14" className="ilp-a-line" data-tone="blue" />
      </svg>
      <em>Best dive 9:40 – 11:10</em>
    </div>
  );
}

const KIT = [
  {
    n: 1, name: 'Chapter sheet', use: 'numeral, title, title block',
    el: (
      <div className="ilp-kit__chapter">
        <span className="ilp-ch__n">04</span>
        <span className="ilp-kit__chtitle">How it works</span>
        <TitleBlock sheet="04" of="11" by="architect" rev="B" status="revised" />
      </div>
    ),
  },
  { n: 2, name: 'Text block', use: '≤ 40 words, never two in a row', el: <Text>One idea per block, said plainly. The checker counts the words and refuses a second block straight after.</Text> },
  { n: 3, name: 'Phone frame', use: 'live HTML screens', el: <div className="ilp-kit__center"><Phone width={150}><MiniScreen /></Phone></div> },
  { n: 4, name: 'Browser frame', use: 'desktop screens', el: <Browser url="tide.app/plan"><MiniScreen /></Browser> },
  {
    n: 5, name: 'Swimlane flow', use: 'who does what, loops',
    el: (
      <Flow
        narrowAt={180}
        lanes={[{ id: 'a', label: 'You', tone: 'pencil' }, { id: 'b', label: 'Claude', tone: 'ink' }]}
        steps={[{ id: '1', lane: 'a', col: 0, label: 'Ask', sub: '' }, { id: '2', lane: 'b', col: 1, label: 'Draw', sub: '' }, { id: '3', lane: 'a', col: 2, label: 'Pick', sub: '' }]}
        edges={[{ from: '1', to: '2' }, { from: '2', to: '3', tone: 'pencil' }]}
      />
    ),
  },
  {
    n: 6, name: 'Architecture', use: 'tiers, stores, data flow',
    el: (
      <Arch
        narrowAt={180}
        tiers={[{ id: 'c', label: 'Client' }, { id: 'e', label: 'Edge' }, { id: 'd', label: 'Data' }]}
        nodes={[{ id: 'p', tier: 'c', slot: 0, label: 'Phone', sub: '', kind: 'client', tone: 'magenta' }, { id: 'w', tier: 'e', slot: 0, label: 'Worker', sub: '', kind: 'svc', tone: 'blue' }, { id: 's', tier: 'd', slot: 0, label: 'Rows', sub: '', kind: 'store', tone: 'green' }]}
        edges={[{ from: 'p', to: 'w' }, { from: 'w', to: 's' }]}
      />
    ),
  },
  {
    n: 7, name: 'Sitemap', use: 'pages + a numbered user flow',
    el: <Tree narrowAt={180} root={{ label: 'tide.app' }} groups={[{ label: 'Divers', tone: 'blue', pages: [{ id: 'a', label: 'Plan a day', step: 1 }, { id: 'b', label: 'Go', step: 2 }] }, { label: 'Admin', tone: 'ink', pages: [{ id: 'c', label: 'Sites' }] }]} />,
  },
  {
    n: 8, name: 'Schema', use: 'the data shape, drawn',
    el: <Schema entities={[{ id: 'a', label: 'Dive', tone: 'blue', col: 0, row: 0, fields: ['site · date'] }, { id: 'b', label: 'Tide', tone: 'green', col: 0, row: 1, fields: ['time · height'] }]} rels={[{ from: 'a', to: 'b', card: '1:n', label: 'reads' }]} />,
  },
  { n: 9, name: 'Feasibility dial', use: 'effort, cost, risk, unknowns', el: <div className="ilp-kit__center ilp-kit__dial"><Dial k="Effort" v={0.4} val="4 sessions" scale={['S', 'M', 'L', 'XL']} /></div> },
  {
    n: 10, name: 'Stacked bars', use: 'monthly cost, tokens, reach',
    el: <Bars unit={(v) => `$${v}`} rows={[{ label: 'Now', parts: [{ k: 'Worker', v: 0, tone: 'blue' }, { k: 'Domain', v: 2, tone: 'ink' }] }, { label: 'At 50', parts: [{ k: 'Worker', v: 8, tone: 'blue' }, { k: 'Domain', v: 2, tone: 'ink' }] }]} />,
  },
  { n: 11, name: 'Timeline', use: 'milestones, spikes, your checks', el: <Timeline items={[{ id: 'S1', label: 'Spike', len: 1, tone: 'amber', spike: true, check: true }, { id: 'M1', label: 'Build', len: 2, tone: 'blue', check: true }]} /> },
  {
    n: 12, name: '2 × 2 map', use: 'competitors, positioning',
    el: <Map2x2 x={{ lo: 'cheap', hi: 'dear' }} y={{ lo: 'generic', hi: 'local' }} points={[{ label: 'Them', x: 0.25, y: 0.3 }, { label: 'Us', x: 0.7, y: 0.75, us: true }]} />,
  },
  {
    n: 13, name: 'Pricing ladder', use: 'tiers with a default',
    el: (
      <ol className="ilp-pricing ilp-pricing--mini">
        <li><span className="ilp-pricing__name">Free</span><span className="ilp-pricing__price">$0</span></li>
        <li data-rec=""><span className="ilp-pricing__name">Pro</span><span className="ilp-pricing__price">$9</span></li>
      </ol>
    ),
  },
  { n: 14, name: 'Day strip', use: 'the problem as a day', el: <DayStrip from={6} to={12} events={[{ at: 7, t: 'Wake', d: 'Check tide', tone: 'go' }, { at: 10, t: 'Missed it', d: 'Slack water gone', tone: 'no' }]} /> },
  {
    n: 15, name: 'Dot matrix', use: 'rows × columns at a glance',
    el: <Matrix rows={[{ k: 'a', label: 'Screens' }, { k: 'b', label: 'Market' }]} cols={[{ k: 'x', label: 'App' }, { k: 'y', label: 'Biz' }]} cells={{ a: { x: 'all', y: 'some' }, b: { x: 'no', y: 'default' } }} />,
  },
  { n: 16, name: 'Decision picker', use: 'options, default, pick, note', el: <Decision planId="kit-sample" d={SAMPLE_DECISION} art={optionArt} compact /> },
  {
    n: 17, name: 'Sub-agent roster', use: 'waves, parallel vs in turn',
    el: <Roster waves={[{ label: 'Scout', sub: '', members: [{ id: 'reuse', tok: 40, small: true }] }, { label: 'Doubt', sub: '', members: [{ id: 'sceptic', tok: 30, small: true }] }]} />,
  },
  { n: 18, name: 'Plan status', use: 'draft → revised → approved', el: <div className="ilp-kit__center"><Stamp status="revised" rev="B" /></div> },
  { n: 19, name: 'Prompt block', use: 'VS Code look, copies with picks', el: <MiniPrompt /> },
  {
    n: 20, name: 'Render frame', use: 'a still, with how it was made',
    el: (
      <figure className="ilp-kit__render">
        {HERO_IMG && <img src={HERO_IMG} alt="" loading="lazy" />}
        <figcaption>Blender Cycles · 160 samples · 11 s</figcaption>
      </figure>
    ),
  },
];

export default function KitSheet() {
  const [all, setAll] = useState(false);
  return (
    <>
    <ol className="ilp-kit" data-all={all || undefined}>
      {KIT.map((k) => (
        <li key={k.n} className="ilp-kit__cell">
          <Fig bare>
            <div className="ilp-kit__stage">{k.el}</div>
          </Fig>
          <div className="ilp-kit__cap">
            <span className="ilp-kit__n">{String(k.n).padStart(2, '0')}</span>
            <strong>{k.name}</strong>
            <Micro>{k.use}</Micro>
          </div>
        </li>
      ))}
    </ol>
    <button type="button" className="ilp-btn ilp-kit__more" aria-expanded={all} onClick={() => setAll((v) => !v)}>
      {all ? 'Show the first six' : `Show all ${KIT.length} components`}
    </button>
    </>
  );
}
