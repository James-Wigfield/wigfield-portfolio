/* ============================================================================
   IDEA LAB · PLAN — every word on the page except the build prompt
   (build-prompt.md). Australian English. Text blocks ≤ 40 words, never two
   in a row (tools/idea-lab-plan/page-check.mjs counts them on the page).
   ========================================================================== */

export const PLAN_ID = 'idea-lab-plan';

export const META = {
  title: 'Idea Lab',
  kicker: 'Personal · a plan for planning · not built yet',
  standfirst: 'Say the idea out loud, plus personal or business and how deep. Get back a drawn plan you can skim in a minute, pick from and mark up. Only the plan you approve becomes staged build prompts.',
  status: 'revised',
  rev: 'B',
  date: '1 Dec 2026',
};

export const CHAPTERS = [
  { id: 'idea', n: '00', short: 'The idea' },
  { id: 'workflow', n: '01', short: 'Workflow' },
  { id: 'format', n: '02', short: 'Kind + depth' },
  { id: 'reading', n: '03', short: 'Reading a plan' },
  { id: 'kit', n: '04', short: 'Visual kit' },
  { id: 'data', n: '05', short: 'Data shape' },
  { id: 'privacy', n: '06', short: 'Privacy' },
  { id: 'skill', n: '07', short: 'The skill' },
  { id: 'section', n: '08', short: 'The section' },
  { id: 'build', n: '09', short: 'Build path' },
  { id: 'specimen', n: '10', short: 'Specimen' },
];

/* ── at a glance: this page's own, in the format every plan will open with ── */
export const GLANCE = [
  { k: 'What', v: 'Speak an idea; a small team draws a plan you skim, pick from and approve. Approval turns it into staged build prompts.', to: 'workflow' },
  { k: 'Two settings', v: 'Personal or business, and tier 3 quick, 2 standard or 1 deep. Unsaid means personal · tier 2.', to: 'format' },
  { k: 'Every plan', v: 'Opens with a one-screen glance, an Export PDF button and a video-overview prompt. Detail sits underneath.', to: 'reading' },
  { k: 'Build', v: 'A few big stages: one Claude Code session and one prompt each, ending in a handover note.', to: 'reading' },
  { k: 'Cost', v: 'About 60k tokens for a quick personal plan, up to about 750k for a deep business one.', to: 'skill' },
  { k: 'Verdict', v: 'Go after 2 spikes. About 9 sessions in 4 stages, on the Worker, Supabase and R2 you already pay for.', to: 'build' },
  { k: 'For you', v: '9 open decisions, each with a default. Untouched ones use the default.', to: 'build' },
];

/* ── 00 · the idea in one picture ────────────────────────────────────────── */
export const HERO_VERDICT = {
  call: 'spikes',
  label: 'Go, after 2 spikes',
  dials: [
    { k: 'Effort', v: 0.55, val: '9 sessions', scale: ['S', 'M', 'L', 'XL'] },
    { k: 'Cost', v: 0.03, val: '≈ $0 extra', scale: ['$0', '$10', '$50', '$200'] },
    { k: 'Risk', v: 0.45, val: 'Medium', scale: ['low', 'med', 'high'] },
    { k: 'Unknowns', v: 0.5, val: '3', scale: ['0', '2', '4', '6+'] },
  ],
  spikes: [
    { t: 'Can the format hold a real plan?', d: 'Convert this page into plan data and draw it with the renderer. Whatever won’t fit shows the schema’s gaps.', r: 'M1' },
    { t: 'What does a plan really cost?', d: 'Plan the made-up bakery at business tier 3 and tier 2, plus one personal tier 3. Measure tokens and minutes against chapter 07’s estimates.', r: 'M5' },
  ],
};
export const HERO_TEXT = 'Runs on the Worker, Supabase and R2 you already pay for. The risk is the renderer meeting an idea it can’t draw; the first spike tests exactly that.';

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
    { id: 'portal', label: 'Portal page', tone: 'green' },
  ],
  steps: [
    { id: 'dump', lane: 'james', col: 0, label: 'Dictate the idea', sub: 'rambling is fine' },
    { id: 'heard', lane: 'editor', col: 1, label: 'What I heard', sub: 'kind · tier · ≤ 3 Qs' },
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

export const WORKFLOW_TEXT = 'Today one session writes a one-off page, final when it lands. Next: a team sized to the tier drafts it, you mark it up, it goes round as often as you like, and only the approved plan becomes prompts.';

export const YOU_DO = [
  { t: 'Talk', d: 'One voice note. Say business or personal, and a tier.' },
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
// the six plans, light → deep; tok = rough thousands of tokens (chapter 07)
export const COMBOS = [
  { k: 'p3', kind: 'personal', tier: 3, short: 'P · 3', tok: 60, team: ['reuse'], gets: 'The glance, one wireframe, a rough architecture, 2–3 stages.' },
  { k: 'p2', kind: 'personal', tier: 2, short: 'P · 2', tok: 200, team: ['reuse', 'architect', 'designer', 'sceptic'], gets: 'Plus key screens in one direction, diagrams and decisions.', def: true },
  { k: 'p1', kind: 'personal', tier: 1, short: 'P · 1', tok: 450, team: ['research', 'reuse', 'architect', 'designer', 'sceptic'], gets: 'Plus 2–3 design directions, full architecture and cost, detailed stages.' },
  { k: 'b3', kind: 'business', tier: 3, short: 'B · 3', tok: 130, team: ['research', 'reuse'], gets: 'The glance, feasibility, what could be built and its potential. No pricing, no competitors.' },
  { k: 'b2', kind: 'business', tier: 2, short: 'B · 2', tok: 330, team: ['research', 'reuse', 'architect', 'designer', 'sceptic'], gets: 'Plus a light competitor scan and a pricing sketch.' },
  { k: 'b1', kind: 'business', tier: 1, short: 'B · 1', tok: 750, team: ['research', 'reuse', 'architect', 'designer', 'sceptic'], gets: 'Plus full market research, pricing tiers, channels and a cost model.' },
];

export const SPINE = [
  { k: 'glance', label: 'At a glance', pic: 'one screen, a link per line' },
  { k: 'idea', label: 'The idea in one picture', pic: 'render or hero drawing' },
  { k: 'problem', label: 'Problem, and who it’s for', pic: 'a day strip' },
  { k: 'feasibility', label: 'Feasibility verdict', pic: 'dials + spikes' },
  { k: 'looks', label: 'What it looks like', pic: 'wireframes, screens, renders' },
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
  looks: row('some', 'all', 'all', 'some', 'all', 'all'),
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

/* ── 04 · visual kit ─────────────────────────────────────────────────────── */
export const KIT_TEXT = 'Everything a plan can show, drawn by twenty components, each live at small size. The glance, stage cards and export bar from chapter 03 join the kit in M1.';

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
export const RENDER_TEXT = 'Screens are HTML the designer writes, shot by headless Edge and kept live behind “open”. Renders come from Blender; PixelLab only for pixel-art games. Tier 3 plans use kit SVG and a single wireframe.';

export const PIPE = [
  { t: 'HTML mock', d: 'designer writes the screen' },
  { t: 'Headless Edge', d: 'shot at 3× on this PC' },
  { t: 'Blender', d: 'the shot becomes a screen texture' },
  { t: 'Cycles still', d: 'graded to WebP for the plan' },
];

/* ── 05 · data shape ─────────────────────────────────────────────────────── */
export const ENTITIES = [
  { id: 'idea', label: 'Idea', tone: 'ink', col: 0, row: 0, note: 'one per idea', fields: ['slug · title · type', 'kind · tier · for: own | <project>', 'life: captured | planned | building | shelved'] },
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
    { id: 'api', tier: 'edge', slot: 0, label: '/api/ideas/:slug', sub: 'portal password', kind: 'svc', tone: 'blue' },
    { id: 'db', tier: 'store', slot: 0, label: 'idea_feedback', sub: 'Supabase row per pick', kind: 'store', tone: 'green' },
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
export const PRIVACY_TEXT = 'The repo and the site’s bundle are public. A business idea committed as source is published the moment it’s pushed. Keep the renderer public and the plans as data behind the portal password.';
export const PUBLIC_SIDE = ['The renderer and the visual kit', 'The plan schema and the checker', 'The skill’s instructions', 'This page and its made-up bakery'];
export const PRIVATE_SIDE = ['Idea text and voice transcripts', 'Plan data, renders and screens', 'Your picks and notes', 'Stage prompts and handovers'];

/* ── 07 · the skill ──────────────────────────────────────────────────────── */
export const SKILL = {
  name: 'idea-lab',
  triggers: ['“new idea”', '“new business idea, tier 1”', '“quick personal idea”', '“revise plan <slug>”', '“deepen <slug> to tier 1”', '“make <slug> a business plan”', '“approve plan <slug>”', '“stage <n> of <slug> done”', '“shelve <slug>”', '“expand my captured ideas”'],
};

export const PIPELINE = {
  lanes: [
    { id: 'james', label: 'You', tone: 'pencil' },
    { id: 'editor', label: 'Editor', tone: 'ink' },
    { id: 'team', label: 'Team', tone: 'blue' },
    { id: 'tools', label: 'Scripts', tone: 'green' },
  ],
  steps: [
    { id: 's0', lane: 'james', col: 0, label: 'Invoke + dictate', sub: '/idea-lab' },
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
  { k: 'designer', label: 'Designers', sub: '1 at tier 2, 2–3 at tier 1' },
  { k: 'sceptic', label: 'Sceptic', sub: 'fresh context' },
];
export const TEAM_CELLS = {
  research: row('no', 'no', 'some', 'some', 'some', 'all'),
  reuse: row('all', 'all', 'all', 'all', 'all', 'all'),
  architect: row('no', 'some', 'all', 'no', 'some', 'all'),
  designer: row('no', 'some', 'all', 'no', 'some', 'all'),
  sceptic: row('no', 'all', 'all', 'no', 'all', 'all'),
};

export const TEAM_WAVES = [
  { label: 'Scout', sub: 'in parallel', members: [{ id: 'research', tok: 70 }, { id: 'reuse', tok: 45, small: true }] },
  { label: 'Draw', sub: 'in parallel', members: [{ id: 'architect', tok: 60 }, { id: 'designer', tok: 65, label: 'Designer · A' }, { id: 'designer', tok: 65, label: 'Designer · B' }] },
  { label: 'Write', sub: 'editor', editor: 'Merges, judges, writes plan.json', tok: 120 },
  { label: 'Doubt', sub: 'fresh context', members: [{ id: 'sceptic', tok: 35, small: true }] },
  { label: 'Ship', sub: 'editor', editor: 'Fixes, checks, shoots, publishes', tok: 50 },
];

export const TEAM_SPEC = [
  { id: 'research', ret: 'Competitors, prices and hosting costs, with sources', earn: 'Keeps slow, wide web search out of the editor', brief: 'What I heard + kind + tier + the questions only the web can answer', returns: 'Competitors, prices, hosting costs, each with its source link', earns: 'Web search is slow and wide; it would flood the editor’s context', skip: 'Personal tiers 3 and 2. Business tier 3 checks feasibility only: no prices, no competitors' },
  { id: 'reuse', ret: 'What you already have that fits, with paths', earn: 'Stops plans rebuilding what exists', brief: 'What I heard + pointers to the repo, memory and vault', returns: 'What already exists that fits, with paths: Workers, Supabase, mcp-portal, Blender kit, PixelLab, portal auth', earns: 'Stops plans rebuilding what you already have', skip: 'Never: cheap, and always useful' },
  { id: 'architect', ret: 'Architecture, data flow, cost and the build stages', earn: 'Reads the real code it reuses', brief: 'What I heard + both scouts’ findings + type + tier', returns: 'Architecture, data flow, hosting, monthly cost, build stages sized to a session each (as block data)', earns: 'Reads real code for the reused parts so the cost and the stages are concrete', skip: 'Tier 3: the editor draws a light one' },
  { id: 'designer', ret: 'Key screens in one direction, as HTML', earn: 'Separate briefs give truly different directions', brief: 'What I heard + reuse findings + its direction (one brief each)', returns: 'Key screens as HTML in one direction, plus a one-line pitch', earns: 'Separate briefs give genuinely different directions to pick from', skip: 'Tier 3 (the editor draws one wireframe), and ideas with nothing to look at' },
  { id: 'sceptic', ret: 'Ranked problems, each tied to a chapter', earn: 'The editor can’t see its own gaps', brief: 'Only the drafted plan: the JSON and its screenshots, no reasoning', returns: 'Ranked problems: wrong, missing, infeasible, each tied to a chapter', earns: 'The editor wrote the plan and can’t see its own gaps', skip: 'Tier 3: a quick plan is cheap to redo' },
];

export const CUT = [
  { t: 'Copy editor', d: 'the checker caps words and rejects two text blocks in a row' },
  { t: 'Estimator', d: 'the architect owns milestones, so effort lives with the design that causes it' },
  { t: 'Second sceptic', d: 'one fresh read finds the gaps; two mostly argue about taste' },
  { t: 'Third designer, always', d: 'only for look-led ideas, when you ask for it' },
];

const R = (v) => ({ k: 'Research', v, tone: 'amber' });
const U = (v) => ({ k: 'Reuse', v, tone: 'green' });
const A = (v) => ({ k: 'Architect', v, tone: 'blue' });
const D = (v) => ({ k: 'Designers', v, tone: 'magenta' });
const S = (v) => ({ k: 'Sceptic', v, tone: 'violet' });
const E = (v) => ({ k: 'Editor', v, tone: 'ink' });
export const TOKEN_ROWS = [
  { label: 'Personal · 3', sub: 'quick', parts: [U(20), E(40)] },
  { label: 'Personal · 2', sub: 'the default', parts: [U(30), A(35), D(45), S(20), E(70)] },
  { label: 'Personal · 1', sub: 'deep', parts: [R(30), U(45), A(60), D(130), S(35), E(150)] },
  { label: 'Business · 3', sub: 'quick, no pricing', parts: [R(25), U(30), E(75)] },
  { label: 'Business · 2', sub: 'light market', parts: [R(60), U(35), A(45), D(55), S(25), E(110)] },
  { label: 'Business · 1', sub: 'everything', parts: [R(150), U(45), A(70), D(195), S(45), E(245)] },
  { label: 'Revise pass', sub: 'typical round', parts: [D(55), S(25), E(80)] },
  { label: 'Approve', sub: 'write stage prompts', parts: [E(50)] },
];
export const TOKEN_TEXT = 'Rough guesses in thousands of tokens. On Max 20× that is about 5–10% of a five-hour window for a quick business plan and 30–50% for a deep one. Spike 2 measures the real numbers.';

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
export const GALLERY = [
  { slug: 'proof', title: 'Proof', line: 'Pre-orders for one bakery', kt: 'Business · 2', life: 'planned', status: 'draft · rev A', hero: 'proof' },
  { slug: 'tide-tables', title: 'Tide Tables', line: 'A dive-day planner', kt: 'Personal · 1', life: 'planned', status: 'approved · rev C', hero: 'tide' },
  { slug: 'kiln-log', title: 'Kiln Log', line: 'A pottery firing diary', kt: 'Personal · 2', life: 'building', status: 'stage 2 of 3', hero: 'kiln' },
  { slug: 'night-market', title: 'Night Market', line: 'A stall-finder map', kt: 'Business · ?', life: 'captured', status: 'voice note', hero: 'market' },
  { slug: 'garden-bed', title: 'Garden Bed', line: 'A raised-bed build', kt: 'Personal · 3', life: 'shelved', status: 'rev A', hero: 'garden' },
];
export const SECTION_TEXT = 'One sidebar section with one page: a gallery of every idea, newest first, each with its hero and where it’s up to. A plan opens at /portal/ideas/<slug>, so a new idea never needs a code change.';
export const ROUTES = {
  root: { label: 'Portal sidebar', sub: 'new section' },
  groups: [
    { label: 'Drawing Board', tone: 'pencil', pages: [{ id: 'ideas', label: 'Ideas', sub: '/portal/ideas', step: 1 }, { id: 'plan', label: 'A plan', sub: '/portal/ideas/<slug>', step: 2 }, { id: 'framework', label: 'This plan', sub: '/portal/idea-lab-plan' }] },
    { label: 'Older plan pages', tone: 'later', pages: [{ id: 'mr', label: 'Memory Rooms · Plan' }, { id: 'dr', label: 'Dream Rooms · Plan' }, { id: 'hh', label: 'Second Breath · Plan' }, { id: 'ss', label: 'Specta Selecta · Next' }] },
  ],
};

/* ── 09 · build path ─────────────────────────────────────────────────────── */
export const MILESTONE_KEY = [
  { tone: 'blue', label: 'build' },
  { tone: 'amber', label: 'spike first', spike: true },
  { tone: 'green', label: 'only if picked' },
  { tone: 'pencil', label: 'your first real idea' },
];

export const MILESTONES = [
  { id: 'M0', label: 'Lift the kit', d: 'this page’s kit → a shared folder', len: 1, tone: 'blue', check: true },
  { id: 'M1', label: 'Schema + renderer + checker', d: 'spike 1: kind, tier, glance, stages', len: 1.5, tone: 'amber', spike: true, check: true },
  { id: 'M2', label: 'Storage behind the Worker', d: '/api/ideas, tables, R2 bucket', len: 1, tone: 'blue' },
  { id: 'M3', label: 'Section + gallery + plan route', d: 'picks saved to the API', len: 1, tone: 'blue', check: true },
  { id: 'M4', label: 'Export PDF + video prompt', d: 'print mode, NotebookLM prompt', len: 0.5, tone: 'blue', check: true },
  { id: 'M5', label: 'The skill, by kind × tier', d: 'spike 2: the bakery at B·3 + B·2', len: 1.5, tone: 'amber', spike: true, check: true },
  { id: 'M6', label: 'Revise, deepen, approve', d: 'stage prompts + handovers', len: 1, tone: 'blue', check: true },
  { id: 'M7', label: 'Quick capture', d: 'save_idea on mcp-portal (if picked)', len: 0.5, tone: 'green' },
  { id: 'M8', label: 'First real idea', d: 'yours, start to finish', len: 0.5, tone: 'pencil', check: true },
];
export const BUILD_TEXT = 'Nine milestones, about nine sessions, grouped into four stages. Each stage is one Claude Code session with its own prompt below; the two spikes come early, so if the format can’t hold a real plan we find out first.';

// this page's own build, in the stage format every plan will use; the prompt
// for each comes from build-prompt.md (shared part + that stage's section)
export const BUILD_STAGES = [
  { n: 1, title: 'Foundations', ms: 'M0–M1', len: '2.5 sessions', builds: ['The kit lifted to a shared folder', 'Plan schema with kind, tier, glance and stages', 'The real renderer + checker'], done: 'This page, redrawn from its own JSON, passes the checker' },
  { n: 2, title: 'Plans go live', ms: 'M2–M4', len: '2.5 sessions', builds: ['/api/ideas behind the portal password', 'The new section, gallery and plan route', 'Export PDF + the video-prompt dropdown'], done: 'A plan opens at /portal/ideas/<slug>, a pick survives a reload, the PDF prints' },
  { n: 3, title: 'The skill', ms: 'M5–M6', len: '2.5 sessions', builds: ['/idea-lab: intake → team → publish, per kind × tier', 'Revise, deepen and approve', 'Stage prompts + handovers'], done: 'The bakery planned at B·3 and B·2, revised once, approved into stages' },
  { n: 4, title: 'First real idea', ms: 'M7–M8', len: '1 session', builds: ['save_idea quick capture (if picked)', 'Your first real idea, start to finish'], done: 'Your idea is approved and its stage 1 is running' },
];
export const LEDGER_TEXT = 'Every open decision on this page, as you’ve left it. Copy a stage prompt and your picks go with it; untouched ones use the recommended default.';

/* ── 10 · specimen ───────────────────────────────────────────────────────── */
export const SPECIMEN_TEXT = 'A made-up idea, planned as business · tier 2: drawn by the prototype renderer from plain data, checked by the prototype checker. Pick its options too; they’re saved separately from this page’s.';

/* ── the open decisions (drawn with the picker) ──────────────────────────── */
export const DECISIONS = [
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
    hint: 'e.g. go with C, but keep non-business plans in the repo',
    options: [
      {
        id: 'a', label: 'Commit as source', line: 'As today. Simple, but every idea is public the moment it’s pushed.', art: 'store-repo',
        crit: [{ k: 'Private', tone: 'no', v: 'no' }, { k: 'Skill writes it', tone: 'maybe', v: 'as code' }, { k: 'Picks reach Claude', tone: 'no', v: 'no' }, { k: 'Per new plan', tone: 'maybe', v: 'commit + deploy' }],
      },
      {
        id: 'b', label: 'Private bundle per plan', line: 'Like Specta Selecta · Next. Private, but each plan is code to build.', art: 'store-bundle',
        crit: [{ k: 'Private', tone: 'go', v: 'yes' }, { k: 'Skill writes it', tone: 'no', v: 'a JS build' }, { k: 'Picks reach Claude', tone: 'maybe', v: 'needs an API' }, { k: 'Per new plan', tone: 'maybe', v: 'build + upload' }],
      },
      {
        id: 'c', label: 'Public renderer, private data', line: 'Plans as JSON and assets behind the Worker and the portal password.', art: 'store-data',
        crit: [{ k: 'Private', tone: 'go', v: 'yes' }, { k: 'Skill writes it', tone: 'go', v: 'checked JSON' }, { k: 'Picks reach Claude', tone: 'go', v: 'same API' }, { k: 'Per new plan', tone: 'go', v: 'one write' }],
      },
    ],
  },
  {
    id: 'capture',
    chapter: 'skill',
    q: 'A quick capture from your phone?',
    rec: 'a',
    hint: 'e.g. yes, but only from the Claude app',
    options: [
      { id: 'a', label: 'Yes: save_idea, write-only', line: 'Dictate in the Claude app; it lands as “captured”. The PC session expands it later.', art: 'cap-yes' },
      { id: 'b', label: 'No: ideas start at the PC', line: 'Nothing new to build. Ideas wait until you’re at Claude Code.', art: 'cap-no' },
      { id: 'c', label: 'Phone drafts the plan', line: 'Plans from anywhere, but no team, no checks, no screenshots. Not recommended.', art: 'cap-full' },
    ],
  },
  {
    id: 'skillHome',
    chapter: 'skill',
    q: 'Where does the skill live?',
    rec: 'a',
    hint: 'e.g. both, I start chats in other folders',
    options: [
      { id: 'a', label: 'In this repo', line: '.claude/skills/idea-lab, versioned with the schema and checker it depends on.', art: 'home-repo' },
      { id: 'b', label: 'User level', line: '~/.claude/skills: works from any folder, but drifts from the schema.', art: 'home-user' },
      { id: 'c', label: 'Both', line: 'A short user-level stub that hands over to the repo skill.', art: 'home-both' },
    ],
  },
  {
    id: 'name',
    chapter: 'section',
    q: 'What is the section called?',
    rec: 'b',
    hint: 'or suggest your own',
    options: [
      { id: 'a', label: 'Idea Lab', line: 'The working name. Ideas get tested here, not just stored.', art: 'name-lab' },
      { id: 'b', label: 'Drawing Board', line: 'Says what it holds: ideas drawn up, not built yet. Fits the sheet look.', art: 'name-board' },
      { id: 'c', label: 'Proving Ground', line: 'Ideas earn their build here. Sounds like testing finished things.', art: 'name-ground' },
      { id: 'd', label: 'Blueprints', line: 'Clear, but promises more certainty than a first draft has.', art: 'name-blue' },
    ],
  },
  {
    id: 'migrate',
    chapter: 'section',
    q: 'What happens to the four existing plan pages?',
    rec: 'a',
    hint: 'e.g. convert Second Breath once the format settles',
    options: [
      { id: 'a', label: 'Stay where they are', line: 'Listed in the gallery as older-format plans, linking to their pages.', art: 'mig-stay' },
      { id: 'b', label: 'Rebuild all four', line: 'One look everywhere, but four rebuilds of plans already built from.', art: 'mig-all' },
      { id: 'c', label: 'Convert one as a test', line: 'Second Breath is unbuilt: a real plan to prove the format on.', art: 'mig-one' },
    ],
  },
];
