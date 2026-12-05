# Plan page: a horror game set in my own house (12B Fletcher St → Unreal Engine 5.8)

You're in `C:\Users\james\Documents\personal-projects\wigfield-portfolio`, a Vite + React 19 SPA served by a Cloudflare Worker, with a private portal at `/portal`. Read `CLAUDE.md` first and do what it asks. It points at my Obsidian vault, `C:\Users\james\Documents\james-claude-brain`. Read `01-Active-Projects/memory-rooms.md` there, especially the 12B Fletcher St sections.

## The idea

12B Fletcher St is my real home. Memory Rooms (`/memories`) already has it as a 3D model, built from the builder's plans with a headless Blender kit. The model covers both levels, the exterior and four furnished rooms: The Batcave, the Foyer, Upstairs Living and the Library Hallway. I want to turn it into a **first-person horror game in Unreal Engine**, made to the standard of a professionally developed horror game.

My starting idea (push it further): the house stands alone in an old, wrong forest at night. Something out there wants in. I run through my own house locking doors and windows and listening, and once it's inside, I hide. The forest is a starting point. If you find a setting that's scarier, propose it and say why.

Claude has made horror games for me before, in three.js on the web. None of them were scary. This one has to be. It also has to look like a real game, not cheap procedural shapes or "AI render" mush.

## What this session makes

This session **plans the game and doesn't build it**. It produces:

1. **A plan page in my portal** at `/portal/house-horror-plan`, in the **Personal** group. It's short and to the point, tabbed, and led by well-designed wireframes that show what the game will look and feel like.
2. **`build-prompt.md`**: the brief for a later session that builds the first playable slice in Unreal. It sits in a copyable drawer at the top of the page, as on the other plan pages.

The horror game is the main event. The last tab is **three more ideas** for what else my house's 3D model could become. They're rough, but each gets a picture.

## What you have to work with (verify all of it)

- **The house** is in `memory-rooms-work/b-001c25b7-a2bd-4d71-a476-739b941f8f69/`, which is git-ignored:
  - `building.json` is the traced plan. It has 25 rooms, 2 stairs, the roof, the site and 53 openings: 31 windows, 16 doors, 5 cased openings and the garage door.
  - It also holds the level and exterior GLBs and `exterior/room.blend`.
  - The kit that builds the house is in `tools/memory-rooms/` (`build-building.mjs` and `tools/memory-rooms/blender/`). The `memory-render` skill in `.claude/skills/` explains the pipeline.
  - The source plans and photos are in `Documents/memory-rooms/assets/`.
  - **Watch out:** the web GLBs have their lighting **baked into the textures**, and they're sized for phones. Treat them as a reference, not as game assets. Work out what a game-ready house needs: real PBR materials, doors and windows as separate interactive actors, every room furnished, LODs or Nanite, and collision. Then work out how far the existing kit and `building.json` get you.
- **Unreal Engine 5.8** is at `C:\Program Files\Epic Games\UE_5.8\`, and **Blender 5.2** is at `C:\Program Files\Blender Foundation\Blender 5.2\`.
- **A previous Unreal game Claude built** is at `C:\Users\james\Documents\Unreal Projects\Portara2 5.8 - 2 5.8\`. Read `BUILD_LOG.md`, `HANDOFF_TRAVERSAL.md` and `Tools/` (`ue.py`, `shot.py`).
  - That build drove the editor through Epic's ModelContextProtocol plugin and Python remote execution. It built a kit in headless Blender, imported it with Nanite, used PCG, retargeted animation and took screenshots with HighResShot.
  - Its log records the traps: the editor stops rendering when it isn't the foreground app, and `unreal.Rotator` takes its arguments in an unexpected order.
  - **Read only.** Never open, save or change any project in `Unreal Projects/`.

## How to work

- **Use subagents freely**, in parallel, for the investigation. Brief each one fully, because the brief is all it knows. A sensible split:
  1. **House audit.** What exists and what's game-ready. Read the floor plan as gameplay: which openings face outside, sight lines, the stairs, the double-height foyer void, dead ends and natural hiding spots. Work out the rebuild pipeline from Blender to Unreal.
  2. **Unreal toolchain**, from files and docs only, without launching the editor. What the Portara project proved and what failed. What 5.8 offers a horror game: Lumen, volumetric fog, MetaSounds, StateTree or behaviour trees, AI perception, PCG for the forest and Nanite foliage. How Claude drives it all from the command line.
  3. **Horror craft research** (web). Why the scariest games work: tension and release, an AI director, the unseen threat, sound as the main weapon, rules the monster follows, the player's vulnerability, light and darkness, and a familiar space turned uncanny. Learn from released games, but design something original. The creature, world and story must be new, not a copy of any game.
  4. **Art, assets and audio.** Where professional-quality assets come from for a solo build: Fab/Megascans, Blender-made or bought. Check licences and costs. Cover the creature (modelling, rigging and animation, the hardest part, so be honest) and the sound (sources, binaural and spatial audio).
- **No Unreal Editor in this session.** C: has only about 14 GB free, and a new Unreal project plus its shader cache could fill it. So don't launch Unreal and don't create any Unreal project. Plan the Unreal side from the docs, the Portara files and the web.
- **Prove the look instead of describing it.** Use headless Blender Cycles, which needs no project and little disk space. Spend about an hour on this:
  - Copy the real house geometry into your scratch folder and light it at night: moonlight, volumetric fog, a treeline and one lit window.
  - Render 2–4 frames, including an exterior key shot and one first-person interior shot.
  - Put the best frames on the page, labelled as a look test rather than final art or Unreal output. A dull or cheap-looking render does more harm than none. If the frames aren't good, use a designed wireframe and say what the test showed.
  - Keep the scripts and outputs under `tools/house-horror-plan/`, and keep the renders small (WebP).
- **Critique with a fresh subagent.** Give it the build prompt and page screenshots, but not your opinion. Ask it three questions: *Would this actually scare someone? Where does it read like a cheap indie or AI-made game? What can't Claude build driving Unreal alone?* Then revise.

## The game design: what the plan must answer

Keep it tight on the page, but decide these:

- **The hook and title.** A working title and a one-line pitch. Why is the house in the forest? Keep the story minimal and suggestive.
- **The creature.** What it is, what it wants, how it moves and what it sounds like. The **rules** it follows, which the player learns. How it hunts: sight, hearing, and memory of where you hid last time. One strong silhouette.
- **The night loop.** How a night runs from setup to dawn, and how a run builds across nights (how many, how they escalate). Show the tension curve the AI director aims for.
- **The core verbs.** Lock, barricade, listen, look, hide, run, plus anything else, and how each one feels. Are door handles physical? Can you hold a door shut? Treat the house's real 53 openings as the board: which can be locked, which can break, and which the creature tests first.
- **Fear design.** What exactly scares, beat by beat. Prefer dread and anticipation to cheap jump scares. Use the fact that it's **my own home**: the rooms I actually sleep in, made wrong.
- **The look.** Lighting, colour, camera (FOV, sway, lens), post-processing (grain, exposure) and the HUD, which should be as small as possible and ideally diegetic (part of the world, like a phone screen or a torch).
- **The sound.** It's half the game: room tone, the house settling, the weather, the creature's tells, spatial audio and silence.
- **Honest scope.** What Claude, Unreal and Blender can build well, and what needs bought or hand-made assets. Define the first playable slice: one night, the house, the forest edge, the creature, locking and hiding. List the milestones after it.

Test these ideas against the house. Beat them if you can, and check each one against `building.json` before you use it:
- The creature learns your habits across nights. The doors you lock first are the ones it tries last.
- It imitates the house's own sounds: the garage door, a knock at the front door, a voice from upstairs.
- The double-height foyer void means it can see you on the landing from below.
- The lights are inside but the fuse box is in the garage, which forces a trip to the weakest side of the house.
- Playing it late at night inside the real house, with headphones.

## The page

Copy the pattern of the existing plan pages:
- `src/components/portal/modules/dream-rooms-plan/` and `memory-rooms-plan/`. The shell goes prompt drawer → hero → numbered top tabs → panel, with deep links through `usePortalRoute`. `PromptBlock.jsx` is the drawer, `build-prompt.md` is imported `?raw`, the words live in `content.js` and the SVG in `art.jsx`.
- `tools/dream-rooms-plan/page-check.mjs` for the checks.

Make a sibling module at `src/components/portal/modules/house-horror-plan/` with its own CSS prefix, `hhp-`. Register it in `src/components/portal/registry.js` with id `house-horror-plan`, group `Personal`, and the label "<working title> · Plan". Add an icon to `src/components/portal/icons.jsx` if none fits. Copy shared components into the new folder rather than importing them from another module.

Suggested tabs (reshape them if the content wants it). Keep it short: every tab leads with its picture, and its words take under a minute to read.

1. **Pitch**: the title, the one-line pitch, the key art frame, and the 4–6 big calls, each with a one-line reason.
2. **The night**: the night loop and tension curve, the core verbs and the creature's rules.
3. **Look & sound**: the aesthetic frames (first-person gameplay, hiding, the creature in silhouette, the title screen) and the engine proof.
4. **The house**: the floor plan as the game board, and the pipeline from the Memory Rooms model to an Unreal level. The board shows both levels, the openings by kind and state, the creature's routes outside and the hiding spots.
5. **Build plan**: the tooling, the first slice and its "done" criteria, the milestones, the risks, and **the questions I need to answer**, each with your recommendation.
6. **Three more ideas**: see below.

**The wireframes are the point of the page**, so make them look designed. Use cinematic frames (for example 2.39:1) with annotation rails, a disciplined palette, and real composition and lighting cues: where the light falls, what's in shadow, where the eye goes. They should feel like a studio's pre-production boards, not boxes with labels. Include at least:
- the key art;
- an in-game first-person frame showing its HUD (or the lack of one);
- a hiding frame;
- the creature silhouette sheet;
- the house-as-board diagram;
- the night timeline.

## Three more ideas (last tab)

Give three more things my house's 3D model could become. Each gets one picture and a few lines: the experience, why it's worth doing, how it would be built and the hard part. The picture is a designed frame. Add a quick real render only if it's cheap.

- One is my idea: **the house as a penthouse at the top of a tower in a cyberpunk city.** I'd load it up late at night to feel like I live there, with rain on the glass, the city below and the time of day following mine. It should feel premium, like a well-made game, not a generic neon render.
- The other two are yours. Make them unexpected and personal, not obvious (not "a VR tour").

## Rules

- **Git:** stay on the current branch, and don't create branches or worktrees. That goes for subagents too. **Don't commit, push or deploy.** I'll review it first.
- **Other people's uncommitted work is in the tree** (Memory Rooms, Dream Rooms). Don't touch, stage, format or revert it.
  - The only existing files you may edit are `registry.js` and `icons.jsx`.
  - Don't change any Memory Rooms code or data, or any file in `memory-rooms-work/`. Copy what you need into your own scratch folders.
- **The repo and the site's JavaScript bundle are public**, portal pages included. This is my real home, so:
  - keep the full address (street and suburb) out of shipped code and images;
  - put no real security details on the page: no alarms, lock types or spare keys. The game's doors are game doors.
  - Night frames of the house in a forest are fine.
- **Work autonomously to the end.** Don't stop to ask or wait for approval, and don't use plan mode or AskUserQuestion. When something is unclear, make a sensible call, put it on the page as an open question with your recommendation, and carry on. Tell every subagent the same.
- Run the dev server and Blender in the background, and close them when you've finished. Don't use port 8787. Don't launch Unreal (see "How to work").

## Style (my standing preferences)

- Top tabs, no long scroll, and never big blocks of text.
- No coloured rounded callout boxes with a left border, and no filled pills. Mark tone with a labelled dot on ruled, editorial layouts.
- Each visual gets one idea across in 5 seconds: picture first, detail in a drawer, and at most 3 controls on anything interactive.
- Code blocks get the VS Code look, as in `PromptBlock`.
- Use the portal's theme tokens so the page reads in all 3 themes (jade, coral, arcade). The frames themselves can be dark. A quiet touch of atmosphere is welcome, such as grain or slow fog in the hero. Nothing gimmicky.
- Plain, short sentences: Australian English, active voice, and no jargon without a gloss.

## build-prompt.md

Write it for a fresh, **unattended** Unreal build session. It should cover:
- what the game is, and the decisions already made (numbered);
- the toolchain and how Claude drives the editor, including the Portara traps;
- the house pipeline from `building.json` to a game-ready level;
- the systems for the first slice: doors and windows, the creature's AI and the director, hiding, sound and lighting;
- the asset plan, and the phased build with "done" criteria;
- how to verify: in-editor shots, a scripted playthrough, and a critic pass on "is it scary";
- a `DECISIONS.md` log;
- where the project lives: a new Unreal project, never one of the Portara ones;
- a disk-space gate as step 0: estimate how much space the project and its caches need, and stop and tell me if C: has less free.

## Checks

Write `tools/house-horror-plan/page-check.mjs`, modelled on the Dream Rooms one. It checks:
- every tab and its deep link;
- the drawer, and that Copy gives the exact `build-prompt.md` text;
- no horizontal scroll at 390 px, and no left-border callouts;
- zero console errors or warnings;
- screenshots of every tab in all 3 themes at 1440 and 390 px.

Then have a fresh subagent review the screenshots for the worst visual problems, including anything that looks cheap, and fix them. `npm run build` must pass, and your files must be lint-clean.

## When you're done

- Update the vault. Write a project note, `01-Active-Projects/<title-slug>.md`, and a dev log, `03-Dev-Logs/<date>-<slug>-plan.md`. Link them with [[wikilinks]] to `memory-rooms`, `wigfield-portfolio-management-portal`, any Unreal notes and the tech involved. Add a line to the portal note.
- Then give me a short summary:
  - the title and pitch, and the 4–6 big calls;
  - what you proved on this PC, with the frames;
  - the honest scope;
  - the questions I need to answer;
  - how to open the page: `npx vite`, then `/portal/house-horror-plan`.

  That summary ends the session. Don't start building the game.
