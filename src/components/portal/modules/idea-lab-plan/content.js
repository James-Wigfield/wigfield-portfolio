/* ============================================================================
   IDEA LAB · PLAN — every word on the page except the build prompt
   (build-prompt.md). Australian English. Text blocks ≤ 40 words, never two
   in a row (tools/idea-lab-plan/page-check.mjs counts them on the page).
   ========================================================================== */

export const PLAN_ID = 'idea-lab-plan';

export const META = {
  title: 'Idea Lab',
  kicker: 'Personal · a plan for planning · not built yet',
  standfirst: 'Say the idea out loud. Get back a drawn plan you can pick from, mark up and send round again. Only the plan you approve becomes a build prompt.',
  status: 'draft',
  rev: 'A',
  date: '1 Dec 2026',
};

export const CHAPTERS = [
  { id: 'idea', n: '00', short: 'The idea' },
  { id: 'workflow', n: '01', short: 'Workflow' },
  { id: 'format', n: '02', short: 'Plan format' },
  { id: 'kit', n: '03', short: 'Visual kit' },
  { id: 'data', n: '04', short: 'Data shape' },
  { id: 'privacy', n: '05', short: 'Privacy' },
  { id: 'skill', n: '06', short: 'The skill' },
  { id: 'section', n: '07', short: 'The section' },
  { id: 'build', n: '08', short: 'Build path' },
  { id: 'specimen', n: '09', short: 'Specimen' },
];

/* ── 00 · the idea in one picture ────────────────────────────────────────── */
export const HERO_VERDICT = {
  call: 'spikes',
  label: 'Go, after 2 spikes',
  dials: [
    { k: 'Effort', v: 0.52, val: '8 sessions', scale: ['S', 'M', 'L', 'XL'] },
    { k: 'Cost', v: 0.03, val: '≈ $0 extra', scale: ['$0', '$10', '$50', '$200'] },
    { k: 'Risk', v: 0.45, val: 'Medium', scale: ['low', 'med', 'high'] },
    { k: 'Unknowns', v: 0.5, val: '3', scale: ['0', '2', '4', '6+'] },
  ],
  spikes: [
    { t: 'Can the format hold a real plan?', d: 'Convert this page into plan data and draw it with the renderer. Whatever won’t fit shows the schema’s gaps.', r: 'M1' },
    { t: 'What does a plan really cost?', d: 'Run the full team on the made-up bakery idea. Measure tokens and minutes against the estimates in chapter 06.', r: 'M4' },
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
    { id: 'heard', lane: 'editor', col: 1, label: 'What I heard', sub: '≤ 3 questions' },
    { id: 'scout', lane: 'team', col: 2, label: 'Investigate', sub: 'two scouts' },
    { id: 'verdict', lane: 'editor', col: 3, label: 'Feasibility', sub: 'go · spike · shelve' },
    { id: 'draw', lane: 'team', col: 4, label: 'Draw it', sub: 'screens, diagrams' },
    { id: 'doubt', lane: 'team', col: 5, label: 'Sceptic', sub: 'fresh eyes' },
    { id: 'publish', lane: 'portal', col: 6, label: 'Plan up', sub: 'draft · rev A' },
    { id: 'pick', lane: 'james', col: 7, label: 'Pick + notes', sub: 'on the page' },
    { id: 'revise', lane: 'editor', col: 8, label: 'Revise', sub: 'only what changed' },
    { id: 'approve', lane: 'james', col: 9, label: 'Approve', sub: '“approve it”' },
    { id: 'prompt', lane: 'portal', col: 10, label: 'Build prompt', sub: 'from your picks' },
    { id: 'build', lane: 'editor', col: 11, label: 'Build', sub: 'fresh session' },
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

export const WORKFLOW_TEXT = 'Today one session writes a one-off page, final when it lands. Next: a small team drafts it, you mark it up, it goes round as often as you like, and only the approved plan becomes a prompt.';

export const YOU_DO = [
  { t: 'Talk', d: 'One voice note, any order, half-formed.' },
  { t: 'Answer', d: 'At most three questions, or none.' },
  { t: 'Pick', d: 'Options drawn side by side; tap one.' },
  { t: 'Note', d: 'A margin note on anything.' },
  { t: 'Approve', d: 'Two words. The prompt follows.' },
];

/* ── 02 · plan format ────────────────────────────────────────────────────── */
export const SPINE = [
  { k: 'idea', label: 'The idea in one picture', pic: 'render or hero drawing' },
  { k: 'problem', label: 'Problem, and who it’s for', pic: 'a day strip' },
  { k: 'feasibility', label: 'Feasibility verdict', pic: 'dials + spikes' },
  { k: 'looks', label: 'What it looks like', pic: 'screens or renders' },
  { k: 'works', label: 'How it works', pic: 'architecture' },
  { k: 'map', label: 'Pages and features', pic: 'sitemap + flow' },
  { k: 'hosting', label: 'Hosting and cost', pic: 'monthly cost bars' },
  { k: 'market', label: 'Market, pricing, channels', pic: '2 × 2 map + tiers' },
  { k: 'build', label: 'The build path', pic: 'milestone timeline' },
  { k: 'decisions', label: 'Decisions for you', pic: 'decision pickers' },
  { k: 'prompt', label: 'The build prompt', pic: 'locked until approved' },
];

export const TYPES = [
  { k: 'app', label: 'App / site' },
  { k: 'game', label: 'Game' },
  { k: 'biz', label: 'Business' },
  { k: 'phys', label: 'Physical / personal' },
  { k: 'res', label: 'Research' },
];

// all = always, some = adapted (a different picture), no = skipped
export const SPINE_CELLS = {
  idea: { app: 'all', game: 'all', biz: 'all', phys: 'all', res: 'all' },
  problem: { app: 'all', game: 'some', biz: 'all', phys: 'all', res: 'some' },
  feasibility: { app: 'all', game: 'all', biz: 'all', phys: 'all', res: 'all' },
  looks: { app: 'all', game: 'some', biz: 'some', phys: 'some', res: 'no' },
  works: { app: 'all', game: 'some', biz: 'some', phys: 'some', res: 'some' },
  map: { app: 'all', game: 'some', biz: 'some', phys: 'no', res: 'no' },
  hosting: { app: 'all', game: 'some', biz: 'all', phys: 'no', res: 'some' },
  market: { app: 'no', game: 'no', biz: 'all', phys: 'no', res: 'no' },
  build: { app: 'all', game: 'all', biz: 'all', phys: 'all', res: 'all' },
  decisions: { app: 'all', game: 'all', biz: 'all', phys: 'all', res: 'all' },
  prompt: { app: 'all', game: 'all', biz: 'all', phys: 'some', res: 'some' },
};

export const FORMAT_TEXT = 'Eleven chapters, always in this order, each opening with its picture. The type of idea decides which chapters appear and what their picture is. A plan never carries layout, only data.';

export const ADAPT = [
  { k: 'app', label: 'App / site', looks: 'Key screens in device frames', works: 'Worker, data, outside services' },
  { k: 'game', label: 'Game', looks: 'Key frame, HUD paintover, sprite sheet', works: 'The game loop and its states' },
  { k: 'biz', label: 'Business', looks: 'The product’s hero screen', works: 'How money and orders move' },
  { k: 'phys', label: 'Physical / personal', looks: 'Blender renders, a dimensioned drawing', works: 'Parts, steps and tools' },
  { k: 'res', label: 'Research', looks: 'The figure you expect to get', works: 'Method as a pipeline' },
];

export const RULES = [
  { t: 'Picture first', d: 'every chapter opens with a drawing, render or screen' },
  { t: '40 words', d: 'the most any text block may hold, and never two in a row' },
  { t: 'Options, drawn', d: 'every big decision is 2–3 options side by side with a default' },
  { t: 'Signed', d: 'every chapter names the agent that drew it' },
  { t: 'No layout in the data', d: 'plans are JSON; the renderer owns the look' },
];

/* ── 03 · visual kit ─────────────────────────────────────────────────────── */
export const KIT_TEXT = 'Everything a plan can show, drawn by twenty components. Each sample above is the real component at small size, so what you see there is what a plan will look like.';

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
  svg: { app: 'all', game: 'all', biz: 'all', phys: 'all', res: 'default' },
  html: { app: 'default', game: 'some', biz: 'default', phys: 'no', res: 'no' },
  edge: { app: 'all', game: 'some', biz: 'all', phys: 'no', res: 'no' },
  blender: { app: 'some', game: 'default', biz: 'some', phys: 'default', res: 'no' },
  pixellab: { app: 'no', game: 'some', biz: 'no', phys: 'no', res: 'no' },
};
export const RENDER_TEXT = 'Screens are HTML the designer writes, shot by headless Edge for the plan and kept live behind “open”. Renders come from Blender; PixelLab only when the game is pixel art.';

export const PIPE = [
  { t: 'HTML mock', d: 'designer writes the screen' },
  { t: 'Headless Edge', d: 'shot at 3× on this PC' },
  { t: 'Blender', d: 'the shot becomes a screen texture' },
  { t: 'Cycles still', d: 'graded to WebP for the plan' },
];

/* ── 04 · data shape ─────────────────────────────────────────────────────── */
export const ENTITIES = [
  { id: 'idea', label: 'Idea', tone: 'ink', col: 0, row: 0, note: 'one per idea', fields: ['slug · title · type', 'life: captured | planned | building | shelved', 'hero → Asset · updated_at'] },
  { id: 'rev', label: 'Revision', tone: 'blue', col: 1, row: 0, note: 'A, B, C…', fields: ['rev · status: draft | revised | approved', 'written_by session · at', 'changelog: “because you said…”'] },
  { id: 'chapter', label: 'Chapter', tone: 'blue', col: 2, row: 0, fields: ['kind (from the spine) · title', 'by → agent id', 'blocks: [{ type, …data }]'] },
  { id: 'decision', label: 'Decision', tone: 'pencil', col: 1, row: 1, fields: ['q · why · rec (default option)', 'options: [{ id, label, line, art }]', 'locked when approved'] },
  { id: 'feedback', label: 'Feedback', tone: 'pencil', col: 0, row: 1, note: 'from your browser', fields: ['decision → pick · note', 'chapter → note', 'against rev · at'] },
  { id: 'run', label: 'Agent run', tone: 'violet', col: 2, row: 1, fields: ['agent · brief (hash) · tokens', 'returned → chapters', 'rev it ran for'] },
  { id: 'asset', label: 'Asset', tone: 'green', col: 0, row: 2, note: 'in R2', fields: ['kind: render | screen | shot', 'path · width · made_by tool', 'html (screens stay live)'] },
  { id: 'prompt', label: 'Build prompt', tone: 'ink', col: 1, row: 2, fields: ['from rev (approved only)', 'text · picks it used', 'build session → status'] },
];
export const RELS = [
  { from: 'idea', to: 'rev', card: '1:n', label: 'has' },
  { from: 'rev', to: 'chapter', card: '1:n', label: 'holds' },
  { from: 'rev', to: 'decision', card: '1:n', label: 'asks', off: -30 },
  { from: 'decision', to: 'feedback', card: '1:n', label: 'picks' },
  { from: 'chapter', to: 'run', card: 'n:1', label: 'drawn by' },
  { from: 'idea', to: 'asset', card: '1:n', label: 'owns', off: -40 },
  { from: 'decision', to: 'prompt', card: 'n:1', label: 'feeds' },
];
export const SCHEMA_ORDER = ['idea', 'rev', 'chapter', 'run', 'decision', 'feedback', 'prompt', 'asset'];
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

/* ── 05 · privacy ────────────────────────────────────────────────────────── */
export const PRIVACY_TEXT = 'The repo and the site’s bundle are public. A business idea committed as source is published the moment it’s pushed. Keep the renderer public and the plans as data behind the portal password.';
export const PUBLIC_SIDE = ['The renderer and the visual kit', 'The plan schema and the checker', 'The skill’s instructions', 'This page and its made-up bakery'];
export const PRIVATE_SIDE = ['Idea text and voice transcripts', 'Plan data, renders and screens', 'Your picks and notes', 'Build prompts'];

/* ── 06 · the skill ──────────────────────────────────────────────────────── */
export const SKILL = {
  name: 'idea-lab',
  triggers: ['“new idea”', '“plan this idea”', '“revise plan <slug>”', '“approve plan <slug>”', '“shelve <slug>”', '“expand my captured ideas”'],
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
    { id: 's1', lane: 'editor', col: 1, label: 'What I heard', sub: '0–3 questions' },
    { id: 's2', lane: 'team', col: 2, label: 'Scouts', sub: 'parallel' },
    { id: 's3', lane: 'editor', col: 3, label: 'Verdict', sub: 'or stop here' },
    { id: 's4', lane: 'team', col: 4, label: 'Architect, designers', sub: 'parallel' },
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
    { k: 'Type', v: 'Business (other bakeries), so the market chapter is in.' },
  ],
  questions: [
    { q: 'Pay when they reserve, or at pickup?', why: 'Splits the architecture. Asked.' },
    { q: 'One bakery first, or many from day one?', why: 'Doubles the scope. Asked.' },
    { q: 'Which colours?', why: 'The designer offers options instead. Not asked.' },
  ],
};
export const HEARD_TEXT = 'Ask only when the answer would change the idea’s type, double its scope, or flip its privacy. Anything else gets a sensible default, written down as a decision you can override.';

export const TEAM_WAVES = [
  { label: 'Scout', sub: 'in parallel', members: [{ id: 'research', tok: 70 }, { id: 'reuse', tok: 45, small: true }] },
  { label: 'Draw', sub: 'in parallel', members: [{ id: 'architect', tok: 60 }, { id: 'designer', tok: 65, label: 'Designer · A' }, { id: 'designer', tok: 65, label: 'Designer · B' }] },
  { label: 'Write', sub: 'editor', editor: 'Merges, judges, writes plan.json', tok: 120 },
  { label: 'Doubt', sub: 'fresh context', members: [{ id: 'sceptic', tok: 35, small: true }] },
  { label: 'Ship', sub: 'editor', editor: 'Fixes, checks, shoots, publishes', tok: 50 },
];

export const TEAM_SPEC = [
  { id: 'research', ret: 'Competitors, prices and hosting costs, with sources', earn: 'Keeps slow, wide web search out of the editor', brief: 'What I heard + type + the questions only the web can answer', returns: 'Competitors, prices, hosting costs, each with its source link', earns: 'Web search is slow and wide; it would flood the editor’s context', skip: 'No market and nothing to price' },
  { id: 'reuse', ret: 'What you already have that fits, with paths', earn: 'Stops plans rebuilding what exists', brief: 'What I heard + pointers to the repo, memory and vault', returns: 'What already exists that fits, with paths: Workers, Supabase, mcp-portal, Blender kit, PixelLab, portal auth', earns: 'Stops plans rebuilding what you already have', skip: 'Never: cheap, and always useful' },
  { id: 'architect', ret: 'Architecture, data flow, cost and milestones', earn: 'Reads the real code it reuses', brief: 'What I heard + both scouts’ findings + the type', returns: 'Architecture, data flow, hosting, monthly cost, milestones (as block data)', earns: 'Reads real code for the reused parts so the cost and the build path are concrete', skip: 'Small ideas: the editor draws a light one' },
  { id: 'designer', ret: 'Key screens in one direction, as HTML', earn: 'Separate briefs give truly different directions', brief: 'What I heard + reuse findings + its direction (one brief each)', returns: 'Key screens as HTML in one direction, plus a one-line pitch', earns: 'Separate briefs give genuinely different directions to pick from', skip: 'Nothing to look at (research, some personal ideas)' },
  { id: 'sceptic', ret: 'Ranked problems, each tied to a chapter', earn: 'The editor can’t see its own gaps', brief: 'Only the drafted plan: the JSON and its screenshots, no reasoning', returns: 'Ranked problems: wrong, missing, infeasible, each tied to a chapter', earns: 'The editor wrote the plan and can’t see its own gaps', skip: 'Never' },
];

export const CUT = [
  { t: 'Copy editor', d: 'the checker caps words and rejects two text blocks in a row' },
  { t: 'Estimator', d: 'the architect owns milestones, so effort lives with the design that causes it' },
  { t: 'Second sceptic', d: 'one fresh read finds the gaps; two mostly argue about taste' },
  { t: 'Third designer, always', d: 'only for look-led ideas, when you ask for it' },
];

export const TOKEN_ROWS = [
  { label: 'Full plan', sub: 'app, game, business', parts: [{ k: 'Research', v: 70, tone: 'amber' }, { k: 'Reuse', v: 45, tone: 'green' }, { k: 'Architect', v: 60, tone: 'blue' }, { k: 'Designers', v: 130, tone: 'magenta' }, { k: 'Sceptic', v: 35, tone: 'violet' }, { k: 'Editor', v: 170, tone: 'ink' }] },
  { label: 'Small idea', sub: 'personal, physical', parts: [{ k: 'Reuse', v: 35, tone: 'green' }, { k: 'Sceptic', v: 25, tone: 'violet' }, { k: 'Editor', v: 110, tone: 'ink' }] },
  { label: 'Revise pass', sub: 'typical round', parts: [{ k: 'Designers', v: 55, tone: 'magenta' }, { k: 'Sceptic', v: 25, tone: 'violet' }, { k: 'Editor', v: 80, tone: 'ink' }] },
  { label: 'Approve', sub: 'write the prompt', parts: [{ k: 'Editor', v: 40, tone: 'ink' }] },
];
export const TOKEN_TEXT = 'Estimates in thousands of tokens, to be replaced by the real numbers from the first three plans. A small idea skips the research scout, the architect and the designers.';

export const CHECK_LINES = [
  ['$', 'node tools/idea-lab-plan/check-plan.mjs'],
  ['ok', 'schema idea-lab/plan@1 · proof · business · draft rev A'],
  ['ok', '11 chapters in spine order, each opening with a picture'],
  ['ok', 'text blocks ≤ 40 words (longest 25), none back to back'],
  ['ok', '2 decisions · 2 options each · defaults set'],
  ['ok', 'every chapter signed: 4 agents'],
  ['ok', 'asset proof-hero.webp exists'],
  ['!!', 'market: channel numbers have no source link'],
  ['', 'proof: 68 checks ok · 1 warning · 0 failed'],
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
    { label: 'Freeze + prompt', sub: 'picks → build prompt', tone: 'ink' },
  ],
  centre: { label: 'as many rounds as you like', sub: 'rev A → B → C…' },
};
export const LOOP_TEXT = 'Each revision lists what changed and which note caused it. Approval freezes the plan: changing it afterwards means a new revision, and the prompt is written again from it.';

/* ── 07 · the section ────────────────────────────────────────────────────── */
export const GALLERY = [
  { slug: 'proof', title: 'Proof', line: 'Pre-orders for one bakery', life: 'planned', status: 'draft · rev A', hero: 'proof' },
  { slug: 'tide-tables', title: 'Tide Tables', line: 'A dive-day planner', life: 'planned', status: 'approved · rev C', hero: 'tide' },
  { slug: 'kiln-log', title: 'Kiln Log', line: 'A pottery firing diary', life: 'building', status: 'rev B', hero: 'kiln' },
  { slug: 'night-market', title: 'Night Market', line: 'A stall-finder map', life: 'captured', status: 'voice note', hero: 'market' },
  { slug: 'garden-bed', title: 'Garden Bed', line: 'A raised-bed build', life: 'shelved', status: 'rev A', hero: 'garden' },
];
export const SECTION_TEXT = 'One sidebar section with one page: a gallery of every idea, newest first, each with its hero and where it’s up to. A plan opens at /portal/ideas/<slug>, so a new idea never needs a code change.';
export const ROUTES = {
  root: { label: 'Portal sidebar', sub: 'new section' },
  groups: [
    { label: 'Drawing Board', tone: 'pencil', pages: [{ id: 'ideas', label: 'Ideas', sub: '/portal/ideas', step: 1 }, { id: 'plan', label: 'A plan', sub: '/portal/ideas/<slug>', step: 2 }, { id: 'framework', label: 'This plan', sub: '/portal/idea-lab-plan' }] },
    { label: 'Older plan pages', tone: 'later', pages: [{ id: 'mr', label: 'Memory Rooms · Plan' }, { id: 'dr', label: 'Dream Rooms · Plan' }, { id: 'hh', label: 'Second Breath · Plan' }, { id: 'ss', label: 'Specta Selecta · Next' }] },
  ],
};

/* ── 08 · build path ─────────────────────────────────────────────────────── */
export const MILESTONE_KEY = [
  { tone: 'blue', label: 'build' },
  { tone: 'amber', label: 'spike first', spike: true },
  { tone: 'green', label: 'only if picked' },
  { tone: 'pencil', label: 'your first real idea' },
];

export const MILESTONES = [
  { id: 'M0', label: 'Lift the kit', d: 'this page’s kit → a shared folder', len: 1, tone: 'blue', check: true },
  { id: 'M1', label: 'Schema + renderer + checker', d: 'spike 1: this page as data', len: 1.5, tone: 'amber', spike: true, check: true },
  { id: 'M2', label: 'Storage behind the Worker', d: '/api/ideas, tables, R2 bucket', len: 1, tone: 'blue' },
  { id: 'M3', label: 'Section + gallery + plan route', d: 'picks saved to the API', len: 1, tone: 'blue', check: true },
  { id: 'M4', label: 'The skill: intake → publish', d: 'spike 2: the bakery, end to end', len: 1.5, tone: 'amber', spike: true, check: true },
  { id: 'M5', label: 'Revise + approve', d: 'rev B, freeze, prompt', len: 1, tone: 'blue', check: true },
  { id: 'M6', label: 'Quick capture', d: 'save_idea on mcp-portal (if picked)', len: 0.5, tone: 'green' },
  { id: 'M7', label: 'First real idea', d: 'yours, start to finish', len: 0.5, tone: 'pencil', check: true },
];
export const BUILD_TEXT = 'Eight milestones, about eight sessions. Each ends with something you can open and check, and the two spikes come early, so if the format can’t hold a real plan we find out first.';
export const LEDGER_TEXT = 'Every open decision on this page, as you’ve left it. Copy the prompt and your picks go with it; untouched ones use the recommended default.';

/* ── 09 · specimen ───────────────────────────────────────────────────────── */
export const SPECIMEN_TEXT = 'A made-up idea, planned in the new format: drawn by the prototype renderer from plain data, checked by the prototype checker. Pick its options too; they’re saved separately from this page’s.';

/* ── the open decisions (drawn with the picker) ──────────────────────────── */
export const DECISIONS = [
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
