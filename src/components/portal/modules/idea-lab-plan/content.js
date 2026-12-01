/* ============================================================================
   IDEA LAB · PLAN — every word on the page except the build prompt
   (build-prompt.md). Australian English. Text blocks ≤ 40 words, never two
   in a row (tools/idea-lab-plan/page-check.mjs counts them on the page).
   ========================================================================== */

export const PLAN_ID = 'idea-lab-plan';

export const META = {
  title: 'Ideas Lab',
  kicker: 'Personal · a plan for planning · its own site · not built yet',
  standfirst: 'Jot an idea on your phone, plus personal or business and how deep. At your next terminal it becomes a drawn plan you skim in a minute, pick from and mark up. Only the approved plan becomes staged build prompts.',
  status: 'revised',
  rev: 'E',
  date: '1 Dec 2026',
};

export const CHAPTERS = [
  { id: 'idea', n: '00', short: 'The idea' },
  { id: 'workflow', n: '01', short: 'Workflow' },
  { id: 'site', n: '02', short: 'The site' },
  { id: 'capture', n: '03', short: 'Capture anywhere' },
  { id: 'format', n: '04', short: 'Kind + depth' },
  { id: 'reading', n: '05', short: 'Reading a plan' },
  { id: 'kit', n: '06', short: 'Visual kit' },
  { id: 'data', n: '07', short: 'Data shape' },
  { id: 'privacy', n: '08', short: 'Privacy' },
  { id: 'skill', n: '09', short: 'The skill' },
  { id: 'build', n: '10', short: 'Build path' },
  { id: 'specimen', n: '11', short: 'Specimen' },
];

/* ── at a glance: this page's own, in the format every plan will open with ── */
export const GLANCE = [
  { k: 'What', v: 'Jot an idea anywhere; at your next terminal a small team draws a plan you skim, pick from and approve.', to: 'workflow' },
  { k: 'Its own site', v: 'Its own repo and Worker on a subdomain. Three looks on white paper and three layouts to pick from.', to: 'site' },
  { k: 'Capture', v: 'Type or dictate on your phone and it waits in an inbox. “Plan my new ideas” at a terminal pulls the newest.', to: 'capture' },
  { k: 'Two settings', v: 'Personal or business, and tier 3 quick, 2 standard or 1 deep. Unsaid means personal · tier 2.', to: 'format' },
  { k: 'Designs', v: 'Every plan gives you designs to pick from: two wireframes at tier 3, two directions at tier 2, three at tier 1.', to: 'format' },
  { k: 'Every plan', v: 'Opens with a one-screen glance, an Export PDF button and a video-overview prompt. The build comes as stage prompts.', to: 'reading' },
  { k: 'Verdict', v: 'Go after 2 spikes. About ten sessions in five stages, on the Cloudflare account you already pay for.', to: 'build' },
  { k: 'For you', v: '13 open decisions, each with a default. Untouched ones use the default.', to: 'build' },
];

/* ── 00 · the idea in one picture ────────────────────────────────────────── */
export const HERO_VERDICT = {
  call: 'spikes',
  label: 'Go, after 2 spikes',
  dials: [
    { k: 'Effort', v: 0.6, val: '10 sessions', scale: ['S', 'M', 'L', 'XL'] },
    { k: 'Cost', v: 0.03, val: '≈ $0 extra', scale: ['$0', '$10', '$50', '$200'] },
    { k: 'Risk', v: 0.45, val: 'Medium', scale: ['low', 'med', 'high'] },
    { k: 'Unknowns', v: 0.5, val: '3', scale: ['0', '2', '4', '6+'] },
  ],
  spikes: [
    { t: 'Can the format hold a real plan?', d: 'Convert this page into plan data and draw it with the renderer on the new site. Whatever won’t fit shows the schema’s gaps.', r: 'M1' },
    { t: 'What does a plan really cost?', d: 'Plan the made-up bakery at business tier 3 and tier 2, plus one personal tier 3, all pulled from the inbox. Measure tokens and minutes against chapter 09’s estimates.', r: 'M6' },
  ],
};
export const HERO_TEXT = 'Its own Worker with D1 and R2, on the Cloudflare account you already pay for. The risk is the renderer meeting an idea it can’t draw; the first spike tests exactly that.';

/* ── 01 · workflow ───────────────────────────────────────────────────────── */
export const BEFORE = {
  lanes: [
    { id: 'james', label: 'You', tone: 'pencil' },
    { id: 'editor', label: 'One Claude session', tone: 'ink' },
  ],
  steps: [
    { id: 'b1', lane: 'james', col: 0, label: 'Describe the idea', sub: 'in chat' },
    { id: 'b2', lane: 'editor', col: 1, label: 'Writes a one-off page', sub: 'a new layout each time' },
    { id: 'b3', lane: 'james', col: 2, label: 'Read it, ask in chat', sub: 'choices lost in scrollback' },
    { id: 'b4', lane: 'editor', col: 3, label: 'Build', sub: 'from a plan nobody signed' },
  ],
  edges: [
    { from: 'b1', to: 'b2' },
    { from: 'b2', to: 'b3' },
    { from: 'b3', to: 'b4' },
  ],
};

export const AFTER = {
  lanes: [
    { id: 'james', label: 'You', tone: 'pencil' },
    { id: 'editor', label: 'Claude · editor', tone: 'ink' },
    { id: 'team', label: 'Sub-agent team', tone: 'blue' },
    { id: 'portal', label: 'Ideas Lab site', tone: 'green' },
  ],
  steps: [
    { id: 'dump', lane: 'james', col: 0, label: 'Jot it anywhere', sub: 'phone · rambling ok' },
    { id: 'heard', lane: 'editor', col: 1, label: 'Pull + “what I heard”', sub: 'kind · tier · ≤ 3 Qs' },
    { id: 'scout', lane: 'team', col: 2, label: 'Investigate', sub: 'two scouts' },
    { id: 'verdict', lane: 'editor', col: 3, label: 'Feasibility', sub: 'go · spike · shelve' },
    { id: 'draw', lane: 'team', col: 4, label: 'Draw it', sub: 'screens, diagrams' },
    { id: 'doubt', lane: 'team', col: 5, label: 'Sceptic', sub: 'fresh eyes' },
    { id: 'publish', lane: 'portal', col: 6, label: 'Plan up', sub: 'draft · rev A' },
    { id: 'pick', lane: 'james', col: 7, label: 'Pick + notes', sub: 'on the page' },
    { id: 'revise', lane: 'editor', col: 8, label: 'Revise', sub: 'only what changed' },
    { id: 'approve', lane: 'james', col: 9, label: 'Approve', sub: '“approve it”' },
    { id: 'prompt', lane: 'portal', col: 10, label: 'Stage prompts', sub: 'from your picks' },
    { id: 'build', lane: 'editor', col: 11, label: 'Build', sub: 'a session per stage' },
  ],
  edges: [
    { from: 'dump', to: 'heard' },
    { from: 'heard', to: 'scout' },
    { from: 'scout', to: 'verdict' },
    { from: 'verdict', to: 'draw' },
    { from: 'draw', to: 'doubt' },
    { from: 'doubt', to: 'publish' },
    { from: 'publish', to: 'pick', tone: 'pencil' },
    { from: 'pick', to: 'revise', fp: 'b', tp: 'l', tone: 'pencil' },
    { from: 'revise', to: 'pick', fp: 't', tp: 'r', tone: 'pencil', dash: true },
    { from: 'revise', to: 'approve', fp: 'r', tp: 'b' },
    { from: 'approve', to: 'prompt' },
    { from: 'prompt', to: 'build' },
  ],
  loops: [{ x: [7, 8], lanes: ['james', 'editor'], label: 'again?', sub: 'rev B, C…' }],
};

export const WORKFLOW_TEXT = 'Today an idea waits until you’re at a terminal, then one session writes a one-off page. Next: jot it anywhere, a team sized to the tier drafts it, you mark it up, and only the approved plan becomes prompts.';

export const YOU_DO = [
  { t: 'Jot', d: 'From your phone, any time. Say business or personal, and a tier.' },
  { t: 'Answer', d: 'At most three questions, or none.' },
  { t: 'Pick', d: 'Options drawn side by side; tap one.' },
  { t: 'Note', d: 'A margin note on anything.' },
  { t: 'Approve', d: 'Two words. A prompt per stage follows.' },
];

/* ── 02 · kind + depth ───────────────────────────────────────────────────── */
// two settings, said out loud when the skill starts; unsaid = personal · tier 2
export const KINDS = [
  { k: 'personal', label: 'Personal', line: 'For you, or for a project you already run. No market, pricing or competitors, ever.' },
  { k: 'business', label: 'Business', line: 'Could earn money. Adds its potential, then market and pricing as the tier deepens.' },
];
export const TIERS = [
  { k: 3, label: 'Tier 3', name: 'Quick', line: 'A rough shape, fast' },
  { k: 2, label: 'Tier 2', name: 'Standard', line: 'Enough to decide and build' },
  { k: 1, label: 'Tier 1', name: 'Deep', line: 'Everything, looked into properly' },
];
// the six plans, light → deep; tok = rough thousands of tokens (chapter 09)
export const COMBOS = [
  { k: 'p3', kind: 'personal', tier: 3, short: 'P · 3', tok: 70, team: ['reuse'], gets: 'The glance, two wireframes to pick from, a rough architecture, 2–3 stages.' },
  { k: 'p2', kind: 'personal', tier: 2, short: 'P · 2', tok: 245, team: ['reuse', 'architect', 'designer', 'sceptic'], gets: 'Plus two design directions with key screens, diagrams and decisions.', def: true },
  { k: 'p1', kind: 'personal', tier: 1, short: 'P · 1', tok: 510, team: ['research', 'reuse', 'architect', 'designer', 'sceptic'], gets: 'Plus three design directions, full architecture and cost, detailed stages.' },
  { k: 'b3', kind: 'business', tier: 3, short: 'B · 3', tok: 140, team: ['research', 'reuse'], gets: 'The glance, feasibility, two wireframes and its potential. No pricing, no competitors.' },
  { k: 'b2', kind: 'business', tier: 2, short: 'B · 2', tok: 385, team: ['research', 'reuse', 'architect', 'designer', 'sceptic'], gets: 'Plus two design directions, a light competitor scan and a pricing sketch.' },
  { k: 'b1', kind: 'business', tier: 1, short: 'B · 1', tok: 750, team: ['research', 'reuse', 'architect', 'designer', 'sceptic'], gets: 'Plus three design directions, full market research, pricing tiers and a cost model.' },
];

export const SPINE = [
  { k: 'glance', label: 'At a glance', pic: 'one screen, a link per line' },
  { k: 'idea', label: 'The idea in one picture', pic: 'render or hero drawing' },
  { k: 'problem', label: 'Problem, and who it’s for', pic: 'a day strip' },
  { k: 'feasibility', label: 'Feasibility verdict', pic: 'dials + spikes' },
  { k: 'looks', label: 'Design options', pic: '2–3 options to pick from' },
  { k: 'works', label: 'How it works', pic: 'architecture' },
  { k: 'map', label: 'Pages and features', pic: 'sitemap + flow' },
  { k: 'hosting', label: 'Hosting and cost', pic: 'monthly cost bars' },
  { k: 'potential', label: 'Potential', pic: 'standalone, or part of a project' },
  { k: 'market', label: 'Competitors and market', pic: '2 × 2 map' },
  { k: 'pricing', label: 'Pricing and channels', pic: 'tiers + channel bars' },
  { k: 'build', label: 'Build stages', pic: 'stage cards' },
  { k: 'decisions', label: 'Decisions for you', pic: 'decision pickers' },
  { k: 'prompt', label: 'Stage prompts', pic: 'locked until approved' },
];
export const BUSINESS_ONLY = ['potential', 'market', 'pricing'];
export const TIER2_UP = ['market', 'pricing'];

// all = full, some = light, no = skipped; columns are COMBOS
const row = (p3, p2, p1, b3, b2, b1) => ({ p3, p2, p1, b3, b2, b1 });
export const SPINE_CELLS = {
  glance: row('all', 'all', 'all', 'all', 'all', 'all'),
  idea: row('all', 'all', 'all', 'all', 'all', 'all'),
  problem: row('no', 'some', 'all', 'some', 'all', 'all'),
  feasibility: row('some', 'all', 'all', 'all', 'all', 'all'),
  looks: row('some', 'all', 'all', 'some', 'all', 'all'), // tier 3 = two wireframes, still a pick
  works: row('some', 'all', 'all', 'some', 'all', 'all'),
  map: row('no', 'some', 'all', 'some', 'all', 'all'),
  hosting: row('no', 'some', 'all', 'some', 'all', 'all'),
  potential: row('no', 'no', 'no', 'all', 'all', 'all'),
  market: row('no', 'no', 'no', 'no', 'some', 'all'),
  pricing: row('no', 'no', 'no', 'no', 'some', 'all'),
  build: row('some', 'all', 'all', 'some', 'all', 'all'),
  decisions: row('some', 'all', 'all', 'some', 'all', 'all'),
  prompt: row('all', 'all', 'all', 'all', 'all', 'all'),
};

// what you get to pick from in “Design options”, by tier (any kind)
export const DESIGN_TIERS = [
  { tier: 3, n: 2, what: 'Two wireframes', d: 'Layout only, in grey. Pick where things go.', by: 'the editor' },
  { tier: 2, n: 2, what: 'Two directions', d: 'Key screens in colour, each with its own look.', by: '2 designers' },
  { tier: 1, n: 3, what: 'Three directions', d: 'Every key screen, plus a render of the favourite.', by: '3 designers' },
];
export const DESIGN_TEXT = 'Designs always arrive as options, never as one answer. You pick, or leave a note like “A’s layout in B’s colours”, and the revise pass redraws only that.';

export const FORMAT_TEXT = 'Business tier 3 suits an idea that may never be its own company, like a feature for a project you already run: feasibility and potential, but no pricing or competitors until tier 2.';

// what kind of thing it is still decides the pictures
export const TYPES = [
  { k: 'app', label: 'App / site' },
  { k: 'game', label: 'Game' },
  { k: 'phys', label: 'Physical' },
  { k: 'res', label: 'Research' },
];
export const ADAPT = [
  { k: 'app', label: 'App / site', looks: 'Key screens in device frames', works: 'Worker, data, outside services' },
  { k: 'game', label: 'Game', looks: 'Key frame, HUD paintover, sprite sheet', works: 'The game loop and its states' },
  { k: 'phys', label: 'Physical', looks: 'Blender renders, a dimensioned drawing', works: 'Parts, steps and tools' },
  { k: 'res', label: 'Research', looks: 'The figure you expect to get', works: 'Method as a pipeline' },
];

export const RULES = [
  { t: 'Glance first', d: 'every plan opens with one screen that sums it up, each line linking to its chapter' },
  { t: 'Picture first', d: 'every chapter opens with a drawing, render or screen' },
  { t: '40 words', d: 'the most any text block may hold, and never two in a row' },
  { t: 'Options, drawn', d: 'every big decision is 2–3 options side by side with a default' },
  { t: 'Designs to pick', d: 'what it looks like is always 2–3 options, sized to the tier' },
  { t: 'Signed', d: 'every chapter names the agent that drew it' },
  { t: 'No layout in the data', d: 'plans are JSON; the renderer owns the look' },
];

/* ── 03 · reading a plan ─────────────────────────────────────────────────── */
export const READING_TEXT = 'Read the glance in a minute. Each line ends in a link to the chapter behind it, so you only go deeper where you care. The PDF and the video prompt sit above it.';
export const STAGES_TEXT = 'A stage is a big chunk: one Claude Code session that finishes with something you can open. Its prompt carries the shared context, its goal and a done check, and ends by writing a handover and ticking itself off.';
export const EXPORT_FLOW = {
  lanes: [
    { id: 'portal', label: 'Plan page', tone: 'green' },
    { id: 'james', label: 'You', tone: 'pencil' },
    { id: 'nlm', label: 'NotebookLM', tone: 'blue' },
  ],
  steps: [
    { id: 'x1', lane: 'portal', col: 0, label: 'Export PDF', sub: 'picks only, still pictures' },
    { id: 'x2', lane: 'james', col: 1, label: 'Save as PDF', sub: 'the print dialog' },
    { id: 'x3', lane: 'nlm', col: 2, label: 'Only source', sub: 'a new notebook' },
    { id: 'x4', lane: 'james', col: 3, label: 'Paste the prompt', sub: 'from the dropdown' },
    { id: 'x5', lane: 'nlm', col: 4, label: 'Video overview', sub: 'Explainer format' },
  ],
  edges: [
    { from: 'x1', to: 'x2' },
    { from: 'x2', to: 'x3' },
    { from: 'x3', to: 'x4' },
    { from: 'x4', to: 'x5' },
  ],
};
export const EXPORT_TEXT = 'Uploading the PDF hands that plan to Google. Fine for most ideas; on a business plan the button says so before it prints. The video prompt is written per plan, under 1,000 characters.';

/* ── 02 · the site ───────────────────────────────────────────────────────── */
export const SITE_URL = 'ideas-lab.jameswigfield.com';
export const SITE_TEXT = 'Every look is white paper and one typewriter face, Courier Prime. Only diagrams are drawn by hand; pictures of an idea are real renders and screenshots. Ideas Lab gets its own repo, Worker, subdomain and password.';
// the three notes beside the phones in figure 2.1
export const SITE_NOTES = [
  { k: 'Paper', v: 'White paper with real grain, Courier Prime throughout. Hand-drawn lines only in diagrams.' },
  { k: 'Phone first', v: 'New idea is one screen and one tap. Kind, tier and “for” can stay on unsure.' },
  { k: 'Nothing runs on the phone', v: 'The phone only writes. Planning waits for a terminal, so it costs nothing until you ask.' },
];
export const WIRE_TEXT = 'Wireframes settle what goes where; the looks above settle how it feels. Any look works on any layout, so pick each on its own.';
export const HOST_TEXT = 'One Worker serves the site and its API. D1 holds the rows, R2 the pictures and voice notes. Your phone and the terminal talk to the same API with the same password.';
// the three looks: the switcher in figure 2.1 and decision “look”
export const LOOKS = [
  { id: 'a', name: 'Typed report', line: 'One centred typed column, like a typed report. Pictures of the idea are prints laid on the page, numbered as plates.' },
  { id: 'b', name: 'Wide margin', line: 'A text column with a wide right margin for notes, captions and small diagrams. Pictures run the full width of the page.' },
  { id: 'c', name: 'Instrument', line: 'A calm panel: a fader for each idea, a meter for the verdict, the stages as a waveform. Phones lie on the paper.' },
];
export const SITE_ARCH = {
  tiers: [
    { id: 'you', label: 'You' },
    { id: 'edge', label: 'Worker · ideas-lab' },
    { id: 'store', label: 'Storage' },
    { id: 'pc', label: 'At a terminal' },
  ],
  nodes: [
    { id: 'phone', tier: 'you', slot: 0, label: 'Phone', sub: '/new · /inbox', kind: 'client', tone: 'pencil' },
    { id: 'desk', tier: 'you', slot: 1, label: 'Browser', sub: 'plans, picks', kind: 'client', tone: 'pencil' },
    { id: 'site', tier: 'edge', slot: 0, label: 'Site', sub: 'static React app', kind: 'svc', tone: 'blue' },
    { id: 'api', tier: 'edge', slot: 1, label: '/api', sub: 'site password', kind: 'svc', tone: 'blue' },
    { id: 'd1', tier: 'store', slot: 0, label: 'D1', sub: 'ideas, picks, stages', kind: 'store', tone: 'green' },
    { id: 'r2', tier: 'store', slot: 1, label: 'R2', sub: 'renders, photos, audio', kind: 'store', tone: 'green' },
    { id: 'skill', tier: 'pc', slot: 0, label: 'idea-lab skill', sub: 'pull · publish', kind: 'svc', tone: 'ink' },
  ],
  edges: [
    { from: 'phone', to: 'site' },
    { from: 'desk', to: 'api', label: 'picks' },
    { from: 'api', to: 'd1' },
    { from: 'api', to: 'r2' },
    { from: 'skill', to: 'api', label: 'pull' },
  ],
};
export const SITE_ROUTES = {
  root: { label: 'Ideas Lab', sub: SITE_URL },
  groups: [
    { label: 'Capture', tone: 'pencil', pages: [{ id: 'new', label: 'New idea', sub: '/new · phone first', step: 1 }, { id: 'inbox', label: 'Inbox', sub: '/inbox · waiting for a terminal', step: 2 }] },
    { label: 'Plans', tone: 'blue', pages: [{ id: 'home', label: 'Home', sub: '/ · capture + recent' }, { id: 'ideas', label: 'Ideas', sub: '/ideas · every idea' }, { id: 'plan', label: 'A plan', sub: '/ideas/<slug>', step: 3 }] },
    { label: 'Framework', tone: 'later', pages: [{ id: 'framework', label: 'This plan', sub: '/how · moved from the portal' }, { id: 'old', label: 'Older plan pages', sub: 'stay in the portal' }] },
  ],
};

/* ── 03 · capture anywhere ───────────────────────────────────────────────── */
export const CAPTURE_FLOW = {
  lanes: [
    { id: 'james', label: 'You · out', tone: 'pencil' },
    { id: 'site', label: 'Ideas Lab site', tone: 'green' },
    { id: 'pc', label: 'You · at a terminal', tone: 'pencil' },
    { id: 'claude', label: 'Claude Code', tone: 'ink' },
  ],
  steps: [
    { id: 'c1', lane: 'james', col: 0, label: 'Jot it', sub: 'type or dictate' },
    { id: 'c2', lane: 'site', col: 1, label: 'Inbox', sub: 'waiting' },
    { id: 'c3', lane: 'pc', col: 2, label: '“plan my new ideas”', sub: 'any time later' },
    { id: 'c4', lane: 'claude', col: 3, label: 'Pull the newest', sub: 'idea spec' },
    { id: 'c5', lane: 'site', col: 4, label: 'Marked pulled', sub: 'so it isn’t planned twice' },
    { id: 'c6', lane: 'claude', col: 5, label: 'Plan it', sub: 'the usual skill' },
    { id: 'c7', lane: 'site', col: 6, label: 'Draft plan', sub: 'inbox links to it' },
  ],
  edges: [
    { from: 'c1', to: 'c2' },
    { from: 'c2', to: 'c3', dash: true },
    { from: 'c3', to: 'c4' },
    { from: 'c4', to: 'c5' },
    { from: 'c5', to: 'c6' },
    { from: 'c6', to: 'c7' },
  ],
};
export const CAPTURE_TEXT = 'The same pattern as Dreams and Memory Rooms: the phone only writes, a terminal does the work later. Nothing is lost if you never open Claude that day.';
export const CAPTURE_FIELDS = [
  { t: 'The idea', d: 'typed, or dictated with the phone keyboard’s mic; rambling is fine' },
  { t: 'Kind', d: 'personal, business or not sure (not sure = ask me later)' },
  { t: 'Tier', d: '3, 2, 1 or not sure (not sure = personal · tier 2 rules)' },
  { t: 'For', d: 'its own thing, or one of your projects, picked from a list' },
  { t: 'Pictures', d: 'optional: a photo of a sketch, a screenshot, a place' },
];
export const PULL_LINES = [
  ['$', 'claude'],
  ['>', 'plan my new ideas'],
  ['', 'inbox · 2 waiting, newest first'],
  ['', '  1  night market stall finder   business · 3   9:42 pm'],
  ['', '  2  kiln log, again             personal · ?   yesterday'],
  ['ok', 'pulled 1 · marked pulled on the site'],
  ['', 'what I heard ↓   (2 stays in the inbox)'],
];
export const PULL_TEXT = 'The spec is your words, untouched, plus the settings you tapped. The skill restates it as “what I heard” before any agent runs, so a two-line jot still gets a sane plan.';

/* ── 04 · visual kit ─────────────────────────────────────────────────────── */
export const KIT_TEXT = 'Everything a plan can show, drawn by twenty components, each live at small size. The glance, stage cards and export bar from chapter 05 join the kit in M1.';

export const RENDER_TYPES = TYPES;
export const RENDER_TOOLS = [
  { k: 'svg', label: 'Kit SVG', sub: 'diagrams, charts' },
  { k: 'html', label: 'HTML mock', sub: 'live screens in frames' },
  { k: 'edge', label: 'Headless Edge', sub: 'shots of those mocks' },
  { k: 'blender', label: 'Blender', sub: 'renders, the kit in tools/' },
  { k: 'pixellab', label: 'PixelLab', sub: 'sprites and tiles' },
];
// rows = tools, cols = idea types; 'default' = the recommended tool for that type's hero
export const RENDER_CELLS = {
  svg: { app: 'all', game: 'all', phys: 'all', res: 'default' },
  html: { app: 'default', game: 'some', phys: 'no', res: 'no' },
  edge: { app: 'all', game: 'some', phys: 'no', res: 'no' },
  blender: { app: 'some', game: 'default', phys: 'default', res: 'no' },
  pixellab: { app: 'no', game: 'some', phys: 'no', res: 'no' },
};
export const RENDER_TEXT = 'Screens are HTML the designer writes, shot by headless Edge and kept live behind “open”. Renders come from Blender; PixelLab only for pixel-art games. Tier 3 plans use kit SVG and two wireframes.';

export const PIPE = [
  { t: 'HTML mock', d: 'designer writes the screen' },
  { t: 'Headless Edge', d: 'shot at 3× on this PC' },
  { t: 'Blender', d: 'the shot becomes a screen texture' },
  { t: 'Cycles still', d: 'graded to WebP for the plan' },
];

/* ── 05 · data shape ─────────────────────────────────────────────────────── */
export const ENTITIES = [
  { id: 'idea', label: 'Idea', tone: 'ink', col: 0, row: 0, note: 'starts on your phone', fields: ['capture: your words · photos · at', 'kind · tier · for: own | <project>', 'life: waiting | pulled | planned | building | shelved'] },
  { id: 'rev', label: 'Revision', tone: 'blue', col: 1, row: 0, note: 'A, B, C…', fields: ['rev · status: draft | revised | approved', 'written_by session · at', 'changelog: “because you said…”'] },
  { id: 'chapter', label: 'Chapter', tone: 'blue', col: 2, row: 0, fields: ['kind (from the spine) · title', 'by → agent id', 'blocks: [{ type, …data }]'] },
  { id: 'decision', label: 'Decision', tone: 'pencil', col: 1, row: 1, fields: ['q · why · rec (default option)', 'options: [{ id, label, line, art }]', 'locked when approved'] },
  { id: 'feedback', label: 'Feedback', tone: 'pencil', col: 0, row: 1, note: 'from your browser', fields: ['decision → pick · note', 'chapter → note', 'against rev · at'] },
  { id: 'run', label: 'Agent run', tone: 'violet', col: 2, row: 1, fields: ['agent · brief (hash) · tokens', 'returned → chapters', 'rev it ran for'] },
  { id: 'asset', label: 'Asset', tone: 'green', col: 0, row: 2, note: 'in R2', fields: ['kind: render | screen | shot', 'path · width · made_by tool', 'html (screens stay live)'] },
  { id: 'stage', label: 'Stage', tone: 'ink', col: 1, row: 2, note: 'one session each', fields: ['n · goal · from rev (approved only)', 'prompt · picks it used · done check', 'todo | building | done · handover'] },
];
export const RELS = [
  { from: 'idea', to: 'rev', card: '1:n', label: 'has' },
  { from: 'rev', to: 'chapter', card: '1:n', label: 'holds' },
  { from: 'rev', to: 'decision', card: '1:n', label: 'asks', off: -30 },
  { from: 'decision', to: 'feedback', card: '1:n', label: 'picks' },
  { from: 'chapter', to: 'run', card: 'n:1', label: 'drawn by' },
  { from: 'idea', to: 'asset', card: '1:n', label: 'owns', off: -40 },
  { from: 'decision', to: 'stage', card: 'n:n', label: 'feeds' },
];
export const SCHEMA_ORDER = ['idea', 'rev', 'chapter', 'run', 'decision', 'feedback', 'stage', 'asset'];
export const DATA_TEXT = 'A plan is data; the page is only the renderer. The skill writes JSON it can check before publishing, and your picks travel back the same way, so the next session reads them.';

export const PICKS_PATH = {
  tiers: [
    { id: 'you', label: 'Your browser' },
    { id: 'edge', label: 'Worker' },
    { id: 'store', label: 'Storage' },
    { id: 'claude', label: 'Next session' },
  ],
  nodes: [
    { id: 'page', tier: 'you', slot: 0, label: 'Plan page', sub: 'tap a pick, type a note', kind: 'client', tone: 'pencil' },
    { id: 'api', tier: 'edge', slot: 0, label: '/api/ideas/:slug', sub: 'site password', kind: 'svc', tone: 'blue' },
    { id: 'db', tier: 'store', slot: 0, label: 'feedback', sub: 'a D1 row per pick', kind: 'store', tone: 'green' },
    { id: 'pull', tier: 'claude', slot: 0, label: 'pull.mjs', sub: 'reads picks + notes', kind: 'svc', tone: 'ink' },
  ],
  edges: [
    { from: 'page', to: 'api', label: 'PATCH' },
    { from: 'api', to: 'db', label: 'upsert' },
    { from: 'db', to: 'pull', label: 'pull' },
  ],
};
export const PICKS_TEXT = 'Not localStorage: a note left on your phone has to reach the session on your PC. On this page, for now, picks stay in this browser.';

/* ── 06 · privacy ────────────────────────────────────────────────────────── */
export const PRIVACY_TEXT = 'The new repo can be private, but the site’s bundle is public to anyone who loads it. So no idea ever goes in the code: plans and captures are data behind the site’s password.';
export const PUBLIC_SIDE = ['The renderer and the visual kit', 'The capture page, empty', 'The plan schema and the checker', 'This framework and its made-up bakery'];
export const PRIVATE_SIDE = ['Captures: your words, photos, audio', 'Plan data, renders and screens', 'Your picks and notes', 'Stage prompts and handovers'];

/* ── 07 · the skill ──────────────────────────────────────────────────────── */
export const SKILL = {
  name: 'idea-lab',
  triggers: ['“plan my new ideas”', '“plan the next idea”', '“new idea”', '“new business idea, tier 1”', '“quick personal idea”', '“revise plan <slug>”', '“deepen <slug> to tier 1”', '“make <slug> a business plan”', '“approve plan <slug>”', '“stage <n> of <slug> done”', '“shelve <slug>”'],
};

export const PIPELINE = {
  lanes: [
    { id: 'james', label: 'You', tone: 'pencil' },
    { id: 'editor', label: 'Editor', tone: 'ink' },
    { id: 'team', label: 'Team', tone: 'blue' },
    { id: 'tools', label: 'Scripts', tone: 'green' },
  ],
  steps: [
    { id: 's0', lane: 'james', col: 0, label: 'Pull or dictate', sub: 'inbox or voice' },
    { id: 's1', lane: 'editor', col: 1, label: 'What I heard', sub: 'kind · tier · 0–3 Qs' },
    { id: 's2', lane: 'team', col: 2, label: 'Scouts', sub: 'sized to the tier' },
    { id: 's3', lane: 'editor', col: 3, label: 'Verdict', sub: 'or stop here' },
    { id: 's4', lane: 'team', col: 4, label: 'Architect, designers', sub: 'tier 2 and up' },
    { id: 's5', lane: 'editor', col: 5, label: 'Write plan.json', sub: 'merge + judge' },
    { id: 's6', lane: 'tools', col: 6, label: 'check.mjs', sub: 'schema · words' },
    { id: 's7', lane: 'team', col: 7, label: 'Sceptic', sub: 'reads the shots' },
    { id: 's8', lane: 'tools', col: 8, label: 'shoot.mjs', sub: '1440 + 390' },
    { id: 's9', lane: 'tools', col: 9, label: 'publish.mjs', sub: 'draft A' },
    { id: 's10', lane: 'editor', col: 10, label: 'Vault + memory', sub: 'slug only' },
  ],
  edges: [
    { from: 's0', to: 's1' },
    { from: 's1', to: 's2' },
    { from: 's2', to: 's3' },
    { from: 's3', to: 's4' },
    { from: 's4', to: 's5' },
    { from: 's5', to: 's6' },
    { from: 's6', to: 's7' },
    { from: 's7', to: 's8' },
    { from: 's8', to: 's9' },
    { from: 's9', to: 's10' },
  ],
};

export const HEARD = {
  transcript:
    'ok so um. bakery thing. the place on the corner, the sourdough is always gone by like eight, and they chuck heaps out in the arvo. what if you could, like, order tonight and grab it warm in the morning? and the baker gets a list. maybe it shows what’s left? could be a business, other bakeries. dunno about payments. oh and it should look nice, like, bakery-ish, not uber eats.',
  heard: [
    { k: 'The idea', v: 'Order tonight, collect warm tomorrow, for one bakery.' },
    { k: 'For', v: 'Regulars, and the baker’s 4 a.m. count.' },
    { k: 'Must', v: 'Show what’s left; a list for the baker.' },
    { k: 'Not', v: 'Delivery. Not a marketplace look.' },
    { k: 'Type', v: 'App / site.' },
    { k: 'Kind · tier', v: 'Business · tier 2: you said “could be a business” and no tier. A light market scan and a pricing sketch are in.' },
  ],
  questions: [
    { q: 'Pay when they reserve, or at pickup?', why: 'Splits the architecture. Asked.' },
    { q: 'One bakery first, or many from day one?', why: 'Doubles the scope. Asked.' },
    { q: 'Which colours?', why: 'The designer offers options instead. Not asked.' },
  ],
};
export const HEARD_TEXT = 'Ask only when the answer would change the idea’s type, double its scope or flip its privacy. By default kind and tier aren’t asked: unsaid means personal · tier 2, and “what I heard” says which.';

// who runs at each depth: all = full, some = light, no = skipped; cols are COMBOS
export const TEAM_ROWS = [
  { k: 'research', label: 'Research scout', sub: 'web search' },
  { k: 'reuse', label: 'Reuse scout', sub: 'repo, memory, vault' },
  { k: 'architect', label: 'Architect', sub: 'or the editor, lightly' },
  { k: 'designer', label: 'Designers', sub: '2 at tier 2, 3 at tier 1' },
  { k: 'sceptic', label: 'Sceptic', sub: 'fresh context' },
];
export const TEAM_CELLS = {
  research: row('no', 'no', 'some', 'some', 'some', 'all'),
  reuse: row('all', 'all', 'all', 'all', 'all', 'all'),
  architect: row('no', 'some', 'all', 'no', 'some', 'all'),
  designer: row('no', 'all', 'all', 'no', 'all', 'all'),
  sceptic: row('no', 'all', 'all', 'no', 'all', 'all'),
};

export const TEAM_WAVES = [
  { label: 'Scout', sub: 'in parallel', members: [{ id: 'research', tok: 70 }, { id: 'reuse', tok: 45, small: true }] },
  { label: 'Draw', sub: 'in parallel', members: [{ id: 'architect', tok: 60 }, { id: 'designer', tok: 65, label: 'Designer · A' }, { id: 'designer', tok: 65, label: 'Designer · B' }, { id: 'designer', tok: 65, label: 'Designer · C' }] },
  { label: 'Write', sub: 'editor', editor: 'Merges, judges, writes plan.json', tok: 120 },
  { label: 'Doubt', sub: 'fresh context', members: [{ id: 'sceptic', tok: 35, small: true }] },
  { label: 'Ship', sub: 'editor', editor: 'Fixes, checks, shoots, publishes', tok: 50 },
];

export const TEAM_SPEC = [
  { id: 'research', ret: 'Competitors, prices and hosting costs, with sources', earn: 'Keeps slow, wide web search out of the editor', brief: 'What I heard + kind + tier + the questions only the web can answer', returns: 'Competitors, prices, hosting costs, each with its source link', earns: 'Web search is slow and wide; it would flood the editor’s context', skip: 'Personal tiers 3 and 2. Business tier 3 checks feasibility only: no prices, no competitors' },
  { id: 'reuse', ret: 'What you already have that fits, with paths', earn: 'Stops plans rebuilding what exists', brief: 'What I heard + pointers to the repo, memory and vault', returns: 'What already exists that fits, with paths: Workers, Supabase, mcp-portal, Blender kit, PixelLab, portal auth', earns: 'Stops plans rebuilding what you already have', skip: 'Never: cheap, and always useful' },
  { id: 'architect', ret: 'Architecture, data flow, cost and the build stages', earn: 'Reads the real code it reuses', brief: 'What I heard + both scouts’ findings + type + tier', returns: 'Architecture, data flow, hosting, monthly cost, build stages sized to a session each (as block data)', earns: 'Reads real code for the reused parts so the cost and the stages are concrete', skip: 'Tier 3: the editor draws a light one' },
  { id: 'designer', ret: 'Key screens in one direction, as HTML', earn: 'Separate briefs give truly different directions', brief: 'What I heard + reuse findings + its direction (one brief each)', returns: 'Key screens as HTML in one direction, plus a one-line pitch', earns: 'Separate briefs give genuinely different directions to pick from', skip: 'Tier 3 (the editor draws two wireframes), and ideas with nothing to look at' },
  { id: 'sceptic', ret: 'Ranked problems, each tied to a chapter', earn: 'The editor can’t see its own gaps', brief: 'Only the drafted plan: the JSON and its screenshots, no reasoning', returns: 'Ranked problems: wrong, missing, infeasible, each tied to a chapter', earns: 'The editor wrote the plan and can’t see its own gaps', skip: 'Tier 3: a quick plan is cheap to redo' },
];

export const CUT = [
  { t: 'Copy editor', d: 'the checker caps words and rejects two text blocks in a row' },
  { t: 'Estimator', d: 'the architect owns milestones, so effort lives with the design that causes it' },
  { t: 'Second sceptic', d: 'one fresh read finds the gaps; two mostly argue about taste' },
  { t: 'A fourth designer', d: 'three directions already span the space; a fourth is mostly noise' },
];

const R = (v) => ({ k: 'Research', v, tone: 'amber' });
const U = (v) => ({ k: 'Reuse', v, tone: 'green' });
const A = (v) => ({ k: 'Architect', v, tone: 'blue' });
const D = (v) => ({ k: 'Designers', v, tone: 'magenta' });
const S = (v) => ({ k: 'Sceptic', v, tone: 'violet' });
const E = (v) => ({ k: 'Editor', v, tone: 'ink' });
export const TOKEN_ROWS = [
  { label: 'Personal · 3', sub: 'quick', parts: [U(20), E(50)] },
  { label: 'Personal · 2', sub: 'the default', parts: [U(30), A(35), D(90), S(20), E(70)] },
  { label: 'Personal · 1', sub: 'deep', parts: [R(30), U(45), A(60), D(190), S(35), E(150)] },
  { label: 'Business · 3', sub: 'quick, no pricing', parts: [R(25), U(30), E(85)] },
  { label: 'Business · 2', sub: 'light market', parts: [R(60), U(35), A(45), D(110), S(25), E(110)] },
  { label: 'Business · 1', sub: 'everything', parts: [R(150), U(45), A(70), D(195), S(45), E(245)] },
  { label: 'Revise pass', sub: 'typical round', parts: [D(55), S(25), E(80)] },
  { label: 'Approve', sub: 'write stage prompts', parts: [E(50)] },
];
export const TOKEN_TEXT = 'Rough guesses in thousands of tokens; a second design direction at tier 2 adds about 50k. On Max 20× a quick business plan is about 5–10% of a five-hour window, a deep one 30–50%.';

export const CHECK_LINES = [
  ['$', 'node tools/idea-lab-plan/check-plan.mjs'],
  ['ok', 'schema idea-lab/plan@1 · proof · business · tier 2 · draft rev A'],
  ['ok', 'glance: 7 lines, every link lands on a chapter'],
  ['ok', '13 chapters in spine order, each opening with a picture'],
  ['ok', 'market + pricing allowed: business, tier 2'],
  ['ok', '3 stages, each with builds and a done check'],
  ['ok', '2 decisions · 2 options each · defaults set'],
  ['ok', 'every chapter signed: 4 agents · asset proof-hero.webp exists'],
  ['!!', 'pricing: channel numbers have no source link'],
  ['', 'proof: 96 checks ok · 1 warning · 0 failed'],
];

export const LOOP = {
  steps: [
    { id: 'pick', label: 'You pick + note', sub: 'on the page', tone: 'pencil' },
    { id: 'ask', label: '“revise plan X”', sub: 'you say it', tone: 'pencil' },
    { id: 'pull', label: 'Pull picks + notes', sub: 'pull.mjs', tone: 'ink' },
    { id: 'route', label: 'Route each note', sub: 'to its chapter’s agent', tone: 'ink' },
    { id: 'rerun', label: 'Re-run only those', sub: 'often one designer', tone: 'blue' },
    { id: 'rev', label: 'Rev B · revised', sub: 'a changelog per note', tone: 'green' },
  ],
  exit: [
    { label: '“approve plan X”', sub: 'every decision settled', tone: 'pencil' },
    { label: 'Freeze + stages', sub: 'picks → a prompt per stage', tone: 'ink' },
  ],
  centre: { label: 'as many rounds as you like', sub: 'rev A → B → C…' },
};
export const LOOP_TEXT = 'Each revision lists what changed and which note caused it. Deepening a tier or switching to business is a revision too: only the missing chapters get drawn. Approval freezes it; later changes mean a new revision.';

/* ── 08 · the section ────────────────────────────────────────────────────── */
// made-up sample ideas for the site mock-ups (chapter 02)
export const GALLERY = [
  { slug: 'proof', title: 'Proof', line: 'Pre-orders for one bakery', kt: 'Business · 2', life: 'planned', status: 'draft · rev A', hero: 'proof' },
  { slug: 'tide-tables', title: 'Tide Tables', line: 'A dive-day planner', kt: 'Personal · 1', life: 'planned', status: 'approved · rev C', hero: 'tide' },
  { slug: 'kiln-log', title: 'Kiln Log', line: 'A pottery firing diary', kt: 'Personal · 2', life: 'building', status: 'stage 2 of 3', hero: 'kiln' },
  { slug: 'garden-bed', title: 'Garden Bed', line: 'A raised-bed build', kt: 'Personal · 3', life: 'shelved', status: 'rev A', hero: 'garden' },
];
export const INBOX = [
  { id: 'i1', text: 'night market stall finder, map of what’s open tonight and what each stall has', kt: 'Business · 3', at: '9:42 pm', state: 'waiting' },
  { id: 'i2', text: 'kiln log again but for glaze recipes?', kt: 'Personal · ?', at: 'yesterday', state: 'waiting' },
  { id: 'i3', text: 'bakery pre-orders, order tonight grab it warm', kt: 'Business · 2', at: 'Mon', state: 'planned', slug: 'proof' },
];

/* ── 09 · build path ─────────────────────────────────────────────────────── */
export const MILESTONE_KEY = [
  { tone: 'blue', label: 'build' },
  { tone: 'amber', label: 'spike first', spike: true },
  { tone: 'green', label: 'only if picked' },
  { tone: 'pencil', label: 'your first real idea' },
];

export const MILESTONES = [
  { id: 'M0', label: 'New repo + Worker', d: 'ideas-lab, the subdomain, the password, the kit copied in', len: 1.5, tone: 'blue', check: true },
  { id: 'M1', label: 'Schema + renderer + checker', d: 'spike 1: this page as data', len: 1.5, tone: 'amber', spike: true, check: true },
  { id: 'M2', label: 'Storage + API', d: 'D1 tables, R2, /api', len: 1, tone: 'blue' },
  { id: 'M3', label: 'Capture + inbox', d: '/new and /inbox, phone first', len: 1, tone: 'blue', check: true },
  { id: 'M4', label: 'The site, in your look', d: 'home, ideas, a plan; picks saved', len: 1, tone: 'blue', check: true },
  { id: 'M5', label: 'Export PDF + video prompt', d: 'print mode, NotebookLM prompt', len: 0.5, tone: 'blue', check: true },
  { id: 'M6', label: 'The skill, pulling the inbox', d: 'spike 2: the bakery at B·3 + B·2', len: 1.5, tone: 'amber', spike: true, check: true },
  { id: 'M7', label: 'Revise, deepen, approve', d: 'stage prompts + handovers', len: 1, tone: 'blue', check: true },
  { id: 'M8', label: 'First real idea', d: 'jotted on your phone, start to finish', len: 0.5, tone: 'pencil', check: true },
];
export const BUILD_TEXT = 'Nine milestones, about ten sessions, grouped into five stages. Each stage is one Claude Code session with its own prompt below; the two spikes come early, so if the format can’t hold a real plan we find out first.';

// this page's own build, in the stage format every plan will use; the prompt
// for each comes from build-prompt.md (shared part + that stage's section)
export const BUILD_STAGES = [
  { n: 1, title: 'The new site', ms: 'M0–M1', len: '3 sessions', builds: ['The ideas-lab repo, Worker and password', 'The kit, schema, renderer and checker', 'This page, redrawn from its own JSON'], done: 'This page opens on the subdomain from JSON and passes the checker' },
  { n: 2, title: 'Capture + inbox', ms: 'M2–M3', len: '2 sessions', builds: ['D1 + R2 behind /api', '/new: type or dictate, kind, tier, photos', '/inbox: waiting, pulled, planned'], done: 'An idea typed on your phone shows in the inbox on the PC' },
  { n: 3, title: 'Plans on the site', ms: 'M4–M5', len: '1.5 sessions', builds: ['Home, ideas and a plan, in your picked look', 'Picks saved through the API', 'Export PDF + the video prompt'], done: 'A plan opens at /ideas/<slug>, a pick survives a reload, the PDF prints' },
  { n: 4, title: 'The skill', ms: 'M6–M7', len: '2.5 sessions', builds: ['“plan my new ideas” pulls the inbox', 'Intake → team → publish, per kind × tier', 'Revise, deepen, approve → stage prompts'], done: 'The bakery, jotted on a phone, planned at B·3 and B·2 and approved' },
  { n: 5, title: 'First real idea', ms: 'M8', len: '0.5 session', builds: ['Your idea, jotted while out', 'Planned, picked, approved'], done: 'Your idea is approved and its stage 1 is running' },
];
export const LEDGER_TEXT = 'Every open decision on this page, as you’ve left it. Copy a stage prompt and your picks go with it; untouched ones use the recommended default.';

/* ── 10 · specimen ───────────────────────────────────────────────────────── */
export const SPECIMEN_TEXT = 'A made-up idea, planned as business · tier 2: drawn by the prototype renderer from plain data, checked by the prototype checker. Its two design directions are a pick too, saved separately from this page’s.';

/* ── the open decisions (drawn with the picker) ──────────────────────────── */
export const DECISIONS = [
  {
    id: 'look',
    chapter: 'site',
    q: 'Which look for the site?',
    rec: 'a',
    hint: 'e.g. A, with C’s faders on the home page',
    options: [
      { id: 'a', label: 'Typed report', line: 'One centred typed column; pictures as numbered plates.', art: 'look-a' },
      { id: 'b', label: 'Wide margin', line: 'Notes, captions and small diagrams in a margin beside the text.', art: 'look-b' },
      { id: 'c', label: 'Instrument', line: 'Faders, a meter and a waveform; phones lying on the paper.', art: 'look-c' },
    ],
  },
  {
    id: 'layout',
    chapter: 'site',
    q: 'What does the home page lead with?',
    rec: 'a',
    hint: 'e.g. A on the phone, B on the PC',
    options: [
      { id: 'a', label: 'Capture first', line: 'The New idea field leads, with the inbox and your ideas under it.', art: 'lay-capture' },
      { id: 'b', label: 'List first', line: 'Every idea in one list, newest first, with its status. New idea is a line at the top.', art: 'lay-list' },
      { id: 'c', label: 'Console', line: 'New idea on the left, a fader for each idea on the right.', art: 'lay-console' },
    ],
  },
  {
    id: 'auth',
    chapter: 'site',
    q: 'How do you sign in?',
    rec: 'a',
    hint: 'e.g. A, and remember the phone for 90 days',
    options: [
      { id: 'a', label: 'A site password', line: 'Like Dreams: one password, remembered on each device. The skill uses it too.', art: 'auth-pass' },
      { id: 'b', label: 'Cloudflare Access', line: 'An emailed code, nothing to build. The skill needs a separate service token.', art: 'auth-access' },
      { id: 'c', label: 'The portal’s login', line: 'One login everywhere, but the new site leans on the portal again.', art: 'auth-portal' },
    ],
  },
  {
    id: 'migrate',
    chapter: 'site',
    q: 'What happens to the four existing plan pages?',
    rec: 'a',
    hint: 'e.g. convert Second Breath once the format settles',
    options: [
      { id: 'a', label: 'Stay in the portal', line: 'Untouched where they are. Only new ideas go to the new site.', art: 'mig-stay' },
      { id: 'b', label: 'Rebuild all four', line: 'One home for every plan, but four rebuilds of plans already built from.', art: 'mig-all' },
      { id: 'c', label: 'Convert one as a test', line: 'Second Breath is unbuilt: a real plan to prove the format on.', art: 'mig-one' },
    ],
  },
  {
    id: 'capture',
    chapter: 'capture',
    q: 'How do ideas get in from your phone?',
    rec: 'a',
    hint: 'e.g. A, plus a home-screen icon',
    options: [
      { id: 'a', label: 'The site’s /new page', line: 'Type, or dictate with the keyboard mic. Saved to the inbox in one tap.', art: 'cap-page' },
      { id: 'b', label: 'Plus a voice recording', line: 'Talk for minutes; the audio waits in R2 and the PC transcribes it.', art: 'cap-voice' },
      { id: 'c', label: 'Plus the Claude app', line: 'A write-only save_idea tool, so a chat on the phone can drop one in.', art: 'cap-app' },
    ],
  },
  {
    id: 'pull',
    chapter: 'capture',
    q: 'What does “plan my new ideas” pull?',
    rec: 'a',
    hint: 'e.g. A, but show me the whole list first',
    options: [
      { id: 'a', label: 'The newest, one at a time', line: 'Plans one, leaves the rest waiting. Say it again for the next.', art: 'pull-one' },
      { id: 'b', label: 'Every waiting idea', line: 'One after another in one session. Fast, but a big token bill.', art: 'pull-all' },
      { id: 'c', label: 'Lists them, I choose', line: 'Shows the inbox and asks which. One more step every time.', art: 'pull-pick' },
    ],
  },
  {
    id: 'defaults',
    chapter: 'format',
    q: 'When you don’t say the kind or the tier?',
    rec: 'a',
    hint: 'e.g. A, but always ask the tier for business ideas',
    options: [
      { id: 'a', label: 'Personal · tier 2', line: 'A fixed default, named in “what I heard”. Say otherwise and it changes.', art: 'def-fixed' },
      { id: 'b', label: 'Ask every time', line: 'One question up front: which kind, which tier. Never wrong, always one more step.', art: 'def-ask' },
      { id: 'c', label: 'Guess from the idea', line: 'Money talk means business; small means tier 3. Clever, but guesses can surprise you.', art: 'def-guess' },
    ],
  },
  {
    id: 'designCount',
    chapter: 'format',
    q: 'How many design options does a plan give you?',
    rec: 'a',
    hint: 'e.g. A, but three directions whenever it’s a game',
    options: [
      { id: 'a', label: 'By tier: 2 · 2 · 3', line: 'Two wireframes at tier 3, two directions at tier 2, three at tier 1.', art: 'des-tier' },
      { id: 'b', label: 'Always two directions', line: 'Even quick plans get real looks. Tier 3 costs about 40k more.', art: 'des-two' },
      { id: 'c', label: 'Three, every time', line: 'The widest choice, but a quick plan stops being quick.', art: 'des-three' },
    ],
  },
  {
    id: 'stageSize',
    chapter: 'reading',
    q: 'How big is a stage?',
    rec: 'a',
    hint: 'e.g. A, but let tier 3 plans have a single stage',
    options: [
      { id: 'a', label: 'Big: a session each', line: '3–5 stages a plan. Each ends with something you can open and a handover.', art: 'stage-big' },
      { id: 'b', label: 'One prompt, stages inside', line: 'As the rev A plan had it. One paste, but one very long session.', art: 'stage-one' },
      { id: 'c', label: 'Small: a milestone each', line: 'Tight, easy to check, but many more prompts to paste.', art: 'stage-small' },
    ],
  },
  {
    id: 'pdf',
    chapter: 'reading',
    q: 'What goes in the exported PDF?',
    rec: 'a',
    hint: 'e.g. A, plus the unpicked options as an appendix',
    options: [
      { id: 'a', label: 'The plan as picked', line: 'Glance first, then every chapter with only your picks. Diagrams as stills.', art: 'pdf-picked' },
      { id: 'b', label: 'Everything', line: 'Every option of every decision. Complete, but the video talks about roads not taken.', art: 'pdf-all' },
      { id: 'c', label: 'A short brief', line: 'The glance, the pictures and the stages. Two or three pages.', art: 'pdf-brief' },
    ],
  },
  {
    id: 'renders',
    chapter: 'kit',
    q: 'How are pictures made for each type of idea?',
    rec: 'a',
    hint: 'e.g. Blender heroes for games only',
    options: [
      { id: 'a', label: 'A default per type', line: 'As drawn in the table above: screens for apps, Blender for physical, PixelLab for pixel games.', art: 'renders-type' },
      { id: 'b', label: 'HTML and SVG only', line: 'Fastest and the same everywhere, but physical ideas get no real picture.', art: 'renders-html' },
      { id: 'c', label: 'Per type, plus a Blender hero', line: 'Every plan opens on a real render. Adds about 20 minutes a plan.', art: 'renders-hero' },
    ],
  },
  {
    id: 'storage',
    chapter: 'privacy',
    q: 'Where do plans live?',
    rec: 'c',
    hint: 'e.g. go with C, but keep the made-up specimens in the repo',
    options: [
      {
        id: 'a', label: 'Source in a private repo', line: 'Feels private, but the site’s bundle serves every plan to anyone who loads it.', art: 'store-repo',
        crit: [{ k: 'Private', tone: 'no', v: 'no' }, { k: 'Skill writes it', tone: 'maybe', v: 'as code' }, { k: 'Picks reach Claude', tone: 'no', v: 'no' }, { k: 'Per new plan', tone: 'maybe', v: 'commit + deploy' }],
      },
      {
        id: 'b', label: 'Data in Supabase', line: 'Reuse the portal’s project. Private, but ties the new site back to the portal.', art: 'store-supa',
        crit: [{ k: 'Private', tone: 'go', v: 'yes' }, { k: 'Skill writes it', tone: 'go', v: 'checked JSON' }, { k: 'Picks reach Claude', tone: 'go', v: 'same API' }, { k: 'Separate site', tone: 'no', v: 'no' }],
      },
      {
        id: 'c', label: 'Data in D1 + R2', line: 'Plans as JSON behind the site’s own Worker and password. Nothing shared.', art: 'store-data',
        crit: [{ k: 'Private', tone: 'go', v: 'yes' }, { k: 'Skill writes it', tone: 'go', v: 'checked JSON' }, { k: 'Picks reach Claude', tone: 'go', v: 'same API' }, { k: 'Separate site', tone: 'go', v: 'yes' }],
      },
    ],
  },
  {
    id: 'skillHome',
    chapter: 'skill',
    q: 'Where does the skill live?',
    rec: 'c',
    hint: 'e.g. both, I start chats in other folders',
    options: [
      { id: 'a', label: 'In the ideas-lab repo', line: 'Versioned with the schema and checker, but only works from that folder.', art: 'home-repo' },
      { id: 'b', label: 'User level', line: '~/.claude/skills: works from any folder, but drifts from the schema.', art: 'home-user' },
      { id: 'c', label: 'Both', line: 'A user-level stub that works from any terminal and hands over to the repo skill.', art: 'home-both' },
    ],
  },
];
