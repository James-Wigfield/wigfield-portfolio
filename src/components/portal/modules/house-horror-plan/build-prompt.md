# Build: Second Breath, one milestone at a time (Unreal Engine 5.8)

You are a fresh Claude Code session working **unattended**. You are building **Second Breath**: a first-person horror game set in James's real house, which the Memory Rooms tool has already modelled. The plan, with its boards, lives at `/portal/house-horror-plan` in `C:\Users\james\Documents\personal-projects\wigfield-portfolio` (`src/components/portal/modules/house-horror-plan/`). Read `content.js` there first. Where it disagrees with this prompt, this prompt wins.

**One milestone per session.**
- Start with the resume protocol in §2.
- Do the next unfinished milestone in §8, and stop at its end, or at 8 hours of wall clock, whichever comes first.
- Before you stop, write `HANDOFF.md`.
- Work without stopping to ask. Don't use plan mode or AskUserQuestion. When something is unclear, make the sensible call, log it in `DECISIONS.md` and carry on.
- After three failed attempts at a subsystem, stub it, log it and move on.
- Stop early only at the gates in §3.

## 0. James's answers (he edits these before pasting; the defaults are the plan's recommendations)

```
DISK_FREED          = no      # yes once C: has at least 22 GB free
PROJECT_CREATED     = no      # yes once he has made the project (step 3.2)
PROJECT_DIR         = C:\Users\james\Documents\Unreal Projects\QuietHours
KEEP_DISPLAY_AWAKE  = no      # yes lets you run: powercfg /change monitor-timeout-ac 0 (set it back to 15 at the end). Needed from M2 on.
PLAY_SEAT           = den desk, facing the stacker   # where he sits to play and which way he faces; Night 2 starts there
MIC_OPT_IN          = yes     # the creature can hear his real room (opt-in in the game, calibrated)
HOME_LAYER          = no      # yes: a git-ignored, never-packaged sublevel with his real things in it
BUDGET_AUD          = 150     # 0 | 150 | 600 (see §7)
FAB_ASSETS_READY    = no      # yes once he has claimed and added the §7 assets to the project
PHONE_CLIPS_READY   = no      # yes once his six body clips are in PROJECT_DIR\SourceArt\Mocap
RECORDING_DAY_DONE  = no      # yes once the house recordings are in PROJECT_DIR\SourceAudio\House
```

## 1. What the game is, and what's already decided

**Pitch.** Every other house on your street has gone dark. Yours is the last one with someone still in it, and something outside has been practising how to be you.

1. **Setting.** The real house on a short street of generic, dark, empty houses at 3 a.m. Each night the bush (pale gums) takes one more house back. On Night 5 there is no street, only bush. The first slice is Night 2.
2. **The creature ("the Understudy" internally; never named in the game).** It learns a household until it can be that household.
   - **At a distance it looks like the player:** the same hoodie, trackpants and socks, standing the way the player just stood.
   - **Up close it is wrong:** a 2.15 m mesh, arms a little long, and it doesn't blink. It ducks every 2.04 m door head (an animation triggered near doors). Its capsule and nav agent height stay at 1.95 m or less, so it can path through doors.
   - **When the torch lands on it,** it turns its face to the wall and holds still, the way the player was standing.
   - It is never a lit close-up.
3. **Its rules.** These are never written anywhere in the game; the player infers them.
   1. A locked door turns it away from that door, not from the house.
   2. It sees into lit rooms through glass. In the dark it finds you only within 2 m.
   3. **It always gets in, where it last saw or heard you.** A lock click is a sound.
   4. While the power is on, it can use the house's machines, including the roller door.
   5. It copies only sounds it heard tonight. **The readable tell is the wrong place**: your knock from the garage, the steel stair ringing with nobody on it.
   6. It checks your last hiding place first and tries your last-locked door first. Each night it keeps one room, left lit and arranged; going into a kept room counts as a catch.
4. **No safe room, no safe strategy.**
   - Inside doors close but never lock.
   - Holding a door shut works, but it now knows exactly where you are: it goes quiet and tries another way. There is no tug-of-war minigame.
   - Rewrite every test around this. "Lock everything, lights off, silent" still ends with it inside, where it last heard you.
5. **The game never reads itself out.**
   - The phone's lock screen shows only the time and date. There is no countdown; dawn comes at 5:40 ± 3 min.
   - Each beat is jittered ± 75 s and shuffled within its phase, every run, from a logged seed.
   - Relax windows are random, 20–70 s.
   - Room-tone dropouts last 5–20 s and one in three is innocent (the fridge compressor cycling).
   - The second breath (0.25 s behind the player's breath, within 4 m) fires on about half of the qualifying moments.
   - Nights are not numbered on screen. Continue shows the date.
6. **Sealed beats.** Write `SEALED-beats.md` in `PROJECT_DIR\Sealed\` with three Night 2 beats and one behaviour that James hasn't seen, and build them in. James has agreed not to open that folder. Never print sealed content in logs, handoffs or chat.
7. **It starts where James sits.** Night 2 opens at `PLAY_SEAT`, facing the same way.
   - It opens in trouble: the roller door motor runs, and that is what woke you.
   - The streetlights go out **where the creature actually walks**, on its way from the far end of the street, so lock-up is a race.
   - With `MIC_OPT_IN`, an Audio Capture envelope above a calibrated threshold calls `MakeNoise` at the player's position. Calibrate silence on the first screen. Check first that the AudioCapture plugin is on by default in 5.8. If enabling it would create a temporary target, skip the mic and log it.
8. **One copy on Night 2:** a lock click it heard, replayed from a door the player never touched.
9. **The arc.** Five nights:

   | Night | What it adds | Length |
   |---|---|---|
   | 1 | Learn the street | 15 min |
   | 2 | The glass (the slice) | 22 min |
   | 3 | Copies | 22 min |
   | 4 | Your habits used against you; it keeps your bedroom | 22 min |
   | 5 | The quietest night; locks turn inside, one by one, in your order | 25 min |

   The ending: it locks you **out**. Dawn finds you on the street, phone raised, forehead almost on the glass, looking in at your lit house while someone inside does your routine.
10. **No weapons and no HUD.**
    - The phone is the only screen: time and date, and the torch. The torch has no battery. Its cost is that it shows you through glass, and its glare on the pane hides what's behind.
    - A small dot appears only when something can be used, and prompts fade after their first use.
    - The template's world-space body is hidden from the camera but **visible in night glass and shadows**: no body means no reflection, and James will notice in his own house.
11. **Doors are kinematic, not physics.**
    - Hold LMB to grab the door, which locks mouse-look.
    - Mouse movement along the door's tangent sets a damped, capped angular velocity, and a capsule sweep stops the leaf at the player.
    - Loudness comes in three bins (ease, normal, slam) from peak speed.
    - Every feel number lives in one DataAsset that James can tune.
    - Locks, latches and the power board are a 0.6 s hold that always works.
12. **Light.**
    - A lit room can be seen into from the street.
    - The power board is in the garage. This is a game choice: the real one isn't there. Nothing about the real house's services goes in the game or its files.
    - Power on: the house hums and masks your noise, and the roller door works for it.
    - Power off: dark, and your sounds carry.
13. **Look.** A cold moon against one warm practical light. Manual exposure per area. Fine grain, no chromatic aberration, low bloom, motion blur off. 82° FOV, eye height 1.65 m. Never VHS or glitch filters, pumping exposure or lens dirt.
14. **Writing.** No in-game sentence may be an aphorism, a triad or an "X, not Y". In-game text is minimal and plain.
15. **Privacy.**
    - No street name, suburb or house number anywhere.
    - No real alarms, locks, keys or services.
    - A generic street, not the real neighbours.
    - Export **no image textures** from the Memory Rooms kit; some come from photos.
    - James's real objects go only in the `HOME_LAYER` sublevel, which is git-ignored and never packaged.
16. **Engine.** Unreal 5.8.2, Blueprint only, from Epic's First Person template, Survival Horror variant.

## 2. The resume protocol (every session, first)

1. Read `PROJECT_DIR\DECISIONS.md`, `PROJECT_DIR\HANDOFF.md` and `git log --oneline -20` in `PROJECT_DIR`, if they exist.
2. Find the next unfinished milestone in §8.
3. Re-run §3.1 (the disk check) every session.
4. At the end, write `HANDOFF.md`: what works, what's next, known issues, the free disk space and the seed used for tests. Then commit locally (§10).

## 3. The gates (M0; stop if one fails)

### 3.1 Disk gate
- Measure free space on C: (`Get-PSDrive C`).
- Estimates: low **7 GB**, likely **17 GB**, high **43 GB**, plus **5 GB** kept free. Require **at least 22 GB free**.
- The breakdown (low / likely / high):
  - project shell: 0.4 / 0.6 / 1
  - DDC and shaders: 2 / 5 / 12
  - street and bush content: 1.5 / 4 / 10
  - house: 0.3 / 1 / 2
  - creature: 0.1 / 0.4 / 1.5
  - audio: 0.1 / 0.4 / 1.5
  - Saved: 0.3 / 1 / 3
  - packaging: 2 / 5 / 12
- If there is less than 22 GB, write `wigfield-portfolio\tools\house-horror\STOP-disk.md` with the numbers and what James could free:
  - older copies under `Documents\Unreal Projects\` (about 22 GB; keep the latest Portara and the pristine one);
  - a 2.36 GB backup log in `Portara2 5.8 - 2\Saved\Logs`;
  - the DDC caches (about 3 GB).

  Then **stop. Never delete anything yourself.** If the DDC is moved with `UE-LocalDataCachePath`, count only C:'s share.

### 3.2 Project gate
- `PROJECT_DIR` must exist. James makes it: New Project → Games → First Person → Blueprint → **Survival Horror** → `QuietHours`.
- If it doesn't exist, write `STOP-project.md` with those clicks and stop.
- **Never open, save or change any Portara project.** You may read them and copy scripts out of them.

### 3.3 The control channel gate
- Copy Portara's `Tools\ue.py` and `Tools\shot.py` into `PROJECT_DIR\Tools\`. Grep every copied file for `Portara` and fix each hit: `critic_shots.py` hard-codes a Portara root, and `ue.py`'s temp folder is named `portara_ue`.
- **Change `ue.py` so it requires exactly one remote node whose project name or root is `QuietHours`, and aborts otherwise.** It currently takes the first node, and both Portara projects answer on the same multicast address.
- Give QuietHours its own multicast group or port in `Config/DefaultEngine.ini` (`[/Script/PythonScriptPlugin.PythonScriptPluginSettings]`) and in `ue.py`. Never run while a Portara editor is open (check the process list for its `.uproject`).
- **Prove the Blueprint channel.** In Portara, Blueprint DSL edits went through the MCP plugin's EditorToolset.
  1. First try calling the DSL from Python; the toolset is a Python module under `Engine\Plugins\Experimental\Toolsets`.
  2. If that fails, use MCP. Put `.mcp.json` in `PROJECT_DIR` before the session starts (Claude Code can't attach a new MCP server mid-session) and start the editor with `-ModelContextProtocolStartServer`.
  3. Restart the editor once and confirm the channel comes back. If it doesn't, never restart after the gate. If it drops, switch to Python-only work (import, materials, lighting, shots) and write HANDOFF.
- **Keep every Blueprint graph's DSL source as text in `Tools\bp\`**, and rebuild Blueprints from those files, so a crash or a corrupt asset is a replay.
- Avoid user-defined structs and enums: use Name and Int constants.
- Verify the toolset plugin names in the engine (`EditorToolset` and the others) rather than assuming `AllToolsets`.

### 3.4 The toolchain gate
- The only MSVC here (14.50.35717) is on UE 5.8's banned list. So **no C++, and no runtime plugin that is off by default.**
- Remove `GameplayStateTree` from `QuietHours.uproject`, and delete the template assets that depend on it first, so the log grep stays clean.
- Strip the template's HUD widgets.
- Mark the editor-only plugins `"TargetAllowList": ["Editor"]`.
- Set the renderer:
  - Lumen with hardware ray tracing
  - MegaLights and the Light Function Atlas
  - `r.SupportLocalFogVolumes=True` and `r.VolumetricFog.LightFunction=True`
  - SM6 and TSR
- Check whether Resonance Audio ships and is on by default in 5.8. If it is, set it as the spatialiser. If enabling it creates a temporary target, fall back to engine panning with ITD plus filtering, and log it.

### 3.5 Packaging smoke test
- Run `RunUAT BuildCookRun` (Development, Win64, `-archivedirectory` outside the project) **after 3.4, and again after every plugin change**.
- If the log says "creating temporary target", remove the cause.
- Record the size, then delete Cooked, Staged and the archive.

## 4. How you drive Unreal (proven in the Portara build; read its BUILD_LOG.md, read only)

- **Python remote execution:** `python Tools/ue.py script.py`. It sends code as a temp file (any command containing `.py` is treated as a path), has a 900 s timeout, and runs one call at a time.
- **Headless batch:** `UnrealEditor-Cmd.exe QuietHours.uproject -run=pythonscript -script="abs.py" -unattended -nosplash -stdout`.
- **Blueprint compile gate:** `-run=CompileAllBlueprints -unattended -stdout`.
- **Evidence without focus:** `UnrealEditor.exe QuietHours.uproject /Game/QH/Maps/L_Night2 -game -RenderOffscreen -ResX=2560 -ResY=1440 -QHShots -log -unattended`. Python is editor-only, so build **`BP_ShotRunner`**: on `-QHShots` it walks tagged CameraActors, waits 90 frames, records a 3 s frame sequence plus one HighResShot, and quits. Convert to WebP with Pillow and delete the PNGs.

**Traps from the Portara log; obey all of them:**
1. **Foreground throttle.** It is off globally. Assert it at boot. Never minimise the editor. From M2 on, require `KEEP_DISPLAY_AWAKE=yes`, or run tests in `-game -RenderOffscreen` with a test GameMode.
2. **`unreal.Rotator(a, b, c)` is (roll, pitch, yaw).** Always use keywords.
3. **Night exposure.** Manual exposure in an unbound post-process volume.
4. **Axes.** Blender +Y lands on Unreal −Y. Check with a probe actor at a known plan corner.
5. **Materials.** If one won't compile, recreate it from scratch.
6. **PCG.** It regenerates at PIE start and loses collision. Bake to static actors.
7. **No asset edits during PIE.** An IK Rig edit during PIE crashed the editor.
8. **HighResShot.** One per frame, with the game paused.
9. **Log bloat.** A callback that throws must unregister itself. Rotate logs.
10. **Chooser tables.** Never edit them by text import.
11. **AI assets.** No script path authors StateTree, behaviour tree or EQS graphs, so the brain is a Blueprint state machine.
12. **First launch.** It compiles thousands of shaders. Poll; don't time out.
13. **Experimental features.** Nanite Foliage, the Procedural Vegetation Editor, Mesh Terrain and Lumen Lite stay out.

Every script prints `RESULT {json}` and exits non-zero on failure. After each step, grep the log since your last `MARK` for errors.

## 5. The house pipeline: building.json → a game-ready level

**Source (read only):** `wigfield-portfolio\memory-rooms-work\b-001c25b7-a2bd-4d71-a476-739b941f8f69\building.json`, with 2 levels, 25 rooms, 53 openings, 2 stairs, the roof and the site.
- The Blender kit is in `tools\memory-rooms\blender\`. The plan's board generator is `tools\house-horror-plan\board.mjs`.
- **Don't change any Memory Rooms code or data.** New code goes in `wigfield-portfolio\tools\house-horror\` and imports the kit as a library. Outputs go to `PROJECT_DIR\SourceArt\House\`.
- Never commit in the portfolio repo.

**Facts the audit checked:**
- Openings are clean holes, not booleans. Leaves and glass are separate objects (`wall__<wallId>__door<k>_leaf` / `__window<k>_glass`). Their pivots sit at the world origin.
- The kit's node-tree materials don't export. Map each material by its name (`<recipe>_<hex>`) and its `mr_material` / `mr_color` properties.
- Only 4 of 25 rooms have furniture.
- Interior walls are 9 cm and leak light in software Lumen: **game walls are 12 cm.**
  - Thicken interior walls symmetrically about the centreline, and exterior walls inward only, keeping openings centred.
  - Test: every leaf fits its opening within 1 cm.
- **Player capsule radius 25 cm; creature nav agent radius 25 cm; nav cell 5–10 cm.** The WC door is 72 cm, so the navmesh must generate through it, and the player must walk through it with the leaf open.
- Five floor-level "windows" are sliders or stackers: `mp-stacker`, `mp-slider`, `pass-sd1`, `pass-sd2`, `fam-stacker`.
- `mp-pass` and `hall-fam` are cavity sliders.
- These can't be shut: `scull-way`, `dresser-arch`, `bal-side`.
- No loops indoors: 21 rooms and 20 links form a tree.
- The external stair reaches the balcony and `fam-stacker`.
- From the foyer, the landing's north edge is visible. Behind the 1.1 m void wall, a crouched player is hidden.
- From the porch canopy, the creature can see the landing through `void-front`.

**Steps:**
1. **`game-manifest.json`.** Extend a copy of `board.mjs` to record:
   - every opening: class, hinge or track, swing, size, sill, the rooms on either side, outside zone, and how the creature reaches it;
   - hide spots and sound links (the void, the laundry chute, the stair well);
   - **the room graph** (rooms, openings, open edges, stairs), which drives sound and hearing (§6);
   - the void sight data.
2. **`build_game.py --game`.** Headless Blender with no lights, no bake and no section caps.
   - 12 cm walls, split per room.
   - Joinery unparented, with pivots at the hinge or track, named by opening id.
   - Real joinery: 2–4 panel sliders, cavity pockets, bi-folds, a sectional roller door.
   - Pre-fractured glass for the 5 floor-level sliders (Cell Fracture).
   - Box-projected metre UVs in UV0.
3. **Export FBX** in metres, Z-up, with `UCX_` boxes from the wall grid and ramp collision on both stairs.
4. **Import with Unreal Python** (Interchange or `AssetImportTask`). Nanite for props only. **Grep the import for image textures and delete any that came from the kit.**
5. **The spawner** reads the manifest and places these Blueprints at their openings: `BP_Door`, `BP_Slider`, `BP_CavitySlider`, `BP_Window`, `BP_GarageDoor`, `BP_BiFold`, `BP_HideSpot`, `BP_RoomVolume` (lights, lit state, room tone, reverb, graph node id) and `BP_LightSwitch` (beside each door's latch side; log the guesses).
6. **Materials.** Master materials and instances from Megascans, Poly Haven and ambientCG at 2K maximum, plus a wear layer and decals.
7. **Furnish** six rooms for the slice (the den, your room, the foyer, the landing, the living room, the main bedroom) and block out the rest.
   - Use the Memory Rooms furniture where it exists, procedural only.
   - Build Australian fixtures in Blender: power points, downlights, fans, a split system, flyscreens, the roller door.
   - Dress it like a lived-in home.

## 6. The systems for the slice (Night 2, "The glass")

**The level.** `L_Night2` contains:
- the house, at `PLAY_SEAT`;
- **6 generic dark houses** that are only seen through fog: wheelie bins out, a car in one driveway, letterboxes with no numbers;
- streetlights that die where it walks;
- exponential height fog and Local Fog Volumes;
- pale gums where the street ends.

**Numbers (starting values, all in one DataAsset):**

| | Value |
|---|---|
| Player walk / crouch / sprint | 1.3 / 0.7 / 3.2 m/s |
| Creature walk / pursuit | 1.1 / 3.0 m/s |
| Pursuit lasts | until perception is lost, then a random 3–8 s search |
| Catch radius | 0.8 m |
| Close sense, any light | 2 m |
| Lock click heard at | 6 m, through the room graph |
| Hold breath | 8 s |

**The player.** Built from the horror template's character, with lean (Q/E), hold-to-listen (ducks the player's own foley by about 4 dB), hold breath, footsteps by physical material, and the phone (time and date, torch).

**Openings.**
- **`BP_Door`:** kinematic drag and the three loudness bins, as in §1.11. Lock with a 0.6 s hold; check with a tap and a rattle. Holding a door shut makes it know your position. A `NavModifierComponent` area changes with state, on a navmesh set to Dynamic Modifiers Only.
- **`BP_Slider`:** panels drag along their track; lockable; glass breakable. On break, pre-fractured shards become simple physics bodies with an 8 s life, and collision and the nav modifier swap. **Only the 5 floor-level sliders can be walked through.** Windows break, but it reaches in, unlatches and walks round.
- **`BP_GarageDoor`:** motorised, works for it while the power is on.
- **`BP_PowerBoard`:** circuits for upstairs lights, downstairs lights, power points and the garage.

**The creature (`BP_Understudy` + `BP_UnderstudyAI`).**
- **Sight, written in Blueprint:** a cone, 3 rays (head, chest, feet), 5 Hz. It registers the player only if they stand in a lit `BP_RoomVolume`, have the torch on, or are within 2 m. Add a custom trace channel `QH_Sight` that glass ignores. Player interaction traces still use Visibility, which glass blocks.
- **Hearing:** `BPFL_Sound.Propagate(source, loudness)` walks the room graph from the source room. It attenuates by path length, by 0.4 per closed door and by 0.8 per pane of glass, and sets a virtual emitter at the last open opening on the path. **The same function feeds AI hearing and the player's audio**, so what you hear is what it hears.
- **The brain:** a Blueprint state machine: `Street → Prowl → ListenAt → TryHandle → Enter (where it last perceived you; break glass if needed) → Search (last hiding place first) → CheckHideSpot (open, stand, look) → Pursue → Search → Leave or Keep (it claims the room)`.
- **Memory:** last hiding place, locking order, lures used, kept rooms, all in a SaveGame.
- **The copy:** store each player sound event (asset, **variation index chosen in Blueprint**, location, time). Use at least 6 takes per real sound, with no immediate repeats. A copy replays the same index from the wrong place.
- **The second breath:** see §1.5.

**Director (`BP_Director`, 4 Hz).**
- Stress follows the plan's formula: proximity by graph path, sightings, its sounds at your ears, searching near your hiding place, near catches, and decay except while it is close.
- **The target is the Night 2 curve in `content.js` (`NIGHTS[1].curve`), resampled per phase.**
- The director reads the player's position **only to compute stress**. It passes the creature at most a room group, never your room. No teleports: backstage spots (the roof space, the garage, the far side) must be walkable.
- States: build; peak (3–5 s at stress ≥ 85); fade; relax (random 20–70 s).
- Beats: Night 2's seven beats from `content.js` plus the three sealed ones, each jittered and shuffled per §1.5, with cooldowns and at most one authored beat every 120 s.
- Log `QHDIR,t,seed,stress,state,creatureState,room` lines.
- **A catch:** cut 4–6 s to the street view (your house lit, a figure inside doing what you were doing), then rewind to the last **chime**, an autosave at each phase boundary. No gore.

**Sound.**
- MetaSounds with round-robin takes chosen by Blueprint.
- Room tone per `BP_RoomVolume`, with 5–20 s dropouts.
- Per-room convolution reverb: library impulse responses until `RECORDING_DAY_DONE`, then the house's own.
- Sources: Sonniss GDC bundles, CC0 Freesound and a human-foley library (socks on timber, cloth, breath). **No creature-voice library.**
- Write a credits file for anything CC BY.

**Lighting.**
- A very low moon, warm streetlights, and interior practicals on real switches.
- Manual EV100 per area: outside −1.5, inside dark −3, inside lit +3. Tune from there.
- A brightness calibration screen.
- Eye adaptation as a mechanic: after 10 s in the dark the image lifts slightly; the torch resets it.

## 7. Assets

**Who does what.** James claims and buys on Fab, then clicks "Add to Project"; there is no Fab download API. You import, re-material, retarget and place. If `FAB_ASSETS_READY=no`, use stand-ins and list exactly what to claim in `NEEDS-fab.md`.

**What to get.**
- **Free:** Megascans (the library went free again in Nov 2026; check the licence page), Poly Haven, ambientCG, Sonniss.
- **About A$150:** a Nanite eucalyptus pack (about A$53), a rigged humanoid base on the UE5 mannequin skeleton (about A$45), and a human-foley library.

**The creature body.**
- The base mesh in **clothes that read as James's**, at 2.15 m, with arms a little long. No antlers, teeth or extra limbs.
- Signature poses (the tilt at the glass, the duck, the phone stance, the face-to-wall hold) are single-frame AnimSequences keyed by Python on the template ABP. Its idle is stillness.
- Motion: when `PHONE_CLIPS_READY`, retarget James's six body clips, which he solves himself with a phone-video body solver. Until then, use the template locomotion. **James approves a turntable and a walk clip before M4.**
- Never AI-generated 3D, and never a cloned voice.

## 8. Milestones (one per session), each with "done"

| Milestone | Done when |
|---|---|
| **M0 Gate** | §3 all passed; the template packages; `DECISIONS.md` and `HANDOFF.md` started; the Blueprint channel survives a restart |
| **M1 House** | Both levels imported at real scale with 12 cm walls; a scripted AI pawn walks through every doorway, including the WC; every leaf fits within 1 cm; the probe-axis check passes; 6 shots |
| **M2 Doors** | All 53 openings spawned; exterior ones lock, check, drag (three loudness bins, no penetration) and break; sound events propagate through the graph. **James tests the door feel** and edits the DataAsset |
| **M3 It walks** | The dressed base retargeted, on the navmesh, prowling the street, killing streetlights as it passes, listening, trying handles, getting in where it last perceived you. James approves the turntable |
| **M4 Night 2** | Director, hiding (6 spots James has checked in the real house), phone, power board, street, lighting and post. 15–22 minutes from waking to dawn. The one copy. The sealed beats |

M5 onward (sound of home, Nights 1, 3, 4 and 5, kept rooms, the ending, polish) is for later sessions.

## 9. Verify: frames, a scripted playthrough and a checklist critic

1. **Shots** from `BP_ShotRunner`, in the game view (not Movie Render Graph). Cameras:
   - the street from the kerb (match `look-street.webp`);
   - the den at the stacker;
   - the landing over the void;
   - the front door from the landing;
   - the garage roller door;
   - inside a robe;
   - under your bed;
   - the library hall;
   - the foyer from below;
   - the balcony at the stair head.

   For each, also measure frame-to-frame noise in dark regions from the 3 s sequence.
2. **The harness.** Drive the test pawn with **AIController MoveTo** and call interaction functions directly; keep injected input only for door-feel tests. Seed everything and write one JSON verdict per scenario.
   - S1: lock everything, lights off, silent. **It still gets in, where it last heard you.**
   - S2: leave the laundry door unlocked, make a noise in the den. It comes in where it heard you, not necessarily through the laundry.
   - S3: den lights on. It sees you from the street and breaks only den glass.
   - S4: hide in the robe. It searches; next run it checks the robe first.
   - S5: slam a door. It hears it at 15 m through an open doorway path, and quieter through two closed doors.
   - S6: two runs with different seeds produce different beat times; the director log shows at least 2 peaks of 85 or more and relax windows of 20–70 s.
   - S7: the night reaches dawn in 15–22 minutes.
   - S8: 60 fps at 1440p, 100 % screen percentage, in the worst shot.
   - S9: record submix output to WAV (`StartRecordingOutput`) in scripted scenes. A slam through a closed door is at least 10 dB quieter and duller than through an open one, and room-tone dropouts last 5–20 s.
3. **The checklist critic.** A fresh subagent gets **frame sequences and the harness JSON, not your prose**, and answers yes or no per item:
   - Any dark area brighter than EV target + 1?
   - The creature lit within 3 m?
   - A visible placeholder, flat clothing or blank frame?
   - The template walk visible on the creature?
   - Any on-screen text that states a rule?
   - Any number on screen other than the clock?

   Fix every yes. There is no numeric fear gate.
4. **The human test.** Write `PLAYTEST.md`: what James should try at night with headphones, plus an "audio gym" map (an orbiting source, a door open and shut, glass, the void, the laundry chute). **The slice passes only when James fills it in.**

**`DECISIONS.md`** lives in `PROJECT_DIR`: numbered, one line each, what and why.

## 10. Housekeeping

- **Where things live.**
  - The project: `PROJECT_DIR`. It is new, so never use a Portara folder.
  - Scripts: `PROJECT_DIR\Tools\`; Blueprint sources: `Tools\bp\`.
  - The Blender game build: `wigfield-portfolio\tools\house-horror\`. Never commit in that repo.
- **Git.** A local repo in `PROJECT_DIR` with a UE `.gitignore` (no Binaries, Intermediate, Saved or DerivedDataCache; plus `Sealed\` and the home layer). Commit at each milestone. Never add a remote, and never push.
- **Disk.** 2K textures maximum. Delete Cooked and Staged after packaging. Keep screenshots as WebP. If free space drops below 5 GB, stop and write `STOP-disk.md`.
- **Wind-down.** At the end:
  - quit the editor;
  - set the monitor timeout back to 15 minutes if you changed it;
  - write `HANDOFF.md`;
  - add a dev log to `C:\Users\james\Documents\james-claude-brain\03-Dev-Logs\` linked to `[[second-breath]]`.
