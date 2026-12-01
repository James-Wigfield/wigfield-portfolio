/* ============================================================================
   IDEA LAB · PLAN — the prototype plan checker (what tools/idea-lab/check.mjs
   becomes in M1). Checks a plan written as data against the format's rules.
     node tools/idea-lab-plan/check-plan.mjs            (checks the specimen)
   Rules: schema basics · every chapter opens with a picture · text blocks
   ≤ 40 words, never two in a row · chapters in spine order · chapters
   allowed for the plan's kind × tier (potential/market/pricing business
   only; market/pricing tier 2 or 1) · a glance whose links all land · every
   stage has a done check · decisions have 2–3 options + a default · the
   "looks" chapter offers designs to pick from (2 at tiers 3 and 2, 3 at
   tier 1) · every chapter signed by a known agent · every asset exists.
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MOD = path.resolve(HERE, '../../src/components/portal/modules/idea-lab-plan');
const { PROOF } = await import(pathToFileURL(path.join(MOD, 'specimen/proof.js')).href);
const { SPINE, BUSINESS_ONLY: BIZ, TIER2_UP } = await import(pathToFileURL(path.join(MOD, 'content.js')).href);
const { AGENTS } = await import(pathToFileURL(path.join(MOD, 'kit/agents.js')).href);

const TYPES = ['app', 'game', 'physical', 'research'];
const KINDS = ['personal', 'business'];
const STATUS = ['draft', 'revised', 'approved'];
const VISUAL = new Set(['render', 'screen', 'wireframe', 'day', 'feasibility', 'decision', 'arch', 'tree', 'bars', 'map2x2', 'pricing', 'timeline', 'matrix', 'roster', 'schema', 'status', 'stages', 'locked']);
const KNOWN = new Set([...VISUAL, 'text', 'prompt']);
const BUSINESS_ONLY = new Set(BIZ);
const words = (s) => String(s ?? '').split(/\s+/).filter(Boolean).length;

const plan = PROOF;
const out = [];
let fails = 0;
let warns = 0;
const ok = (cond, msg, warnOnly = false) => {
  if (cond) out.push(['ok', msg]);
  else if (warnOnly) { warns += 1; out.push(['!!', msg]); }
  else { fails += 1; out.push(['FAIL', msg]); }
};

// schema basics
ok(plan.schema === 'idea-lab/plan@1', `schema ${plan.schema}`);
ok(typeof plan.slug === 'string' && /^[a-z0-9-]+$/.test(plan.slug), `slug "${plan.slug}"`);
ok(TYPES.includes(plan.type), `type ${plan.type}`);
ok(KINDS.includes(plan.kind) && [1, 2, 3].includes(plan.tier), `kind · tier: ${plan.kind} · ${plan.tier}`);
ok(Array.isArray(plan.glance) && plan.glance.length >= 5 && plan.glance.length <= 8, `glance: ${plan.glance?.length} lines (5–8)`);
for (const g of plan.glance || []) {
  ok(plan.chapters.some((c) => c.id === g.to), `glance "${g.k}" links to a real chapter (${g.to})`);
  ok(words(g.v) <= 25, `glance "${g.k}" ≤ 25 words (${words(g.v)})`);
}
ok(Array.isArray(plan.stages) && plan.stages.length >= 1 && plan.stages.every((s) => s.done && s.builds?.length), `${plan.stages?.length} stages, each with builds and a done check`);
ok(STATUS.includes(plan.status) && /^[A-Z]$/.test(plan.rev), `status ${plan.status} · rev ${plan.rev}`);
ok(Array.isArray(plan.revisions) && plan.revisions.some((r) => r.rev === plan.rev), 'the current rev is in the revision history');
ok(Array.isArray(plan.chapters) && plan.chapters.length > 0, `${plan.chapters.length} chapters`);

// chapters
const order = SPINE.map((s) => s.k);
let lastIdx = -1;
let inOrder = true;
let longest = 0;
let decisions = 0;
const signers = new Set();
for (const c of plan.chapters) {
  const idx = order.indexOf(c.kind);
  ok(idx >= 0, `chapter ${c.id}: kind "${c.kind}" is on the spine`);
  if (idx < lastIdx) inOrder = false;
  lastIdx = Math.max(lastIdx, idx);
  ok(Boolean(AGENTS[c.by]), `chapter ${c.id}: signed by a known agent (${c.by})`);
  signers.add(c.by);
  if (BUSINESS_ONLY.has(c.kind)) ok(plan.kind === 'business', `chapter ${c.id}: business chapter on a ${plan.kind} plan`);
  if (TIER2_UP.includes(c.kind)) ok(plan.tier <= 2, `chapter ${c.id}: market and pricing start at tier 2 (this plan is tier ${plan.tier})`);
  ok(c.blocks.length > 0 && VISUAL.has(c.blocks[0].type), `chapter ${c.id}: opens with a picture (${c.blocks[0]?.type})`);
  c.blocks.forEach((b, i) => {
    ok(KNOWN.has(b.type), `chapter ${c.id}: block ${i} type "${b.type}" is known`);
    const t = b.type === 'text' ? b.text : b.type === 'locked' ? b.text : null;
    if (t) {
      longest = Math.max(longest, words(t));
      ok(words(t) <= 40, `chapter ${c.id}: text block ${i} ≤ 40 words (${words(t)})`);
    }
    if (b.type === 'text' && c.blocks[i - 1]?.type === 'text') ok(false, `chapter ${c.id}: two text blocks in a row at ${i}`);
    if (b.type === 'decision') {
      decisions += 1;
      const d = b.d;
      ok(d.options.length >= 2 && d.options.length <= 3, `decision ${d.id}: ${d.options.length} options`);
      ok(d.options.some((o) => o.id === d.rec), `decision ${d.id}: default "${d.rec}" is an option`);
      ok(d.options.every((o) => words(o.line) <= 20), `decision ${d.id}: every option line ≤ 20 words`);
    }
    if (b.type === 'render') {
      const file = path.join(MOD, 'specimen', `${b.asset}.webp`);
      ok(fs.existsSync(file), `asset ${b.asset}.webp exists`);
    }
    if (b.type === 'bars' && c.kind === 'pricing') ok(false, `chapter ${c.id}: channel numbers have no source link (made-up specimen)`, true);
  });
}
ok(inOrder, 'chapters follow the spine order');
const looks = plan.chapters.find((c) => c.kind === 'looks');
const want = plan.tier === 1 ? 3 : 2;
const designs = looks?.blocks.find((b) => b.type === 'decision')?.d.options.length || 0;
ok(Boolean(looks) && designs >= want, `design options: ${designs} to pick from (tier ${plan.tier} needs ${want})`);
out.push(['ok', `text blocks ≤ 40 words (longest ${longest}) · ${decisions} decisions · ${signers.size} agents signed`]);

for (const [k, m] of out.filter(([k]) => k !== 'ok' || process.env.VERBOSE)) console.log(`${k.padEnd(4)} ${m}`);
console.log(`\n${plan.slug}: ${out.filter(([k]) => k === 'ok').length} checks ok · ${warns} warning${warns === 1 ? '' : 's'} · ${fails} failed`);
process.exit(fails ? 1 : 0);
