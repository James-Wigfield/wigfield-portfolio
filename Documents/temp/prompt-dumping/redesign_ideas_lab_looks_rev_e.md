# Ideas Lab plan · rev E: redraw the three site looks (white paper, typewriter, minimal)

You're a fresh Claude Code session in `C:\Users\james\Documents\personal-projects\wigfield-portfolio`. Following CLAUDE.md, start by reading the vault note `C:\Users\james\Documents\james-claude-brain\01-Active-Projects\idea-lab.md` and the memory files `project_idea_lab.md` and `feedback_paper_pen_aesthetic.md`.

**Work autonomously from start to finish. Don't ask James anything.** Make sensible calls and write them down. You're authorised to:
- commit;
- push to `origin main`;
- deploy the site (`npm run deploy`).

Stop only once rev E is live and verified, then give James a short report: a few bullets, no essay.

## What this is

`/portal/idea-lab-plan` is a plan page for **Ideas Lab**, a future standalone site where James jots ideas from his phone and Claude turns them into visual plan pages. The page source is `src/components/portal/modules/idea-lab-plan/`.

Chapter 02 ("The site") shows **three looks** for that future site, each drawn as real React screens (`siteMocks.jsx`, `site-mocks.css`, `paper.jsx`, `sketch.js`). Each look has four screens:
- home (desktop);
- new idea (phone);
- inbox (phone);
- **an idea's plan page** (desktop). This is the most important one: it's what James will read every time an idea is planned.

Chapter 02 also has pencil wireframes of the layouts (figure 2.2) and a "look" decision with drawn option art in `art.jsx` (`look-a/b/c`, `lay-*`).

Rev D (now live, commit `b3311d3`) drew the looks as A Sketchbook, B Drafting sheet and C Paper console. **James rejected all three as cluttered and "AI-sloppy".** Rev E replaces them with three new options.

## James's brief for rev E (follow it exactly)

1. **Font:** the site is primarily the **typewriter font from his DJ software redesign: Courier Prime.** It's on Google Fonts; load it in `site-mocks.css` with `@import`, or copy `Documents/specta-selecta/redesign/d2/fonts/cp-400.woff2` and `cp-700.woff2`. A second face is allowed only if it is quiet and clearly secondary.
2. **Background:** **white, plain paper with a hyper-realistic texture**:
   - real tooth and grain, faint fibres, the slight unevenness of a real sheet;
   - no grid, no dots, no ruled lines, no cream or brown tint;
   - it must read as photographed paper, not a flat colour with noise on top.
3. **White space and minimalism.** Generous margins, few elements per screen, a clear reading order. James's test: if he opened a planned idea and saw rev D's sketchbook, he'd be "put off instantly trying to comprehend what's going on". The idea page must be readable at a glance.
4. **Colour, minimal:** ink black and greys, plus at most one or two accents used sparingly. No rainbow of tabs, tape, highlighters or stickers.
5. **Headings must never sound like AI website headings.** "What's the idea?" is the example he hates. Avoid:
   - question headings;
   - cute or rhetorical lines ("Let's…", "Your ideas, reimagined", "Unlock…", "Everything you need…");
   - marketing tone.

   Use plain labels the way a typed document or software does: "New idea", "Inbox", "Proof", "At a glance", "Stages", "Design options". This applies to every word on every screen and to the new copy in `content.js`.
6. **No handwriting in body text, anywhere.** No Caveat or Patrick Hand for UI text, ideas, notes or labels.
7. **Handwritten feel only in architectural drawings and diagrams**, such as a flowchart of how a system's parts talk to each other. The style he wants is **the diagram style from rev D's Drafting sheet**: blue construction-pencil and ink lines that wobble, numbered balloons, dimension lines. He also likes **the drawings in rev D's Paper console** (the sketched knobs, faders and waveform). Reuse `sketch.js` and the `PaperDefs` filters for these. **Take nothing else** from rev D: not its frames, zone letters, title blocks, tabs, tape, stickers, highlighters, rotated cards or cork colours.
8. **Images of the idea itself, embedded stylishly.** Idea pages will carry many wireframes, UI mock-ups and 3D renders of whatever the idea is: a website, an app, software, a game, a physical thing. **These images don't follow the site's style; they're pictures of the idea.** How they sit on the paper matters most of all; James stressed it more than once. Examples:
   - a full-bleed plate with a fine caption line;
   - a print tipped onto the page with a real, soft shadow;
   - a framed figure with a figure number;
   - a device on the paper.

   Use **real image assets**, not CSS boxes pretending:
   - Shoot the specimen's app screens (`specimen/ProofScreens.jsx`, e.g. `ProofList`, `ProofTray`, `ProofBakeSheet`) to PNG/WebP with headless Edge (pattern: `tools/idea-lab-plan/out/shootel.mjs` or `tools/idea-lab-plan/page-check.mjs`; puppeteer-core + `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`).
   - Use the existing Blender render `specimen/proof-hero.webp`.
   - Optionally make one more render with the repo's headless Blender kit if it's quick.

   Commit the assets beside the specimen. They're made-up specimens, so this is fine.
9. **Three options again**, meaningfully different from each other in composition, layout and how images and diagrams are embedded, all under the rules above. Suggested starting points, which you may replace with better ones:
   - **(A) Manuscript:** one centred typed column, like a typed report; figures as numbered plates.
   - **(B) Margin notes:** a text column with a wide right margin for sidenotes, small diagrams and figure captions; images break out full width.
   - **(C) Instrument:** a calm, minimal take on the console idea, with sketched instruments (faders, meters, a waveform of the stages) as the only drawings, and lots of white space around them.

   Give each option a plain, non-AI name.
10. **Wireframes (figure 2.2):** redo them to match: minimal, white paper, the drafting-sheet pencil line. Keep the three layouts (capture first, board first, console) unless the new options suggest better ones, and keep `content.js` `DECISIONS` `layout` in step.

## Process (use sub-agents)

1. **Read first:**
   - `siteMocks.jsx`, `site-mocks.css`, `paper.jsx`, `sketch.js`, `content.js` (`LOOKS`, `DECISIONS` look/layout, `SITE_TEXT`, `WIRE_TEXT`);
   - `chapters.jsx` (`Site`, `Capture`; the `Revisions` list in `BuildPath`);
   - `art.jsx` (`look-*`, `lay-*`);
   - `tools/idea-lab-plan/page-check.mjs`.

   The plan page's own look (`idea-lab-plan.css`, `.ilp-*`) is **out of scope**; only the mock-ups of the future site change.
2. **Write a one-page design brief** for the three options: type scale, spacing scale, colour tokens, the paper recipe, how images are embedded, and the diagram style. Put it in `Documents/temp/ideas-lab-rev-e-brief.md`.
3. **Build** all three options: every screen, the wireframes and the decision art. Remove rev D's look code you no longer use. The new paper recipe must be white and hyper-real; tune it by eye on screenshots, at 100% zoom and zoomed in.
4. **Review with fresh-context sub-agents** (spawn them with the Agent tool; give each **only** James's brief above, verbatim, plus the screenshot paths, never your own reasoning). Run three in parallel:
   - **Brief checker:** goes through the 10 points one by one, pass or fail with evidence, for each option and screen.
   - **First-time reader:** looks only at each option's idea page (desktop) and says what the idea is, what to do next, and where the eye goes first. Flag anything cluttered, confusing or "AI-sloppy".
   - **Copy reviewer:** reads every visible word in the mock-ups (extract the text with puppeteer) and flags AI-sounding headings or lines, handwriting used for text, and anything not plain.

   Fix what they find, re-shoot, and run the reviewers again until all three pass. Aim for two rounds; stop at four.
5. **Update the plan page:**
   - `content.js` `LOOKS` and the `look` decision option labels and lines (plain names), plus `SITE_TEXT` if it no longer fits;
   - a rev E entry in `chapters.jsx` `Revisions` ("Your notes: …", one line of what changed);
   - `META.rev` set to `'E'`;
   - the footer and the stage-card status set to `rev E`;
   - `page-check.mjs`: it asserts the tab name `'Paper console'` for look C; update it to the new C name.
6. **Checks (all must pass):**
   - `npx eslint src/components/portal/modules/idea-lab-plan tools/idea-lab-plan`;
   - `node tools/idea-lab-plan/check-plan.mjs`;
   - `SITE_URL=http://localhost:<port> node tools/idea-lab-plan/page-check.mjs <outDir>`, with your own Vite running in the worktree (`npx vite --port 5199 --strictPort`; 5197 and 5198 may be taken). The checks cover jade, coral and arcade themes at 1440 and 390 px, with no horizontal scroll and a clean console.
   - Look at the 390 px screenshots yourself.
7. **Ship:** commit, push, deploy, verify (see the next section).
8. **Record it:**
   - the vault note: a "Rev E" section above "Rev D", and the status line;
   - memory `project_idea_lab.md`: the rev E commit and worker;
   - memory `feedback_paper_pen_aesthetic.md`: James's refined taste, i.e. white textured paper, Courier Prime, minimal, no handwriting in text, hand-drawn only for diagrams, images embedded beautifully, no AI-style headings. Update the existing file; don't add a duplicate.

## Ship (how this repo deploys)

- The main checkout has unrelated uncommitted changes. **Work in the clean worktree** `C:\Users\james\Documents\personal-projects\wigfield-portfolio\.claude\worktrees\mr-deploy` (detached at `b3311d3` = `main`). Run `git -C <worktree> status` first; if it isn't at `origin/main`, `git checkout --detach origin/main` after a fetch.
- Commit only the idea-lab-plan module, its new assets and `tools/idea-lab-plan/*` changes. The message follows `portal: Idea Lab · Plan rev E, …` and ends with the attribution lines from your system reminder.
- `git push origin HEAD:main`.
- Fast-forward the main checkout: `git -C C:\Users\james\Documents\personal-projects\wigfield-portfolio merge --ff-only <sha>`.
- From the worktree: `npm run deploy`. Note the Worker Version ID.
- Verify it's live: fetch `https://jameswigfield.com/`, find `assets/index-*.js`, and grep it for a string unique to rev E (e.g. the new look C name).

## Gotchas learned in rev D

- Files in the worktree may be CRLF. `git core.autocrlf=true`, so converting edited files to LF is harmless.
- Use the Edit tool or small Python scripts for edits; Bash heredocs mangle quotes and backslashes.
- An SVG filter on a zero-width path (a perfectly straight vertical or horizontal line) renders **nothing**. Use thin rects, or give the line a little jitter.
- The portal's global `svg { max-width: 100% }` squashes absolutely positioned overlay SVGs; set `max-width: none` on them.
- Desktop mock screens are laid out at a fixed 1080 px and zoomed to fit (`Scaled`). page-check exempts SVG text inside `.ilx-scaled` from the minimum-size rule; keep it that way.
- Element screenshots show the portal's sticky top bar as a "Plan" band across the image. That's a screenshot artifact, not a bug. To avoid it, hide `.portal__topbar` in the shot script.
- `react-hooks/immutability` lint: don't reassign variables inside render loops.
- James's standing design rules:
  - no coloured rounded left-border callout boxes;
  - no filled status pills;
  - familiar layouts with an original look;
  - visual first, never walls of text.

## Done means

- Three new options live on `/portal/idea-lab-plan`, chapter 02, all following the brief.
- The reviewers passed.
- All checks green.
- Deployed and verified.
- Vault and memory updated.
- A five-bullet report to James: the three option names, one line each, the commit, and anything you decided that he might want to change.
