# Build Idea Lab: a standard way to turn a spoken idea into a visual plan

You're a fresh Claude Code session in `C:\Users\james\Documents\personal-projects\wigfield-portfolio`. Following CLAUDE.md, start by checking the vault's project note (`C:\Users\james\Documents\james-claude-brain\01-Active-Projects\wigfield-portfolio-management-portal.md`).

This prompt was written from the plan page at `/portal/idea-lab-plan` (source: `src/components/portal/modules/idea-lab-plan/`). James's picks on that page are appended at the end of this prompt. **Where a pick differs from a default written below, the pick wins.**

## How to run

- Work milestone by milestone (M0 → M7). Finish each one, run its checks, commit it on `main` with a `portal: …` or `idea-lab: …` message, then go on.
- Stage only your own files: the working tree may hold unrelated changes.
- Don't push or deploy. Don't create cloud resources (R2 buckets, Supabase tables, secrets). Write the SQL and the `wrangler.jsonc` binding, test locally, and list the exact commands for James in the final report.
- When something is unclear, make the sensible call, write it down in `tools/idea-lab/DECISIONS.md` (numbered, one line of why each) and keep going.
- Design rules from James's memory apply everywhere: no coloured rounded left-border callout boxes and no filled pills (tone = a labelled dot on ruled layouts); familiar layouts with an original look; visual first, never walls of text; code blocks look like VS Code.

## What already exists (read it first)

- `src/components/portal/modules/idea-lab-plan/kit/`: the seed of the visual kit. One component per file: `Base.jsx` (Chapter, Fig, Text, Dot, AgentMark, TitleBlock, Ruled), `Flow`, `Arch`, `Tree`, `Schema`, `Bars`, `Timeline`, `Map2x2`, `Matrix`, `DayStrip`, `Gauge` (Feasibility + Dial), `Decision` (+ `DecisionLedger`), `Roster`, `Status` (Stamp, StatusTrack, Revisions), `Device` (Phone, Browser, Tablet), `PromptBlock`, `PlanRenderer` (prototype), plus `motion.js` (GSAP ScrollTrigger build-ups), `useWidth.js`, `picks.js` (localStorage store), `agents.js`, `svg.js`.
- `specimen/proof.js`: a made-up plan in the proposed format (`idea-lab/plan@1`). It is the first fixture.
- `tools/idea-lab-plan/check-plan.mjs`: the prototype checker. `page-check.mjs`: the headless page check (puppeteer-core + local Edge, mock `portal_auth` seeded).
- The CSS look lives in `idea-lab-plan.css` (`.ilp-*`, role colour tokens per theme: jade, coral, arcade).
- Patterns to copy: `workers/papers.js` (password-gated routes via `requirePortalAuth`), `workers/app.js` `handleApi`, `supabase/papers.sql`, the R2 bindings in `wrangler.jsonc`, `mcp-portal/src/papers.js` (`registerTool`), `.claude/skills/dream-render/SKILL.md` (how a skill in this repo is written), `tools/dream-rooms/pull.mjs` (a script that pulls work for a session).

## The plan in one paragraph

James dictates an idea. The `idea-lab` skill restates it as "what I heard" (0–3 questions), runs a small sub-agent team (research scout ∥ reuse scout → architect ∥ designers → fresh-context sceptic), judges feasibility, writes the plan as JSON, checks it, screenshots it and publishes it as a draft. James picks options and leaves notes on the page. "Revise plan X" re-runs only the agents whose chapters got notes and bumps the revision. "Approve plan X" freezes it and writes the build prompt from his picks. Building starts only after approval.

## M0 · Lift the kit (1 session)

- Move `idea-lab-plan/kit/` to `src/components/portal/idea-lab/kit/` (shared), keep the plan page working by importing from there. Split the kit's CSS out of `idea-lab-plan.css` into `idea-lab/kit/kit.css` (same `.ilp-*` names, so nothing visual changes).
- Add a kit page component list to `idea-lab/kit/README.md`: name, props, one line each.
- Check: the plan page renders unchanged (run `node tools/idea-lab-plan/page-check.mjs` before and after; compare screenshots).

## M1 · Schema + renderer + checker (1.5 sessions, spike 1)

- `src/components/portal/idea-lab/schema/plan.schema.json` for `idea-lab/plan@1`: plan → chapters → blocks; decisions with 2–3 options (4 allowed only for naming) and `rec`; `by` on every chapter; `revisions[]`; `team[]` with tokens; `status` in `draft | revised | approved`; idea `life` in `captured | planned | building | shelved`. Assets referenced by id only.
- Promote `PlanRenderer` to the real renderer: full-page mode (one styled scroll, sticky chapter rail, the look of the plan page) and the compact contact-sheet mode. Blocks: text, render, screen, day, feasibility, decision, arch, tree, bars, map2x2, pricing, timeline, matrix, roster, schema, status, locked, prompt.
- `tools/idea-lab/check.mjs <file|slug>`: schema valid; every chapter's first block is a picture; text blocks ≤ 40 words and never two in a row; every decision has 2–3 options and a `rec`; every chapter signed; every asset exists; business chapters only on business ideas. Exit 1 on any failure; warnings for missing source links on prices.
- **Spike 1:** convert the plan page's own content into `idea-lab/fixtures/idea-lab.json` and render it with the renderer. Record in DECISIONS.md every place the format couldn't hold it, and fix the schema, not the content.

## M2 · Storage behind the Worker (1 session)

Default (decision "Where do plans live?" = public renderer, private data):

- `supabase/ideas.sql`: `ideas` (slug pk, title, type, life, status, rev, hero, plan jsonb, created_at, updated_at) and `idea_feedback` (id, slug, rev, target: decision id or chapter id, pick, note, at). RLS on, no anon access; only the Worker's service key reads and writes.
- R2 bucket `idea-lab` (binding `IDEAS`) for assets: `ideas/<slug>/assets/<id>.webp`, screens as `.html` beside their shots.
- `workers/ideas.js`, wired into `handleApi` in `workers/app.js`, every route behind `requirePortalAuth`:
  - `GET /api/ideas` (gallery rows) · `GET /api/ideas/:slug` (plan + feedback) · `PUT /api/ideas/:slug` (write a plan; `ifUpdatedAt` → 409 on a stale write) · `PATCH /api/ideas/:slug/feedback` (picks and notes from the page) · `GET|PUT /api/ideas/:slug/assets/:id`.
- Nothing about an idea is ever bundled into the site or committed: the renderer fetches plans at runtime, like `specta-selecta-next` fetches its bundle.
- Check: run against `wrangler dev` (not port 8787, it belongs to another project) with a PostgREST stub like the papers work did; a `tools/idea-lab/api-check.mjs` round-trips a plan, a pick and an asset.

## M3 · Section + gallery + plan route (1 session)

- A new sidebar section in `registry.js` `SECTIONS`, named by James's pick (default **Drawing Board**), icon `drafting` (already in `icons.jsx`), blurb "Ideas, planned before they're built". Put it after Personal.
- One module in it, id `ideas`: the gallery at `/portal/ideas` (cards with hero thumbnail, title, one line, status dot: captured, planned + plan status, building, shelved; filters as plain text links) and a plan at `/portal/ideas/<slug>` drawn by the renderer from the API.
- Decision pickers on a plan save through `PATCH /api/ideas/:slug/feedback` (keep the localStorage copy only as an offline draft).
- Move the `idea-lab-plan` module into the new section. Older plan pages: by default they stay where they are and appear in the gallery as "older format" cards linking to their pages.
- Check: `tools/idea-lab/page-check.mjs` (gallery + one plan, jade/coral/arcade × 1440/390, no horizontal scroll, zero console errors, a pick survives a reload through the API).

## M4 · The skill: intake → publish (1.5 sessions, spike 2)

Write `.claude/skills/idea-lab/SKILL.md` (default location: this repo) plus scripts in `tools/idea-lab/`:

1. **Triggers:** "new idea", "plan this idea", "revise plan <slug>", "approve plan <slug>", "shelve <slug>", "expand my captured ideas".
2. **Intake:** restate the transcript as "what I heard" (idea · for · must · not · type). Ask at most 3 questions in one go, and only when the answer changes the idea's type, doubles its scope or flips its privacy. Everything else becomes a decision with a default.
3. **The team** (the editor = the main session writes every brief, merges, judges conflicts, writes the plan):
   - wave 1, in parallel: **research scout** (WebSearch: competitors, prices, hosting costs, each with a source link; skipped when there's no market) and **reuse scout** (repo, memory, vault: what James already has, with paths; never skipped);
   - wave 2, in parallel: **architect** (architecture, data flow, hosting, monthly cost, milestones as block data; small ideas: the editor does a light one) and **one designer per direction** (2 by default, 3 for look-led ideas), each writing key screens as self-contained HTML in its direction;
   - wave 3: the editor writes `plan.json`;
   - wave 4: **sceptic**, fresh context, given only the plan JSON and the screenshots, returns ranked problems tied to chapters.
   - Keep the brief templates in `tools/idea-lab/briefs/*.md`. Record each agent's tokens in `team[]`.
4. **Feasibility verdict:** Go · Go after spikes · Park · No, from the four dials (effort in sessions, monthly cost, risk, unknowns). "No" stops before any drawing.
5. **Visuals:** kit SVG blocks for diagrams; screens = designer HTML shot by headless Edge (`tools/idea-lab/shoot-screens.mjs`, puppeteer-core + local Edge, 3×) with the HTML kept live behind "open"; Blender for physical ideas (reuse the repo's headless Blender kit); PixelLab only for pixel-art games (check `get_balance` first).
6. **Write, check, shoot, publish:** `check.mjs` must pass; `shoot.mjs <slug>` takes 1440 and 390 px shots in a light and the dark theme for the sceptic and for you to look at; `publish.mjs <slug>` PUTs the plan and assets (status draft, rev A).
7. **Vault + memory:** a vault note per idea and a memory pointer, holding the slug, the status and the date only. No idea text in either, and never in commit messages.
- **Spike 2:** run the whole skill on the made-up bakery idea from the plan page (its transcript is in `content.js` → `HEARD`). Measure tokens and minutes per agent; put the real numbers on the plan page's chapter 06 in place of the estimates.

## M5 · Revise + approve (1 session)

- `tools/idea-lab/pull.mjs <slug>` prints the picks and notes since the last revision (`PORTAL_PASSWORD` from env or `.dev.vars`).
- "revise plan X": route each note to the agent that owns its chapter (`by`), re-run only those, update the plan, bump `rev` (A → B), status `revised`, and add a changelog that names the note behind each change.
- "approve plan X": every decision must be picked or explicitly left on its default; freeze the revision (later edits need a new one); write the build prompt from the approved plan and the picks; store it with the plan; status `approved`. When a build session starts from it, set life `building`.

## M6 · Quick capture (0.5 session, if picked)

Default: yes. Add `save_idea` to `mcp-portal` (write-only: it stores the raw transcript as a `captured` idea and returns only an id; it can never list or read ideas, because the MCP is authless). Rate-limit it. "expand my captured ideas" in the skill pulls them through the Worker with the portal password.

## M7 · First real idea (0.5 session)

James runs the skill on a real idea of his. Fix whatever the run shows, update the vault note, and report.

## Done means

- Every milestone's checks pass; `npm run lint` on the touched folders and `npm run build` pass.
- Headless screenshots at 1440 and 390 px in light and dark themes, looked at, fixed, and reviewed once by a fresh-context sub-agent given only the screenshots and the design rules.
- The vault note and a memory pointer are updated.
- A short final report: what was built, the commands James must run (SQL, bucket, secrets, deploy), anything you decided that he might override.
