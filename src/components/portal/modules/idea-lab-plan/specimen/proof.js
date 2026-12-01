/* ============================================================================
   PROOF — a MADE-UP specimen plan, written in the proposed plan format
   (schema idea-lab/plan@1) so the page can show what the skill would produce.
   Not a real idea and not a real business: the bakery, its numbers and its
   prices are invented to exercise every chapter, including the business ones.
   This file is plain data. The renderer (kit/PlanRenderer.jsx) draws it and
   tools/idea-lab-plan/check-plan.mjs checks it, the way the real skill will.
   ========================================================================== */

export const PROOF = {
  schema: 'idea-lab/plan@1',
  slug: 'proof',
  title: 'Proof',
  line: 'Order tonight, collect it warm at seven: pre-orders for one neighbourhood bakery.',
  type: 'app',
  kind: 'business',
  tier: 2,
  for: 'own',
  madeUp: true,
  status: 'draft',
  rev: 'A',
  glance: [
    { k: 'What', v: 'Regulars reserve tomorrow’s loaves tonight and collect them warm at seven. Mel bakes to the orders.', to: 'idea' },
    { k: 'Verdict', v: 'Go after 2 spikes. About 5 sessions, including a paper trial week, and about $2 a month to run.', to: 'feasibility' },
    { k: 'Looks', v: 'Two directions to pick from: a plain shop list, or tomorrow’s bake as a tray.', to: 'looks' },
    { k: 'Works', v: 'A web app and a Worker over one orders table, with card checkout and ready emails.', to: 'works' },
    { k: 'Potential', v: 'Its own small business: one bakery first; 50 bakeries at $29 is about $1,450 a month.', to: 'potential' },
    { k: 'Build', v: 'Three stages: order and pay, the bake sheet, then emails and launch.', to: 'build' },
    { k: 'For you', v: '2 decisions: the look, and when regulars pay.', to: 'decisions' },
  ],
  stages: [
    { n: 1, title: 'Order and pay', len: '2 sessions', builds: ['Tomorrow’s list + the reserve flow', 'Hosted card checkout', 'Orders table behind a Worker'], done: 'A test order is paid for and shows on the list' },
    { n: 2, title: 'Mel’s bake sheet', len: '1 session', builds: ['The 4 a.m. bake sheet on the tablet', 'Tomorrow’s menu editor', 'The 8 p.m. nightly close'], done: 'The sheet’s totals match the night’s orders' },
    { n: 3, title: 'Emails + launch', len: '1 session', builds: ['“Your loaf is out” emails', 'Saved-to-home web app', 'A QR card for the counter'], done: 'A regular orders at night and collects at seven' },
  ],
  revisions: [
    { rev: 'A', status: 'draft', by: 'editor', at: '2026-12-01', what: 'First draft from a four-minute voice note. Team: both scouts, architect, two designers, sceptic.' },
  ],
  team: [
    { id: 'research', tok: 64 },
    { id: 'reuse', tok: 38 },
    { id: 'architect', tok: 52 },
    { id: 'designer', tok: 61, label: 'Designer · A' },
    { id: 'designer', tok: 58, label: 'Designer · B' },
    { id: 'sceptic', tok: 31 },
    { id: 'editor', tok: 146 },
  ],
  chapters: [
    {
      id: 'idea',
      kind: 'idea',
      title: 'The idea in one picture',
      by: 'editor',
      span: 2,
      blocks: [
        { type: 'render', asset: 'proof-hero', alt: 'A phone on a floured bakery counter, showing tomorrow’s order list beside two loaves.', credit: 'Blender Cycles · the screen is a headless-Edge shot of mock A' },
        { type: 'text', text: 'Regulars reserve tomorrow’s loaves the night before. The baker bakes to the orders plus a guess, and stops binning the afternoon’s leftovers.' },
      ],
    },
    {
      id: 'problem',
      kind: 'problem',
      title: 'The problem, and who it’s for',
      by: 'research',
      span: 2,
      blocks: [
        {
          type: 'day',
          from: 4,
          to: 15,
          events: [
            { at: 4, t: 'Mel bakes 60', d: 'A guess from last Saturday.', tone: 'maybe' },
            { at: 7.1, t: 'Queue out the door', d: 'Regulars wait for the loaf they come for.', tone: 'go' },
            { at: 8.1, t: 'Sourdough sold out', d: 'The 8 a.m. crowd goes home with nothing.', tone: 'no' },
            { at: 14, t: '11 loaves binned', d: 'Fruit loaf and rye nobody wanted today.', tone: 'no' },
          ],
        },
        { type: 'text', text: 'For one small bakery and its few hundred regulars. Not for chains, not delivery: the loaf is collected warm, by people who already come in.' },
      ],
    },
    {
      id: 'feasibility',
      kind: 'feasibility',
      title: 'Feasibility',
      by: 'architect',
      span: 2,
      blocks: [
        {
          type: 'feasibility',
          verdict: {
            call: 'spikes',
            label: 'Go, after 2 spikes',
            dials: [
              { k: 'Effort', v: 0.38, val: '5 sessions', scale: ['S', 'M', 'L', 'XL'] },
              { k: 'Cost', v: 0.08, val: '$2 / month', scale: ['$0', '$10', '$50', '$200'] },
              { k: 'Risk', v: 0.55, val: 'Adoption', scale: ['low', 'med', 'high'] },
              { k: 'Unknowns', v: 0.33, val: '2', scale: ['0', '2', '4', '6+'] },
            ],
            spikes: [
              { t: 'A paper week', d: 'Pre-orders by text for one week. Count pickups and no-shows.', r: '1 week' },
              { t: 'Pay now or at pickup', d: 'Does paying up front cut no-shows enough to be worth the fee?', r: '1 session' },
            ],
          },
        },
      ],
    },
    {
      id: 'looks',
      kind: 'looks',
      title: 'What it looks like',
      by: 'designer',
      span: 2,
      blocks: [
        {
          type: 'decision',
          d: {
            id: 'proof-direction',
            q: 'Which direction for the order screen?',
            rec: 'a',
            options: [
              { id: 'a', label: 'The shop list', line: 'Laid out like every food-order app. Nothing to learn at 9 p.m.', art: 'proof-list' },
              { id: 'b', label: 'Tomorrow’s tray', line: 'The morning’s bake as a tray. Charming, and shows what’s left.', art: 'proof-tray' },
            ],
          },
        },
        { type: 'screen', art: 'proof-sheet', label: 'Both directions · Mel’s 4 a.m. bake sheet', device: 'tablet' },
      ],
    },
    {
      id: 'works',
      kind: 'works',
      title: 'How it works',
      by: 'architect',
      span: 2,
      blocks: [
        {
          type: 'arch',
          tiers: [
            { id: 'who', label: 'People' },
            { id: 'edge', label: 'Edge' },
            { id: 'data', label: 'Data' },
            { id: 'out', label: 'Outside' },
          ],
          nodes: [
            { id: 'regular', tier: 'who', slot: 0, label: 'Regular’s phone', sub: 'web app, saved to home', kind: 'client', tone: 'magenta' },
            { id: 'mel', tier: 'who', slot: 1, label: 'Mel’s tablet', sub: 'bake sheet at 4 a.m.', kind: 'client', tone: 'magenta' },
            { id: 'worker', tier: 'edge', slot: 0, label: 'Worker API', sub: '/api/orders · /api/bake', kind: 'svc', tone: 'blue' },
            { id: 'cron', tier: 'edge', slot: 1, label: 'Nightly close', sub: '8 p.m. cron', kind: 'svc', tone: 'blue' },
            { id: 'db', tier: 'data', slot: 0, label: 'Orders', sub: 'Supabase · orders, bakes', kind: 'store', tone: 'green' },
            { id: 'pay', tier: 'out', slot: 0, label: 'Card payments', sub: 'hosted checkout', kind: 'ext', tone: 'amber' },
            { id: 'mail', tier: 'out', slot: 1, label: 'Ready emails', sub: '“your loaf is out”', kind: 'ext', tone: 'amber' },
          ],
          edges: [
            { from: 'regular', to: 'worker', label: 'reserve' },
            { from: 'worker', to: 'db', label: 'write' },
            { from: 'worker', to: 'pay', label: 'checkout', dy: -6 },
            { from: 'cron', to: 'db', label: 'close + count' },
            { from: 'mel', to: 'cron', label: 'reads' },
            { from: 'cron', to: 'mail', label: '6:40 a.m.', dash: true },
          ],
        },
      ],
    },
    {
      id: 'map',
      kind: 'map',
      title: 'Pages and features',
      by: 'designer',
      blocks: [
        {
          type: 'tree',
          root: { label: 'proof.app/hartley-lane' },
          groups: [
            { label: 'Regulars', tone: 'magenta', pages: [{ id: 'list', label: 'Tomorrow', step: 1 }, { id: 'pay', label: 'Reserve & pay', step: 2 }, { id: 'ticket', label: 'Pickup ticket', step: 3 }] },
            { label: 'Mel', tone: 'blue', pages: [{ id: 'sheet', label: 'Bake sheet' }, { id: 'menu', label: 'Tomorrow’s menu' }, { id: 'close', label: 'Close orders' }] },
          ],
        },
      ],
    },
    {
      id: 'hosting',
      kind: 'hosting',
      title: 'Hosting and monthly cost',
      by: 'architect',
      blocks: [
        {
          type: 'bars',
          unit: 'aud',
          rows: [
            { label: '1 bakery', parts: [{ k: 'Worker', v: 0, tone: 'blue' }, { k: 'Database', v: 0, tone: 'green' }, { k: 'Domain', v: 2, tone: 'ink' }, { k: 'Emails', v: 0, tone: 'amber' }] },
            { label: '10 bakeries', parts: [{ k: 'Worker', v: 0, tone: 'blue' }, { k: 'Database', v: 0, tone: 'green' }, { k: 'Domain', v: 2, tone: 'ink' }, { k: 'Emails', v: 30, tone: 'amber' }] },
            { label: '50 bakeries', parts: [{ k: 'Worker', v: 8, tone: 'blue' }, { k: 'Database', v: 38, tone: 'green' }, { k: 'Domain', v: 2, tone: 'ink' }, { k: 'Emails', v: 30, tone: 'amber' }] },
          ],
          note: 'A$ a month, illustrative: free tiers until about 10 bakeries. Card fees are per order and passed on, so they sit outside the bars.',
        },
      ],
    },
    {
      id: 'potential',
      kind: 'potential',
      title: 'Potential',
      by: 'research',
      blocks: [
        {
          type: 'bars',
          unit: 'aud',
          rows: [
            { label: 'Mel’s bakery', parts: [{ k: 'a month', v: 29, tone: 'green' }] },
            { label: '10 bakeries', parts: [{ k: 'a month', v: 290, tone: 'green' }] },
            { label: '50 bakeries', parts: [{ k: 'a month', v: 1450, tone: 'green' }] },
          ],
          legend: false,
          note: 'A$ a month at the $29 plan (made up). Standalone: nothing existing to attach it to.',
        },
      ],
    },
    {
      id: 'market',
      kind: 'market',
      title: 'Competitors and market',
      by: 'research',
      blocks: [
        {
          type: 'map2x2',
          x: { lo: 'order now', hi: 'order ahead' },
          y: { lo: 'any shop', hi: 'one shop, its own' },
          points: [
            { label: 'Delivery marketplaces', x: 0.14, y: 0.16 },
            { label: 'Online-store builders', x: 0.64, y: 0.3 },
            { label: 'Café order-ahead apps', x: 0.24, y: 0.7 },
            { label: 'A paper list by the till', x: 0.84, y: 0.9 },
            { label: 'Proof', x: 0.8, y: 0.74, us: true },
          ],
        },
      ],
    },
    {
      id: 'pricing',
      kind: 'pricing',
      title: 'Pricing and channels',
      by: 'research',
      span: 2,
      blocks: [
        {
          type: 'pricing',
          tiers: [
            { name: 'Trial', price: '$0', per: 'first month', inc: ['One bakery', 'Unlimited orders'] },
            { name: 'Bakery', price: '$29', per: 'a month, flat', inc: ['No cut of orders', 'Bake sheet + emails'], rec: true },
            { name: 'Two shops+', price: '$49', per: 'a month', inc: ['Shared regulars', 'One bake sheet each'] },
          ],
        },
        {
          type: 'bars',
          unit: 'pct',
          legend: false,
          rows: [
            { label: 'QR card on the counter', parts: [{ k: 'reach', v: 70, tone: 'amber' }] },
            { label: 'The bakery’s Instagram', parts: [{ k: 'reach', v: 45, tone: 'amber' }] },
            { label: 'Walk in to 5 bakeries', parts: [{ k: 'reach', v: 30, tone: 'amber' }] },
            { label: 'Paid ads', parts: [{ k: 'reach', v: 6, tone: 'amber' }] },
          ],
          note: 'Channels, by the share of a bakery’s regulars each would reach (the research scout’s guess).',
        },
      ],
    },
    {
      id: 'build',
      kind: 'build',
      title: 'Build stages',
      by: 'architect',
      span: 2,
      blocks: [{ type: 'stages' }],
    },
    {
      id: 'decisions',
      kind: 'decisions',
      title: 'Decisions for you',
      by: 'editor',
      blocks: [
        {
          type: 'decision',
          d: {
            id: 'proof-pay',
            q: 'When do regulars pay?',
            rec: 'b',
            options: [
              { id: 'a', label: 'At pickup', line: 'No card step. More no-shows.', art: 'pay-later' },
              { id: 'b', label: 'When they reserve', line: 'Fewer no-shows; a small card fee.', art: 'pay-now' },
            ],
          },
        },
      ],
    },
    {
      id: 'prompt',
      kind: 'prompt',
      title: 'Stage prompts',
      by: 'editor',
      blocks: [{ type: 'locked', text: 'One per stage, written when you approve the plan, from the options you picked. Until then there is nothing to build from.' }],
    },
  ],
};
