# Build Ideas Lab overnight: its own site where an idea jotted on a phone becomes a visual plan

You're a fresh Claude Code session in **`C:\Users\james\Documents\business\idea-lab`**. The folder is empty: no git, no GitHub repo yet. Your job is to build as much of Ideas Lab as you can tonight, unattended.

The plan for it was approved on 2026-12-02. It's the portal page `/portal/idea-lab-plan` in James's other repo; the "Read first" section below says where its files are. "Ideas Lab" is a working name, so keep it in one constant.

## How to run tonight (read twice)

**Never ask James anything; he's asleep.** When something is unclear:
1. make the sensible call;
2. write it in `DECISIONS.md` (numbered, one line of why);
3. keep going.

Anything only he can answer goes in `QUESTIONS.md`. He'll answer them in the morning.

**Don't stop early.**
- Work through the priorities below in order. When one is blocked, note it in `QUESTIONS.md` and move on to the next.
- After the must-haves, keep improving: run more review rounds, add more diagrams, polish, write tests. Stop only when every priority is done and reviewed, or nothing useful is left.
- Never end your turn to wait for input.

**Commit early and often** (`idea-lab: …` messages), and push after every milestone.

**Use sub-agents** (the Agent tool) as described in "The team" below: parallel builders with separate folders, and fresh-context reviewers.

**What you may do without asking:**
- `git init` here.
- Create a **private** GitHub repo `James-Wigfield/idea-lab` with `gh` and push to it. **Never make it public**: plans, business ideas included, live in this repo.
- Install npm packages.
- Create the Cloudflare R2 bucket `idea-lab` with wrangler (it's already signed in on this PC).
- Deploy the Worker `idea-lab` to its **workers.dev** URL.
- Set a **temporary random** `IDEAS_PASSWORD` secret (and `IDEAS_SIGNING_KEY`) so you can test the live site. Write both to the git-ignored `.dev.vars` and say so in the handover; James will replace the password.
- Write the user-level skill at `C:\Users\james\.claude\skills\idea-lab\`.
- Create files in `C:\Users\james\Documents\james-claude-brain\` (the vault).

**What you must not do:**
- Change anything in `C:\Users\james\Documents\personal-projects\wigfield-portfolio` (read it, never write to it), its Worker or its deploys.
- Add a custom domain or touch DNS: James picks the domain in the morning. Leave a commented line in `wrangler.jsonc`.
- Make anything public.
- Delete anything outside this repo.
- Put real idea text in the vault, in memory, or anywhere outside this repo's `plans/` and the site's storage.
- Use real ideas when testing. The only test ideas are made-up ones, like the bakery "Proof".

**This PC (Windows 11, Git Bash + PowerShell):**
- Ports:
  - 8787 belongs to another project. Use **5310** for Vite and **8790** for `wrangler dev`.
  - 5197–5199 may be busy.
  - TaskStop can leave node or workerd processes holding a port. Kill them by PID and check with `netstat -ano`.
- Bash heredocs mangle quotes and backslashes. Use the Write/Edit tools, or a Python file, for edits and scripts.
- In Git Bash, set `MSYS_NO_PATHCONV=1` when curl paths start with `/`.
- Headless browser: puppeteer-core + `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`.
- Blender: `C:/Program Files/Blender Foundation/Blender 5.2/blender.exe` (Cycles on the RTX 5070 Ti, about 10 s a still).
- Python: numpy and Pillow are installed. Use `python -I`.

## Read first

**James's preferences** (memory files in `C:\Users\james\.claude\projects\C--Users-james-Documents-personal-projects-wigfield-portfolio\memory\`):
- `feedback_paper_pen_aesthetic.md`
- `feedback_no_ai_callout_styling.md`
- `feedback_familiar_layouts.md`
- `feedback_plan_before_build.md`
- `project_idea_lab.md`

**The vault note:** `C:\Users\james\Documents\james-claude-brain\01-Active-Projects\idea-lab.md`.

**The plan source** (read only): `C:\Users\james\Documents\personal-projects\wigfield-portfolio\src\components\portal\modules\idea-lab-plan\`
- `build-prompt.md`: the original 5-stage build: M0–M8, the schema, the API, the skill's steps and the kind × tier table. **It is still the backbone. Where it differs from "What James decided" below, James's answers win.** Its "don't push or deploy" rule is replaced by this prompt's permissions.
- `siteMocks.jsx` + `site-mocks.css` + `paper.jsx` + `sketch.js`: the approved look.
  - **Look A "Typed report"** is `HomeA`, `CaptureA`, `InboxA`, `PlanA`, plus the drafting diagrams `OrdersFig`, `StagesFig` and `InboxFig`.
  - **The phones lying on the paper** that James loves are in `PlanC`, CSS `.ilx-c__devices`.
  - The drafting parts are `DBox`, `Balloon`, `Leader`, `Dim`, `DimV`, `Arr` and the `PaperDefs` filters.
  - Wireframes live in `Wireframes`.
- `site/`: the paper (`paper-tooth.webp`, `paper-fibre.webp`, `paper-sheet.webp`) and Courier Prime (`cp-400.woff2`, `cp-700.woff2`). Copy them.
- `specimen/`: the made-up bakery "Proof" (`proof.js` in the plan format, `ProofScreens.jsx`, `Loaf.jsx`) and its pictures (`proof-hero.webp`, `proof-hero-phone.webp`, `shot-*.webp`, `device-*.webp`).
- `kit/`: the old visual kit (Flow, Arch, Tree, Schema, Bars, Timeline, Map2x2, Matrix, DayStrip, Gauge, Decision, Roster, Status, Stages, Glance, ExportBar + `nlm.js`, PromptBlock, Device, PlanRenderer prototype). It's styled for the portal (`idea-lab-plan.css`, `.ilp-*`, coloured tones, Instrument Serif). **Restyle it; don't copy its look.**
- `content.js`: the plan's words, including the format rules, the team, `HEARD` (the bakery's made-up voice note) and the decisions.

**The plan source's tools** (`C:\Users\james\Documents\personal-projects\wigfield-portfolio\tools\idea-lab-plan\`):
- `check-plan.mjs`: the prototype plan checker.
- `page-check.mjs`: the headless page check pattern.
- `shoot-specimen.mjs`: shoots app screens to WebP at 3×.
- `paper/make_paper.py`: makes the paper.
- `blender/device_flat.py`: **a phone lying flat on a shadow catcher, with a screenshot as its screen**. This is how mock-ups become phones on the paper.
- `blender/proof_hero.py`: the hero render.

**The Dreams pattern to copy** (the same capture flow James wants):
- `wigfield-portfolio\workers\dream-rooms.js`: a password-gated API over R2 JSON rows.
- `wigfield-portfolio\src\dream-rooms\CONTRACTS.md`: rows, auth, fail-closed and signed file URLs.
- `wigfield-portfolio\src\dream-rooms\pages\`: the phone capture page.
- `wigfield-portfolio\.claude\skills\dream-render\SKILL.md`: a skill that pulls captures and works on them.
- `wigfield-portfolio\wrangler.jsonc`: Worker + static assets with `run_worker_first`.

**What the look should be:** `C:\Users\james\Documents\personal-projects\wigfield-portfolio\Documents\temp\idea-lab-reference\`:
- `look-a-*.png`: Typed report.
- `look-c-plan.png` and `look-c-plan-2x.png`: the phones on the paper.
- `wires.png`: the drafting line.
- `paper-zoom-4x.png`: the paper close up.

## What James decided (this is the spec)

| Question | James's answer |
|---|---|
| Look | **A · Typed report** for the whole interface. **Add more drawn information diagrams around the pages** (see "The look"). **Show mock-ups as phones (or other devices) lying on the paper**, like look C. Nothing that looks like DJ or audio hardware. |
| Home layout | Capture first (the default): New idea field, then the inbox, then the ideas. |
| Sign-in | One **site password**, like Dreams, remembered on each device. The skill uses it too. |
| The four older plan pages | Stay in the portal. Don't migrate anything. |
| Capture | Like Dreams. `/new` on the phone: he types (or uses the keyboard mic) a description. Kind, tier and "for" are optional taps. It saves to an inbox, and a Claude Code session pulls it later. Text only: no voice recording, no photos, no Claude-app tool. |
| Pull | "plan my new ideas" pulls the newest waiting idea, one at a time (the default). |
| Kind / tier not given | **The skill guesses, then asks James to confirm** in one short question ("I'd plan this as business · tier 2. OK?"), together with at most 2 other questions. |
| Design options | By tier: two grey wireframes at tier 3, two directions at tier 2, three at tier 1. |
| Build stages | **One big build prompt per plan by default**, so most of an idea is built from one paste. Only a genuinely complex idea (usually tier 1) gets 2–3 prompts. Tweaks happen in later back-and-forth sessions, not as planned stages. |
| Export PDF | **A static version of the page:** every chapter's content and diagrams as stills. Decisions print their options with the pick or the recommendation marked. No interactive UI. |
| Pictures per idea type | One default per type: HTML screens shot by headless Edge and shown on devices for apps and sites; Blender for physical things; PixelLab only for pixel-art games (check `get_balance` first); kit SVG diagrams for everything. |
| Visual kit | **Revise it to the new aesthetic.** |
| Where plans live | **In this repo for now**: `plans/<slug>/plan.json` plus assets, committed. The repo is private. |
| Skill home | **User level:** `C:\Users\james\.claude\skills\idea-lab\SKILL.md`. It calls scripts in this repo by absolute path, so it works from any terminal. |
| Video overview prompt | Keep it (from the plan): a dropdown next to Export PDF with a per-plan NotebookLM prompt under 1,000 characters. |

## The look (give this section verbatim to every design sub-agent and every reviewer)

- **Paper:** white, plain, hyper-real (tooth, faint fibres, a sheet's slight unevenness). It must read as photographed paper, not a flat colour with noise. No grid, dots, ruled lines, cream or brown tint. Use the three WebPs from `make_paper.py`, layered as in `site-mocks.css` `.ilx-paper`.
- **Type:** Courier Prime 400/700, self-hosted, and no other face.
  - Desktop scale: 11 label (caps +0.14em) · 13 meta · 15 body (1.6) · 18 lead · 24 section · 56 idea title.
  - Spacing: 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96.
- **Typed report layout:** one centred typed column (about 600 px) with generous margins and a clear reading order. Pictures and large diagrams may break out wider as plates. An idea's page must be readable at a glance.
- **Colour:**
  - ink `#1b1b1a` and greys;
  - ribbon red `#b3322a` for one or two marks per screen (the selected value, "2 decisions open");
  - pencil blue `#2f62c9` only inside diagrams.
  - Nothing else.
- **No handwriting in any text.** No Caveat or Patrick Hand anywhere: UI, ideas, notes and labels are all typed.
- **The hand-drawn feel is only in diagrams**, in the drafting-sheet line: blue construction pencil that runs past the corners, wobbly ink on top, numbered balloons, leaders, dimension lines with typed values. Use `sketch.js` and the `PaperDefs` filters.
- **More diagrams, in James's words:** "a few more diagrams and drawings plotted around the place in a nicely designed way, similar to how the instrument page uses some cool diagrams to represent information, but don't focus on actual instrument related drawings or diagrams … for the most part, the interface should follow the sort of typed report look." So: no knobs, faders, VU meters, waveforms or decks.
  - **Information graphics** drawn as a draughtsman would: dimensioned strips, scales and rulers with a pointer, plotted bars with dimension lines, flowcharts, small matrices, timelines, annotated sketches.
  - Each one shows a real fact about the idea and reads in five seconds.
- **Pictures of the idea are real files, embedded with care:**
  - a print laid on the page with a real, soft shadow, numbered "Plate n";
  - **mock-ups as phones (or a laptop or tablet) rendered lying on the paper with a real cast shadow** (`device_flat.py`). James: "I also love the way … the phone designs are laid out on the page … a great way to capture an understanding of a wireframe or mock-up design stylishly."
  - Pictures keep their own colours; they're pictures of the idea, not the site.
- **Headings are plain labels,** the way a typed document or software does it: "New idea", "Inbox", "At a glance", "Stages", "Design options". Never questions ("What's the idea?" is the example he hates), never cute or rhetorical lines, never marketing tone.
- **No coloured rounded left-border callout boxes, no filled status pills, no tape, stickers, highlighters, rotated cards or title blocks.** A status is a typed word or a small labelled dot.

## Diagrams to design (a starting list; add better ones)

- **Home:**
  - the ideas by status (waiting · planned · approved · building · shelved) as a dimensioned strip, each box as wide as its count;
  - a dated axis of when ideas came in, with a tick per idea.
- **Inbox:** each waiting idea's age, drawn on a short dimension line.
- **Plan page:**
  - the verdict as a drawn scale (No · Park · Go after spikes · Go) with a pointer arrow;
  - effort, running cost and (business only) potential as dimensioned bars;
  - the build as a strip, each prompt or stage as wide as its sessions, with balloons;
  - the system as a drafting flowchart (like `OrdersFig`);
  - kind × tier as a small drawn 2 × 3 matrix with this plan's cell marked;
  - the team that drew the plan as a small flow;
  - "what I heard" as a drafting note with leaders to its parts.
- Place them in the column, as wider plates, or (on desktop) hung beside a paragraph. The page must still read as a typed report.

## Architecture

- **Repo:**
  - `src/` (React + Vite): `look/` for tokens, paper, fonts and the drafting parts; `kit/` for the restyled diagrams; `pages/`; `renderer/`.
  - `worker/` for the Worker.
  - `plans/<slug>/` with `plan.json`, `assets/`, `screens/*.html` (designer HTML, kept live behind "open") and a git-ignored `work/`.
  - `schema/plan.schema.json` (`idea-lab/plan@1`), `tools/`, `CONTRACTS.md` (API + schema, written first), `DECISIONS.md`, `QUESTIONS.md`, `HANDOVER.md`.
  - A `CLAUDE.md` that copies the vault rule from wigfield-portfolio's `CLAUDE.md`: check the vault note at session start, and update it on big decisions and features.
- **Worker** (`wrangler.jsonc`, name `idea-lab`, static assets from `dist`, `run_worker_first`), with R2 bucket `idea-lab` (binding `FILES`).
  - Rows are JSON in R2, like Dreams:
    - `rows/captures/<id>.json`: `{ id, text, kind?, tier?, for?, state: waiting | pulled | planned | shelved, slug?, created_at, pulled_at? }`;
    - `rows/feedback/<slug>.json`: picks and notes per revision;
    - `rows/stages/<slug>.json`.
  - `POST /api/captures/:id/pull` is atomic (an R2 conditional put with etag, or equivalent): a second pull fails.
  - Rate-limit `POST /api/captures`.
- **Auth:**
  - `IDEAS_PASSWORD`, compared as SHA-256 digests in constant time. Unset → 503 (fail closed).
  - The sign-in page sets an HttpOnly signed session cookie for 90 days. Scripts send `Authorization: Bearer <password>`.
  - Without auth, **every** `/api/*` route and every plan file answers the same 404.
- **Plans are gated:**
  - The app must not import plan JSON at build time (that would put it in the public JS bundle). Plans are fetched at runtime through gated paths.
  - Serve `plans/` either through the Worker after auth (for example `assets.run_worker_first` on `/plans/*`, or copied to R2 by publish), whichever you can verify.
  - Prove it on the deployed site: curl a plan JSON and an image without auth and get 404, with the cookie and get 200. Record the result in `HANDOVER.md`.
- **Renderer:** promote `PlanRenderer` to the real one. One styled scroll: kind · tier stamp, Export PDF and the video-prompt dropdown top right, **At a glance** first, every chapter opening with a picture or diagram, text blocks ≤ 40 words and never two in a row. Decision blocks show 2–3 options (as devices on the paper when they're screens), a **Pick** and a note field, saved through `PATCH /api/ideas/:slug/feedback`.
- **Checker:** `tools/check.mjs <slug>` grows from `check-plan.mjs` plus the kind × tier rules in `build-prompt.md` and the design-option counts above. Exit 1 on failure.
- **Print:** a print class on `<html>`; a white page; rail and pickers hidden; animations settled; diagrams as stills; page breaks between chapters; the glance on page 1. `tools/export-pdf.mjs <slug>` makes a headless PDF to check.

## Priorities (in order; finish and check each before the next)

1. **Repo + Worker + sign-in + capture + inbox, deployed.**
   - `/new` (phone first): one text field (a draft survives a reload until saved), optional Kind (personal · business · unsure), Tier (3 quick · 2 standard · 1 deep · unsure), For (its own thing · a project).
   - `/inbox` and the sign-in page, all in the Typed report look. Installable to the home screen (manifest + icon).
   - Check: `tools/api-check.mjs` against `wrangler dev` (capture round-trip; the second pull fails; 404 without auth). Then the same against the deployed workers.dev URL with the temporary password.
   - **This is the most important thing for James tomorrow: jotting an idea on his phone must work.**
2. **The look + the revised kit.**
   - `src/look/`: paper, fonts, tokens and the drafting parts.
   - Every kit component restyled (Flow, Arch, Tree, Schema, Bars, Timeline, Map2x2, Matrix, Stages, Glance, Decision, Status, Roster, ExportBar, PromptBlock, Device), plus the new diagrams above.
   - A `/kit` page showing every component with its props. Its `README.md` lists one line per component.
3. **Plans in the repo, rendered.**
   - The schema and `check.mjs`.
   - Convert `specimen/proof.js` into `plans/proof/` (made-up, business · tier 2) with its pictures. Its design options are shown as phones on the paper, re-rendered with `device_flat.py` from the screens.
   - Render it at `/ideas/proof` with the diagrams; `/ideas` lists plans.
   - Check: page-check at 1440 and 390 px (no horizontal scroll, clean console, gated fetch works after sign-in).
4. **Export PDF + video prompt**, as decided above. Check with `export-pdf.mjs`.
5. **The skill**, at `C:\Users\james\.claude\skills\idea-lab\SKILL.md`, with scripts in `tools/`: `pull-inbox.mjs`, `shoot-screens.mjs`, `render-devices.mjs` (wraps `device_flat.py`, adding a laptop/tablet variant if time allows), `publish.mjs`, `pull-feedback.mjs`, and brief templates in `tools/briefs/`.
   - Triggers: "plan my new ideas", "plan the next idea", "revise plan <slug>", "deepen <slug> to tier <n>", "make <slug> a business plan", "approve plan <slug>", "shelve <slug>".
   - Steps: as in `build-prompt.md` M6–M7, with these changes:
     - kind/tier is guess-then-confirm;
     - **approve writes one build prompt** (2–3 only for complex ideas) into `plans/<slug>/build-prompt.md`, shown on the plan page with Copy;
     - **publish** = `check.mjs` → shots → commit → push → `npm run deploy` → mark the capture planned.
   - Vault: one note per idea holding only its slug, kind · tier, status and date.
6. **End-to-end spike with made-up ideas only.**
   - Through the deployed `/new` (headless Edge at phone size), capture:
     - the bakery voice note from `content.js` `HEARD`, with kind and tier set (business · 2);
     - one tiny made-up personal idea at tier 3 with no kind or tier (to exercise the guess; answer your own confirm question as "yes" and note that in `DECISIONS.md`).
   - Run the skill on both, end to end. **Do not run "approve"** (approving is James's step). Generating each plan's build prompt as a preview is fine.
   - Record the tokens and minutes per agent in `HANDOVER.md`.
   - Delete the test capture rows afterwards; keep the plans as specimens marked made-up.
7. **Home + `/ideas` polish, `/how`** (the format: kind × tier, design counts, the kit), **then keep reviewing and improving** until the night is over.

## The team (sub-agents)

**Contracts first.**
1. You (the main session) set up the repo skeleton and write `CONTRACTS.md` (API routes, row shapes, the plan schema outline, folder ownership).
2. Then fan out builders in parallel (`isolation: "worktree"`), each owning its own folders:
   - **Worker + API + auth** (`worker/`, `tools/api-check.mjs`);
   - **Look + kit + diagrams** (`src/look/`, `src/kit/`): give it "The look" and "Diagrams to design" verbatim, plus the reference screenshots;
   - **Pages + renderer + print** (`src/pages/`, `src/renderer/`);
   - **Skill + tools** (`tools/`, the user-level skill).
3. You merge, integrate and run the checks.

**Design reviewers, after priorities 2, 3 and at the end.** Each round, run three fresh-context agents in parallel. Give each **only** "The look" section verbatim plus the screenshot paths (desktop 1440, phone 390, plus 2× crops), never your own reasoning.
- **Brief checker:** every point of "The look", pass or fail, with evidence.
- **First-time reader:** opens only the plan page cold. What is the idea, what's the action, where does the eye go, what's cluttered or AI-sloppy.
- **Copy reviewer:** every visible word, extracted with puppeteer along with its font family. Flags AI-sounding headings or lines, handwriting, anything not plain or inconsistent.

Fix what they find, re-shoot, run them again. Up to 4 rounds per review point.

**Code reviewer, once at the end.** A fresh agent reviews the Worker's auth and gating (a leak of plan data without auth is the worst bug possible) and the skill's pull atomicity.

## Done means (for the night)

- Priorities 1–6 done with passing checks, `npm run build` and lint clean, and everything pushed and deployed to workers.dev. Anything unfinished is listed honestly in the handover.
- **`HANDOVER.md`** (short, plain):
  - what works, with URLs and how to check each part;
  - the temporary password's location (`.dev.vars`);
  - **James's morning steps** as exact commands: set the real password (`npx wrangler secret put IDEAS_PASSWORD`), add the custom domain once he picks a name, add the site to his phone's home screen, reload Claude Code so the new skill loads;
  - the spike's real token and minute numbers;
  - the commits.
- **`QUESTIONS.md`** (numbered, each with your default).
- **`DECISIONS.md`**.
- **The vault:** a "Build (2026-12-02/03 overnight)" section in `01-Active-Projects/idea-lab.md` and the status line updated, using [[wikilinks]].
- **Memory:** a project memory in this repo's memory folder pointing at `HANDOVER.md`.
- Your final message: five short bullets (what works, what doesn't, the morning steps, where the questions are, the deployed URL).
