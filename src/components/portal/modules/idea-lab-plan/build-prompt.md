# Build Idea Lab: a standard way to turn a spoken idea into a visual plan

You're a fresh Claude Code session in `C:\Users\james\Documents\personal-projects\wigfield-portfolio`. Following CLAUDE.md, start by checking the vault's project note (`C:\Users\james\Documents\james-claude-brain\01-Active-Projects\idea-lab.md`).

This prompt was written from the plan page at `/portal/idea-lab-plan` (rev B; source: `src/components/portal/modules/idea-lab-plan/`). The build is cut into **4 stages, one session each**. This prompt covers **one** stage (named below). James's picks on the page are appended at the end. **Where a pick differs from a default written below, the pick wins.**

## How to run

- Work through this stage's milestones in order. Finish each one, run its checks, commit it on `main` with a `portal: …` or `idea-lab: …` message, then go on. Don't start the next stage.
- Stage only your own files: the working tree may hold unrelated changes.
- Don't push or deploy. Don't create cloud resources (R2 buckets, Supabase tables, secrets). Write the SQL and the `wrangler.jsonc` binding, test locally, and list the exact commands for James in the final report.
- When something is unclear, make the sensible call, write it down in `tools/idea-lab/DECISIONS.md` (numbered, one line of why each) and keep going.
- Design rules from James's memory apply everywhere: no coloured rounded left-border callout boxes and no filled pills (tone = a labelled dot on ruled layouts); familiar layouts with an original look; visual first, never walls of text; code blocks look like VS Code.

## What already exists (read it first)

- `src/components/portal/modules/idea-lab-plan/kit/`: the seed of the visual kit. One component per file: `Base.jsx` (Chapter, Fig, Text, Dot, AgentMark, Ruled), `Flow`, `Arch`, `Tree`, `Schema`, `Bars`, `Timeline`, `Map2x2`, `Matrix`, `DayStrip`, `Gauge` (Feasibility + Dial), `Decision` (+ `DecisionLedger`), `Roster`, `Status` (Stamp, StatusTrack, Revisions), `Device` (Phone, Browser, Tablet), `PromptBlock`, `Glance` (the one-screen summary), `Stages` (stage cards with per-stage prompts), `ExportBar` (Export PDF + the video-prompt dropdown, `nlm.js` writes the prompt), `PlanRenderer` (prototype), plus `motion.js`, `useWidth.js`, `picks.js` (localStorage store), `agents.js`, `svg.js`.
- `specimen/proof.js`: a made-up plan (business · tier 2) in the proposed format (`idea-lab/plan@1`). It is the first fixture.
- `tools/idea-lab-plan/check-plan.mjs`: the prototype checker. `page-check.mjs`: the headless page check (puppeteer-core + local Edge, mock `portal_auth` seeded).
- The CSS look lives in `idea-lab-plan.css` (`.ilp-*`, role colour tokens per theme: jade, coral, arcade).
- Print mode to copy for the PDF: `deep-learning/lecture4-study/print.js` (+ `html.dl4s-printing`) and the NotebookLM prompt pattern in `deep-learning/tricky-topics/nlm.js`.
- Patterns to copy: `workers/papers.js` (password-gated routes via `requirePortalAuth`), `workers/app.js` `handleApi`, `supabase/papers.sql`, the R2 bindings in `wrangler.jsonc`, `mcp-portal/src/papers.js` (`registerTool`), `.claude/skills/dream-render/SKILL.md` (how a skill in this repo is written), `tools/dream-rooms/pull.mjs` (a script that pulls work for a session).

## The plan in one paragraph

James dictates an idea and says two things: the **kind** (personal or business) and the **tier** (3 quick, 2 standard, 1 deep); unsaid means personal · tier 2. The `idea-lab` skill restates it as "what I heard", runs a team sized to the tier, judges feasibility, writes the plan as JSON, checks it, screenshots it and publishes it as a draft. Every plan opens with an **At a glance** screen (each line links to its chapter), an **Export PDF** button and a **video overview prompt** dropdown. James picks options and leaves notes. "Revise plan X" re-runs only the agents whose chapters got notes; "deepen X to tier 1" or "make X a business plan" adds only the missing chapters. "Approve plan X" freezes it and writes **one prompt per build stage** (a stage = one session, ending in a handover note).

## Kind × tier (the rules the schema and checker enforce)

| | Tier 3 · quick | Tier 2 · standard | Tier 1 · deep |
|---|---|---|---|
| Personal | glance, idea, feasibility (light), one wireframe, rough architecture, 2–3 stages; team: reuse scout only | + problem, key screens in one direction, diagrams, hosting, decisions; + architect, 1 designer, sceptic | + 2–3 design directions, full architecture + cost, research (tech only), detailed stages |
| Business | glance, idea, feasibility, what could be built, **potential** (standalone or part of an existing project); **no pricing, no competitors**; team: research (feasibility only) + reuse | + light competitor scan (**market**), pricing sketch (**pricing**), architect, 1 designer, sceptic | + full market research, pricing tiers, channels, cost model, 2–3 designers |

<!-- stage 1: Foundations (M0–M1) -->

## M0 · Lift the kit (1 session)

- Move `idea-lab-plan/kit/` to `src/components/portal/idea-lab/kit/` (shared), keep the plan page working by importing from there. Split the kit's CSS out of `idea-lab-plan.css` into `idea-lab/kit/kit.css` (same `.ilp-*` names, so nothing visual changes).
- Add `idea-lab/kit/README.md`: every component, its props, one line each.
- Check: the plan page renders unchanged (run `node tools/idea-lab-plan/page-check.mjs` before and after; compare screenshots).

## M1 · Schema + renderer + checker (1.5 sessions, spike 1)

- `src/components/portal/idea-lab/schema/plan.schema.json` for `idea-lab/plan@1`: plan → chapters → blocks; `kind` (`personal | business`), `tier` (`1 | 2 | 3`), `for` (`own` or an existing project's name, business only); a `glance` (5–8 lines, each `{ k, v, to: chapterId }`); `stages[]` (`n, title, goal, builds[], done, len, status: todo | building | done, handover`); decisions with 2–3 options (4 allowed only for naming) and `rec`; `by` on every chapter; `revisions[]`; `team[]` with tokens; `status` in `draft | revised | approved`; idea `life` in `captured | planned | building | shelved`. Assets referenced by id only.
- Promote `PlanRenderer` to the real renderer: full-page mode (one styled scroll, sticky chapter rail, the look of the plan page) and the compact contact-sheet mode. The page header always carries the kind · tier stamp, `ExportBar` top right and `Glance` first. Blocks: text, render, screen, wireframe, day, feasibility, decision, arch, tree, bars, map2x2, pricing, timeline, matrix, roster, schema, status, stages, locked, prompt.
- `tools/idea-lab/check.mjs <file|slug>`: schema valid; a glance whose every `to` is a real chapter; every chapter's first block is a picture; text blocks ≤ 40 words and never two in a row; chapters allowed for the plan's kind × tier only (the table above: `potential`, `market`, `pricing` only on business; `market` and `pricing` only at tier 2 or 1; no sceptic run at tier 3); every decision has 2–3 options and a `rec`; every chapter signed; every asset exists; every stage has a done check. Exit 1 on any failure; warnings for missing source links on prices.
- **Spike 1:** convert the plan page's own content into `idea-lab/fixtures/idea-lab.json` and render it with the renderer. Record in DECISIONS.md every place the format couldn't hold it, and fix the schema, not the content.

<!-- stage 2: Plans go live (M2–M4) -->

## M2 · Storage behind the Worker (1 session)

Default (decision "Where do plans live?" = public renderer, private data):

- `supabase/ideas.sql`: `ideas` (slug pk, title, type, kind, tier, for_project, life, status, rev, hero, plan jsonb, created_at, updated_at), `idea_feedback` (id, slug, rev, target: decision id or chapter id, pick, note, at) and `idea_stages` (slug, n, status, handover, session, at). RLS on, no anon access; only the Worker's service key reads and writes.
- R2 bucket `idea-lab` (binding `IDEAS`) for assets: `ideas/<slug>/assets/<id>.webp`, screens as `.html` beside their shots.
- `workers/ideas.js`, wired into `handleApi` in `workers/app.js`, every route behind `requirePortalAuth`:
  - `GET /api/ideas` (gallery rows) · `GET /api/ideas/:slug` (plan + feedback + stage status) · `PUT /api/ideas/:slug` (write a plan; `ifUpdatedAt` → 409 on a stale write) · `PATCH /api/ideas/:slug/feedback` (picks and notes) · `PATCH /api/ideas/:slug/stages/:n` (status + handover) · `GET|PUT /api/ideas/:slug/assets/:id`.
- Nothing about an idea is ever bundled into the site or committed: the renderer fetches plans at runtime, like `specta-selecta-next` fetches its bundle.
- Check: run against `wrangler dev` (not port 8787, it belongs to another project) with a PostgREST stub like the papers work did; a `tools/idea-lab/api-check.mjs` round-trips a plan, a pick, a stage tick and an asset.

## M3 · Section + gallery + plan route (1 session)

- A new sidebar section in `registry.js` `SECTIONS`, named by James's pick (default **Drawing Board**), icon `drafting` (already in `icons.jsx`), blurb "Ideas, planned before they're built". Put it after Personal.
- One module in it, id `ideas`: the gallery at `/portal/ideas` (cards with hero thumbnail, title, one line, the kind · tier, a status dot: captured, planned + plan status, building + "stage n of m", shelved; filters as plain text links, including personal / business) and a plan at `/portal/ideas/<slug>` drawn by the renderer from the API.
- Decision pickers on a plan save through `PATCH /api/ideas/:slug/feedback` (keep the localStorage copy only as an offline draft).
- Move the `idea-lab-plan` module into the new section. Older plan pages: by default they stay where they are and appear in the gallery as "older format" cards linking to their pages.
- Check: `tools/idea-lab/page-check.mjs` (gallery + one plan, jade/coral/arcade × 1440/390, no horizontal scroll, zero console errors, a pick survives a reload through the API, every glance link scrolls to its chapter).

## M4 · Export PDF + video prompt (0.5 session)

- Print mode for the renderer, copied from the study modules: a print class on `<html>`, a white page, the rail and pickers hidden, every animation settled, diagrams as stills, page breaks between chapters, the glance on page 1. By default (decision "What goes in the PDF?") each decision prints only the picked option (or the default, marked as such).
- `ExportBar` wired for real: **Export PDF** opens the print dialog in print mode (business plans first say that uploading the PDF hands it to Google); the **Video overview prompt** dropdown shows `videoPrompt(plan)` with Copy and the three NotebookLM steps. Every prompt stays under 1,000 characters.
- `tools/idea-lab/export-pdf.mjs <slug>`: headless PDF of a plan for checking; assert the page count is sane, the glance is on page 1 and no picker UI prints.

<!-- stage 3: The skill (M5–M6) -->

## M5 · The skill, by kind × tier (1.5 sessions, spike 2)

Write `.claude/skills/idea-lab/SKILL.md` (default location: this repo) plus scripts in `tools/idea-lab/`:

1. **Triggers:** "new idea", "new business idea, tier 1", "quick personal idea", "plan this idea", "revise plan <slug>", "deepen <slug> to tier <n>", "make <slug> a business plan", "approve plan <slug>", "stage <n> of <slug> done", "shelve <slug>", "expand my captured ideas".
2. **Intake:** read the kind and tier from what James said (default personal · tier 2, per his pick). Restate the transcript as "what I heard" (idea · for · must · not · type · kind · tier, and for business tier 3: standalone or part of an existing project). Ask at most 3 questions in one go, and only when the answer changes the idea's type, doubles its scope or flips its privacy. Everything else becomes a decision with a default.
3. **The team, sized to the tier** (the editor = the main session writes every brief, merges, judges conflicts, writes the plan):
   - **research scout** (WebSearch, each fact with a source link): skipped on personal tiers 3 and 2; tech only on personal tier 1; **feasibility only on business tier 3 (no prices, no competitors)**; a light scan at business tier 2; everything at business tier 1.
   - **reuse scout** (repo, memory, vault: what James already has, with paths): always.
   - **architect** (architecture, data flow, hosting, monthly cost, build stages sized to one session each, as block data): tier 2 and 1; at tier 3 the editor draws a light one.
   - **designers**, one per direction, each writing key screens as self-contained HTML: one at tier 2, two (three for look-led ideas) at tier 1; at tier 3 the editor draws one wireframe.
   - **sceptic**, fresh context, given only the plan JSON and the screenshots: tier 2 and 1.
   - Keep the brief templates in `tools/idea-lab/briefs/*.md`. Record each agent's tokens in `team[]`.
4. **Feasibility verdict:** Go · Go after spikes · Park · No, from the four dials (effort in sessions, monthly cost, risk, unknowns). "No" stops before any drawing.
5. **Visuals:** kit SVG blocks for diagrams; screens = designer HTML shot by headless Edge (`tools/idea-lab/shoot-screens.mjs`, puppeteer-core + local Edge, 3×) with the HTML kept live behind "open"; Blender for physical ideas (reuse the repo's headless Blender kit); PixelLab only for pixel-art games (check `get_balance` first).
6. **Write, check, shoot, publish:** write the glance last, from the finished chapters. `check.mjs` must pass; `shoot.mjs <slug>` takes 1440 and 390 px shots in a light and the dark theme; `publish.mjs <slug>` PUTs the plan and assets (status draft, rev A).
7. **Vault + memory:** a vault note per idea and a memory pointer, holding the slug, kind · tier, the status and the date only. No idea text in either, and never in commit messages.
- **Spike 2:** run the skill on the made-up bakery idea from the plan page (its transcript is in `content.js` → `HEARD`) at **business tier 3 and business tier 2**, and on one tiny personal idea at **tier 3**. Measure tokens and minutes per agent; put the real numbers on the plan page's chapter 07 in place of the estimates.

## M6 · Revise, deepen, approve (1 session)

- `tools/idea-lab/pull.mjs <slug>` prints the picks and notes since the last revision (`PORTAL_PASSWORD` from env or `.dev.vars`).
- "revise plan X": route each note to the agent that owns its chapter (`by`), re-run only those, update the plan, bump `rev` (A → B), status `revised`, and add a changelog that names the note behind each change.
- "deepen X to tier n" / "make X a business plan": a revision that runs only the agents and chapters the new kind × tier adds; the glance is rewritten.
- "approve plan X": every decision must be picked or explicitly left on its default; freeze the revision (later edits need a new one); then write **one prompt per stage** from the approved plan and the picks: the shared context (what exists, the plan in a paragraph, the rules), that stage's goal and milestones, its done check, and its ending (run the checks, write `handover-<slug>-stage-<n>.md`, PATCH the stage to `done` with a one-line handover, stop). Stage n > 1 starts by reading the previous handover. Store the prompts with the plan; status `approved`, life `building` when stage 1 starts.

<!-- stage 4: First real idea (M7–M8) -->

## M7 · Quick capture (0.5 session, if picked)

Default: yes. Add `save_idea` to `mcp-portal` (write-only: it stores the raw transcript, plus kind and tier if said, as a `captured` idea and returns only an id; it can never list or read ideas, because the MCP is authless). Rate-limit it. "expand my captured ideas" in the skill pulls them through the Worker with the portal password.

## M8 · First real idea (0.5 session)

James runs the skill on a real idea of his, at the kind and tier he chooses, through to approval and stage 1's prompt. Fix whatever the run shows, update the vault note, and report.

<!-- end -->

## Done means (for this stage)

- Every milestone in this stage has passing checks; `npm run lint` on the touched folders and `npm run build` pass.
- Headless screenshots at 1440 and 390 px in light and dark themes, looked at, fixed, and reviewed once by a fresh-context sub-agent given only the screenshots and the design rules.
- The vault note and a memory pointer are updated.
- **Handover:** write `Documents/temp/handover-idea-lab-stage-<n>.md` (short: what was built, commits, how to check it, what the next stage needs to know, anything you decided that James might override), then stop. If this isn't stage 1, read the previous stage's handover before starting.
- A short final report: what was built, the commands James must run (SQL, bucket, secrets, deploy).
