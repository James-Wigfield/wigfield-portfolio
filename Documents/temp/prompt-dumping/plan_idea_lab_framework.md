# Build a plan page: "Idea Lab", a standard way to turn a spoken idea into a visual plan

You're a fresh Claude Code session in `C:\Users\james\Documents\personal-projects\wigfield-portfolio`. Following CLAUDE.md, start by checking the vault's project note (`C:\Users\james\Documents\james-claude-brain\01-Active-Projects\wigfield-portfolio-management-portal.md`).

## Run unattended

James starts this run and then leaves his PC, so nobody will answer questions until the run ends. Run it start to finish without stopping:

- Don't ask questions. Don't use AskUserQuestion or plan mode, and don't wait for approval at any step.
- Whenever something is unclear, make the sensible call, record it on the page as a decision James can override, and keep going.
- If a tool or check fails, fix it or work around it and note what happened in the final report. Don't stop and wait.
- The only things that wait for James are push and deploy. Leave both undone.

## The situation

James often gets a new idea, opens Claude Code and has it write a plan as a page in the portal's **Personal** section. Examples: `memory-rooms-plan`, `dream-rooms-plan`, `house-horror-plan` and `specta-selecta-next`, all under `src/components/portal/modules/`, registered in `src/components/portal/registry.js`. Each one was designed from scratch, so they're all laid out differently. They also rely heavily on navigation: top tabs, sub-tabs and segment switchers.

He wants to standardise this:

1. **A new sidebar section** that holds idea plans.
2. **A standard plan format plus a visual kit**: one renderer and a set of reusable visual components, so every plan reads the same way and looks good with no bespoke layout work.
3. **A Claude skill.** James starts a new chat, invokes the skill and dictates the whole idea with voice-to-text: rambling, out of order, half-formed. Claude then investigates the idea, judges how feasible it is, draws it, and writes the plan into the portal in the standard format.

James's view on why this matters: the key to well-designed, polished software is an extensive plan before any code is written. The plan lets him see what Claude intends to build, choose between options, adjust it, and only then have it built. Two things make that work, and the page has to plan both properly:

- **A carefully chosen team of sub-agents** that helps write each plan, so one session isn't doing everything.
- **A plan James can respond to.** It isn't final when it's first written: he picks options and leaves notes, the plan is revised, and only the approved plan turns into a build prompt.

## Your job

Build **one page**: a plan for building the system above. Do **not** build the section, the skill or the full framework yet. The page plans them, and it ends with a build prompt that a later session runs.

- Module id `idea-lab-plan`, label `Idea Lab · Plan`, `group: 'Personal'`. Idea Lab is a working name, so put 3 alternatives on the page.
- Put it in its own folder: `src/components/portal/modules/idea-lab-plan/`.
- **Build the page in the format it proposes.** Make it the first specimen. The components you write for it (diagram, wireframe frame, gauge, timeline, etc.) become the seed of the visual kit, which lets James judge the look by using it.

## Read first

- `registry.js` (header comment + SECTIONS)
- `house-horror-plan/` and `dream-rooms-plan/` (`content.js`, `tabs.jsx`, `build-prompt.md`, `PromptBlock.jsx`). These show the current pattern: content as data, art components, a build prompt. They also show what James wants to move away from: the tab-heavy navigation and every page having its own look.
- `specta-selecta-next/`, a private page loaded as a bundle from R2 after sign-in. It matters because of the privacy point below.
- `.claude/skills/dream-render/SKILL.md`, an example of how a skill in this repo is written.
- Your memory feedback files. Several rules apply directly: no AI-callout styling, engaging pages with no big text chunks, familiar layouts with an original look, and visual labs instead of walls of numbers.

## What the page has to plan (the chapters)

Each chapter **opens with a picture** (a diagram, wireframe or render), and the text supports it.

1. **The workflow, before and after.** Diagram: voice dump → skill → the sub-agent team investigates → feasibility → visuals → published plan → James picks options and leaves notes → revise pass → approve → build prompt → build. Show what James does at each step and what Claude does. Draw the pick → revise loop as a loop, because a plan can go round it more than once.
2. **The plan format (the standard).** Propose the fixed spine of chapters every idea plan gets, and how the spine adapts to the type of idea (app/website, game, business, physical or personal project, research). For example, the business chapters only appear for business ideas. The spine has to cover:
   - the idea in one picture
   - the problem and who it's for
   - **feasibility**, as a visual verdict: effort, cost, risk, unknowns, and spikes to de-risk
   - what it looks like: wireframes of the key screens, or renders
   - how it works: an architecture and data-flow diagram
   - a pages and features map: a sitemap or user flow
   - hosting and deploy, with a monthly-cost visual
   - for business ideas: the market and competitor map, pricing, go-to-market and marketing channels
   - the build path: milestones on a timeline
   - decisions for James: each big decision (stack, storage, look, scope and so on) is shown as 2–3 options drawn side by side, with a recommended default and a note field
   - the build prompt, written only from the approved plan and the options James picked
3. **The visual kit.** List every component the renderer needs, and draw each one small on the page: device frames and wireframe primitives, an architecture diagram, a flow/sitemap, a feasibility gauge, a cost chart, a timeline, a 2×2 competitor map, a **decision picker** (2–3 options side by side, a recommended marker, a note field and a picked state), a **sub-agent roster** diagram, a **plan status** marker (draft, revised, approved), and so on. Also cover **how renders get made** for each idea type: live HTML/CSS mock screens, headless-Edge screenshots (`puppeteer-core` + local Edge already work here), Blender for physical or 3D ideas (a kit already exists in this repo), and PixelLab for game art. Recommend a default for each type.
4. **The data shape.** A plan is data (JSON plus assets) and the renderer is code. Show the schema as a diagram, not as a code dump. The data shape is what lets the skill write plans reliably. It must also hold the loop: each decision's options, James's picks and notes, the plan's status and revision history, and which sub-agent produced which section. Show where picks and notes are saved. They come from James's browser and have to be readable by the next Claude session, so they can't live only in localStorage.
5. **Privacy and storage. Decide this one carefully.** The repo is **public on GitHub**, so anything committed as source, including the site's JS bundle, is readable by anyone. Unreleased business ideas shouldn't leak. Compare three options and recommend one:
   - (a) commit plans as source, as today
   - (b) a private bundle per plan, like `specta-selecta-next`
   - (c) public renderer + plan JSON/assets in R2 or Supabase, behind the Worker and the portal password
6. **The skill.** Cover:
   - name and triggers
   - **intake of a messy voice transcript**: restate it as "what I heard", ask at most 3 clarifying questions, or decide not to ask any
   - **the sub-agent team.** The skill plans with a small, deliberately chosen team rather than one session doing everything. Propose the roster and draw it, then for each member say what goes in its brief, what it returns and why it earns its place. A starting point to refine:
     - research scout: competitors, pricing and hosting costs (WebSearch)
     - reuse scout: what James already has that fits (the repo, memory, the vault). He has a lot: Cloudflare Workers/DOs, Supabase, `mcp-portal`, the Blender kit, PixelLab, portal auth.
     - architect: architecture, data flow, hosting and monthly cost
     - designer: wireframes of the key screens in 2–3 genuinely different directions, which become options James picks from
     - sceptic: a fresh-context reviewer given the draft plan but not the reasoning behind it, whose job is to find what's wrong, missing or infeasible

     The main session is the editor: it writes each brief, merges what comes back, judges conflicts and writes the plan data. Show which agents run in parallel and which in sequence, the rough token cost per plan, and which agents a small idea skips. Keep the team small, and cut any member that can't justify its cost.
   - the feasibility verdict
   - generating the visuals
   - writing the plan data
   - a **checker script**: schema valid, every chapter has a visual, a word cap per text block
   - a headless screenshot review at desktop and phone widths
   - publishing, then the vault note and memory
   - **the revise pass**: James runs the skill again on a plan ("revise plan X"). It reads his picks and notes, re-runs only the agents it needs, updates the plan and moves the status to revised
   - **the approve step**: it freezes the plan and writes the build prompt from the options James picked. Building starts only after approval
   - Also judge a phone-only quick capture: a `save_idea` tool on the existing `mcp-portal` MCP, so James can dictate in the Claude mobile app and a Claude Code session expands it later. Worth it or not?
7. **The new section.** Its name and icon. Its index page: a gallery of ideas with hero thumbnails and a status (captured, planned, building, shelved). Whether the existing plan pages migrate into it or stay where they are.
8. **Build path.** Phased milestones on a timeline, ending in the `build-prompt.md` shown in a copy block, matching the repo convention.
9. **A worked specimen.** Show a short example plan in the new format, so James can see what the skill would produce. Use a **made-up**, clearly labelled idea that exercises the business chapter, for example a small local-business app. Don't use a real private idea, because this page is public source.

Put the open decisions on the page with your recommended defaults: name, storage, quick capture, migration, default render tools, and where the skill lives (repo or user level). Don't stop to ask. Make the sensible call, and record it on the page as a decision James can override. Draw these with the decision picker, so James can try it on this page. For now, picks can be saved locally (localStorage wrapped in try/catch). Wiring real storage belongs in the build.

## Design brief

- **One styled scroll.** No tabs, sub-tabs or segment switchers. A slim sticky chapter rail or progress line is the only navigation.
- **Picture first, always.** About 70% of every screen should be visual. A text block is at most ~40 words, and there are never two text blocks in a row.
- **Real visuals.** Diagrams are real SVG built from the kit. Wireframes are real mock screens, not grey boxes labelled "image". Where a render helps (the specimen's hero, for example), make a real one.
- **Motion.** GSAP (already a dependency) with ScrollTrigger reveals that build each diagram up as you scroll. Respect `prefers-reduced-motion`.
- **Look.** An original look, not the existing plan pages' styling. Stick to familiar editorial layout conventions and make it original through type, colour and the drawings. Follow the memory rules: no coloured rounded left-border callout boxes and no filled pills. Mark tone with labelled dots on ruled layouts.
- It works in the portal's light and dark themes and at phone width (390 px) with no horizontal scroll.
- Scope the CSS to the module, like the other plan pages.

## Done means

- The page renders at `/portal/idea-lab-plan`.
- Lint passes on the module folder, and `npm run build` passes.
- You've taken headless screenshots at 1440 px and 390 px in both themes and looked at them yourself. To get past the portal sign-in headlessly, copy the pattern in `tools/dev-setup/page-check.mjs`: it seeds a mock `portal_auth` session and `portal:theme` before the page loads. Put your check script in `tools/idea-lab-plan/`.
- You've fixed what looked wrong, then shot again. Once your own pass is clean, send the screenshots to a fresh-context sub-agent for a design review (give it the screenshots and the design brief, not your reasoning), then fix what it finds.
- Commit on `main` with a `portal: …` message. **Stage only your own files**, because the working tree already has unrelated changes.
- Don't push or deploy.
- Update the vault note and add a memory pointer, as CLAUDE.md and the memory system require.
- End with a short report for James to read when he's back: what was built, the screenshot paths, any calls you made that he might want to override, and a note that push and deploy wait for his OK.
