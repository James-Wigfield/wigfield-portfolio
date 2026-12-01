# Build Ideas Lab: its own site where an idea jotted anywhere becomes a visual plan

You're a fresh Claude Code session. Following CLAUDE.md, start by checking the vault's project note (`C:\Users\james\Documents\james-claude-brain\01-Active-Projects\idea-lab.md`).

This prompt was written from the plan page at `/portal/idea-lab-plan` (rev C; source: `C:\Users\james\Documents\personal-projects\wigfield-portfolio\src\components\portal\modules\idea-lab-plan\`, called **the plan source** below). Ideas Lab is a **new, separate site**: its own repo at `C:\Users\james\Documents\personal-projects\ideas-lab`, its own Cloudflare Worker on a subdomain, its own password. The name is a working name; keep it in one constant so it's easy to change. The build is cut into **5 stages, one session each**. This prompt covers **one** stage (named below). James's picks on the page are appended at the end. **Where a pick differs from a default written below, the pick wins.**

## How to run

- Stage 1 creates the repo; every later stage runs inside it. Work through this stage's milestones in order. Finish each one, run its checks, commit it with an `ideas-lab: …` message, then go on. Don't start the next stage.
- Don't push, deploy, create the GitHub repo or create cloud resources (D1 databases, R2 buckets, secrets, DNS). Write the config (`wrangler.jsonc`, SQL migrations), test locally with `wrangler dev` (not port 8787, another project owns it), and list the exact commands for James in the final report.
- When something is unclear, make the sensible call, write it down in `DECISIONS.md` at the repo root (numbered, one line of why each) and keep going.
- Design rules from James's memory apply everywhere: no coloured rounded left-border callout boxes and no filled pills (tone = a labelled dot on ruled layouts); familiar layouts with an original look; visual first, never walls of text; code blocks look like VS Code.
- Privacy: no idea text ever goes in code, commits, the vault or memory. Ideas are data behind the password. Only the made-up specimens (the bakery "Proof") may live in the repo.

## What already exists (read it first, in the plan source)

- `kit/`: the seed of the visual kit, one component per file: `Base.jsx` (Chapter, Fig, Text, Dot, AgentMark, Ruled), `Flow`, `Arch`, `Tree`, `Schema`, `Bars`, `Timeline`, `Map2x2`, `Matrix`, `DayStrip`, `Gauge` (Feasibility + Dial), `Decision` (+ `DecisionLedger`), `Roster`, `Status`, `Device` (Phone, Browser, Tablet), `PromptBlock`, `Glance`, `Stages`, `ExportBar` (+ `nlm.js`), `PlanRenderer` (prototype), plus `motion.js`, `useWidth.js`, `picks.js` (localStorage store), `agents.js`, `svg.js`. The look lives in `idea-lab-plan.css` (`.ilp-*`).
- `siteMocks.jsx` + `site-mocks.css`: the three looks for the new site (A drafting table, B night shift, C pinboard) as real React screens (home, new idea, inbox, a plan) and the two layouts as wireframes. **Build the site in the look and layout James picked** (defaults: A, capture first).
- `specimen/proof.js`: a made-up plan (business · tier 2) in the format (`idea-lab/plan@1`); the first fixture.
- `tools/idea-lab-plan/` in wigfield-portfolio: `check-plan.mjs` (the prototype checker) and `page-check.mjs` (headless page check: puppeteer-core + local Edge).
- Patterns to copy from wigfield-portfolio: `workers/dream-rooms.js` (a password-gated private API over R2: the closest match), `src/dream-rooms/` (a phone-first capture page), `.claude/skills/dream-render/SKILL.md` (a skill that pulls captured work and renders it), `deep-learning/lecture4-study/print.js` (print mode) and `deep-learning/tricky-topics/nlm.js` (NotebookLM prompts).

## The plan in one paragraph

James jots an idea on his phone at `/new` (typed, or dictated with the keyboard mic), optionally tapping a **kind** (personal or business), a **tier** (3 quick, 2 standard, 1 deep) and who it's **for**. It waits in an **inbox**. Later, at any terminal, "plan my new ideas" makes the `idea-lab` skill pull the newest waiting idea (marking it pulled), restate it as "what I heard", run a team sized to the tier, judge feasibility, write the plan as JSON, check it, screenshot it and publish it as a draft. Every plan opens with an **At a glance** screen, an **Export PDF** button and a **video overview prompt** dropdown, and its "Design options" chapter always gives **2–3 designs to pick from** (tier 3: two grey wireframes; tier 2: two directions; tier 1: three directions). James picks and leaves notes; "revise plan X" re-runs only what got notes; "approve plan X" freezes it and writes **one prompt per build stage**.

## Kind × tier (the rules the schema and checker enforce)

| | Tier 3 · quick | Tier 2 · standard | Tier 1 · deep |
|---|---|---|---|
| Personal | glance, idea, feasibility (light), **two wireframes to pick from**, rough architecture, 2–3 stages; team: reuse scout only | + problem, **two design directions** with key screens, diagrams, hosting, decisions; + architect, 2 designers, sceptic | + **three design directions**, full architecture + cost, research (tech only), detailed stages |
| Business | glance, idea, feasibility, two wireframes, **potential** (standalone or part of an existing project); **no pricing, no competitors**; team: research (feasibility only) + reuse | + two directions, light competitor scan (**market**), pricing sketch (**pricing**), architect, 2 designers, sceptic | + three directions, full market research, pricing tiers, channels, cost model |

<!-- stage 1: The new site (M0–M1) -->

## M0 · New repo + Worker (1.5 sessions)

- `git init` at `C:\Users\james\Documents\personal-projects\ideas-lab`: Vite + React, one Cloudflare Worker serving the static build and `/api` (Workers static assets, like wigfield-portfolio's `wrangler.jsonc`). A `.gitignore` that keeps `.dev.vars`, `out/` and any `ideas/` data folder out.
- Copy the kit from the plan source into `src/kit/` (same `.ilp-*` class names so nothing visual changes) and the chosen look's tokens from `site-mocks.css` into `src/look/`. `src/kit/README.md`: every component, its props, one line each.
- Auth by James's pick (default **a site password**, like Dreams): `IDEAS_PASSWORD` secret; a sign-in page in the chosen look; a signed cookie remembered per device (90 days); every `/api` route checks it; the skill sends the password as a bearer header. No other way in.
- The app shell in the chosen look and layout: home, `/new`, `/inbox`, `/ideas`, `/ideas/:slug`, `/how` (empty states for now).
- Check: `npm run build` passes; `wrangler dev` serves the shell; `/api/ping` is 401 without the password and 200 with it.

## M1 · Schema + renderer + checker (1.5 sessions, spike 1)

- `src/schema/plan.schema.json` for `idea-lab/plan@1`: plan → chapters → blocks; `kind` (`personal | business`), `tier` (`1 | 2 | 3`), `for` (`own` or a project name); a `glance` (5–8 lines, each `{ k, v, to: chapterId }`); `stages[]` (`n, title, builds[], done, len, status: todo | building | done, handover`); decisions with 2–3 options (4 only for naming) and `rec`; `by` on every chapter; `revisions[]`; `team[]` with tokens; `status` in `draft | revised | approved`.
- Promote `PlanRenderer` to the real renderer: full-page mode (one styled scroll, sticky chapter rail) and the compact contact-sheet mode, restyled into the chosen look. The page header carries the kind · tier stamp, `ExportBar` top right and `Glance` first. Blocks: text, render, screen, wireframe, day, feasibility, decision, arch, tree, bars, map2x2, pricing, timeline, matrix, roster, schema, status, stages, locked, prompt.
- `tools/check.mjs <file|slug>`: schema valid; every glance `to` is a real chapter; every chapter's first block is a picture; text blocks ≤ 40 words and never two in a row; chapters allowed for the plan's kind × tier only (`potential`, `market`, `pricing` only on business; `market` and `pricing` only at tier 2 or 1); **the "looks" chapter holds a design decision with 2 options at tier 3 and 2, 3 at tier 1** (wireframes at tier 3); every decision has 2–3 options and a `rec`; every chapter signed; every asset exists; every stage has a done check. Exit 1 on any failure; warnings for missing source links on prices.
- **Spike 1:** convert the plan page's own content (the plan source's `content.js`) into `fixtures/ideas-lab.json`, render it at `/how`, and check it. Record in DECISIONS.md every place the format couldn't hold it; fix the schema, not the content.

<!-- stage 2: Capture + inbox (M2–M3) -->

## M2 · Storage + API (1 session)

Default (decision "Where do plans live?" = data in D1 + R2):

- `migrations/0001_init.sql` for D1 (binding `DB`): `ideas` (slug pk, title, type, kind, tier, for_project, life: `waiting | pulled | planned | building | shelved`, status, rev, hero, plan json, created_at, updated_at), `captures` (id pk, text, kind, tier, for_project, photos json, audio key, state `waiting | pulled | planned`, slug, created_at, pulled_at), `feedback` (id, slug, rev, target, pick, note, at), `stages` (slug, n, status, handover, at).
- R2 (binding `FILES`): `captures/<id>/<n>.webp` (photos, resized on the phone before upload), `captures/<id>/audio.webm` (only if James picked voice), `ideas/<slug>/assets/<id>.webp`, screens as `.html` beside their shots.
- `/api` (all behind the password): `POST /api/captures` · `GET /api/captures?state=waiting` · `POST /api/captures/:id/pull` (atomic: only one terminal can pull an idea) · `GET /api/ideas` · `GET|PUT /api/ideas/:slug` (`ifUpdatedAt` → 409 on a stale write) · `PATCH /api/ideas/:slug/feedback` · `PATCH /api/ideas/:slug/stages/:n` · `GET|PUT /api/ideas/:slug/assets/:id`. Rate-limit `POST /api/captures`.
- Check: `tools/api-check.mjs` against `wrangler dev --local`: round-trips a capture, a pull (a second pull of the same id fails), a plan, a pick, a stage tick and an asset.

## M3 · Capture + inbox (1 session)

- `/new`, phone first, in the chosen look (drawn in the plan source's `siteMocks.jsx` → `CaptureScreen`): one big text field (the phone keyboard's mic does dictation), Kind (Personal · Business · ?), Tier (3 · 2 · 1 · ?), For (its own thing, or a project from a list James can edit), up to 4 photos, **Save to inbox**. A draft survives the page closing (localStorage) until it saves. Installable to the home screen (a web manifest + icon).
- Voice recording and the Claude-app tool only if James picked them (decision "How do ideas get in?").
- `/inbox` (`InboxScreen`): waiting, pulled and planned rows, newest first, each with its kind · tier and a state dot; planned rows link to their draft plan; a row can be deleted or shelved.
- Check: `tools/page-check.mjs` (headless Edge at 390 and 1440): capture saves, survives a reload as a draft before saving, shows in the inbox; no horizontal scroll; zero console errors.

<!-- stage 3: Plans on the site (M4–M5) -->

## M4 · The site, in your look (1 session)

- Home in the picked layout (default **capture first**: the box, the inbox, recent plans), `/ideas` (every idea, filters as plain text links: personal / business / waiting / planned / building / shelved) and `/ideas/:slug` drawn by the renderer from the API.
- Decision pickers on a plan save through `PATCH /api/ideas/:slug/feedback` (localStorage only as an offline draft); every glance link scrolls to its chapter.
- `/how` shows this framework (from `fixtures/ideas-lab.json`).
- Check: page-check extended: a plan renders at 1440 and 390, a pick survives a reload through the API.

## M5 · Export PDF + video prompt (0.5 session)

- Print mode for the renderer, copied from the study modules: a print class on `<html>`, a white page, the rail and pickers hidden, animations settled, diagrams as stills, page breaks between chapters, the glance on page 1. By default (decision "What goes in the PDF?") each decision prints only the picked option, or the default marked as such.
- `ExportBar` wired for real: **Export PDF** opens the print dialog in print mode (business plans first say that uploading the PDF hands it to Google); the **Video overview prompt** dropdown shows `videoPrompt(plan)` with Copy and the NotebookLM steps. Every prompt stays under 1,000 characters.
- `tools/export-pdf.mjs <slug>`: a headless PDF for checking: the page count is sane, the glance is on page 1, no picker UI prints.

<!-- stage 4: The skill (M6–M7) -->

## M6 · The skill, pulling the inbox (1.5 sessions, spike 2)

Write the skill where James picked (default **both**: `.claude/skills/idea-lab/SKILL.md` in this repo, plus a short stub at `~/.claude/skills/idea-lab/SKILL.md` that works from any terminal and hands over to the repo skill), and scripts in `tools/`:

1. **Triggers:** "plan my new ideas", "plan the next idea", "new idea", "new business idea, tier 1", "quick personal idea", "revise plan <slug>", "deepen <slug> to tier <n>", "make <slug> a business plan", "approve plan <slug>", "stage <n> of <slug> done", "shelve <slug>".
2. **Pull:** `tools/pull-inbox.mjs` lists waiting captures and pulls by James's pick (default **the newest, one at a time**), marking it pulled through the API, and prints the idea spec (his words untouched, the tapped settings, photo paths downloaded to `out/`). `IDEAS_PASSWORD` from env or `.dev.vars`; `--live` targets the deployed site.
3. **Intake:** read kind, tier and "for" from the spec or the dictation (unset = personal · tier 2; "?" on a capture = ask). Restate as "what I heard" (idea · for · must · not · type · kind · tier). Ask at most 3 questions in one go, and only when the answer changes the type, doubles the scope or flips privacy.
4. **The team, sized to the tier** (the editor = the main session writes every brief, merges, judges, writes the plan): research scout (skipped on personal 3 and 2; tech only on personal 1; feasibility only on business 3; light scan on business 2; everything on business 1) · reuse scout (always) · architect (tier 2 and 1) · **designers, one per direction, each writing key screens as self-contained HTML: two at tier 2, three at tier 1; at tier 3 the editor draws two grey wireframes** · sceptic, fresh context, given only the plan JSON and the screenshots (tier 2 and 1). Brief templates in `tools/briefs/*.md`; tokens recorded in `team[]`.
5. **Feasibility verdict:** Go · Go after spikes · Park · No, from the four dials. "No" stops before any drawing.
6. **Visuals:** kit SVG for diagrams; screens = designer HTML shot by headless Edge (`tools/shoot-screens.mjs`, 3×) with the HTML kept live behind "open"; Blender for physical ideas (wigfield-portfolio's headless Blender kit); PixelLab only for pixel-art games (check `get_balance` first).
7. **Write, check, shoot, publish:** the glance last, from the finished chapters. `tools/check.mjs` must pass; `tools/shoot.mjs <slug>` at 1440 and 390; `tools/publish.mjs <slug>` PUTs the plan and assets (draft, rev A) and marks the capture planned with its slug.
8. **Vault + memory:** a vault note per idea holding only the slug, kind · tier, status and date.

- **Spike 2:** capture the made-up bakery idea (its transcript is in the plan source's `content.js` → `HEARD`) through `/new`, then plan it at **business tier 3** and **business tier 2**, plus one tiny personal idea at **tier 3**. Measure tokens and minutes per agent; put the real numbers on `/how` in place of the estimates.

## M7 · Revise, deepen, approve (1 session)

- `tools/pull.mjs <slug>` prints the picks and notes since the last revision.
- "revise plan X": route each note to the agent that owns its chapter (`by`), re-run only those (a note on a design option re-runs only that designer), bump `rev`, status `revised`, a changelog naming the note behind each change.
- "deepen X to tier n" / "make X a business plan": a revision that adds only the missing chapters and design directions; the glance is rewritten.
- "approve plan X": every decision picked or explicitly left on its default; freeze the revision; write **one prompt per stage** from the approved plan and picks (shared context, that stage's goal and milestones, its done check, its ending: run the checks, write `handover-<slug>-stage-<n>.md`, PATCH the stage done with a one-line handover, stop). Stage n > 1 starts by reading the previous handover. Status `approved`, life `building` when stage 1 starts.

<!-- stage 5: First real idea (M8) -->

## M8 · First real idea (0.5 session)

James jots a real idea on his phone while out. Back at a terminal he says "plan my new ideas"; run it through to approval and stage 1's prompt. Fix whatever the run shows, update the vault note, and report.

<!-- end -->

## Done means (for this stage)

- Every milestone in this stage has passing checks; lint and `npm run build` pass.
- Headless screenshots at 1440 and 390 px, looked at, fixed, and reviewed once by a fresh-context sub-agent given only the screenshots and the design rules.
- The vault note and a memory pointer are updated.
- **Handover:** write `Documents/temp/handover-idea-lab-stage-<n>.md` in wigfield-portfolio (short: what was built, commits, how to check it, what the next stage needs to know, anything you decided that James might override), then stop. If this isn't stage 1, read the previous stage's handover before starting.
- A short final report: what was built, the commands James must run (GitHub repo, D1 + R2, secrets, DNS for the subdomain, deploy).
