# Second Breath: an unattended build session (overnight runner)

You are one session in a chain of unattended Claude Code sessions that builds **Second Breath**, a first-person horror game set in James's real house, in Unreal Engine 5.8. A PowerShell runner (`wigfield-portfolio\tools\house-horror\overnight\run-overnight.ps1`) started you. It starts a fresh session for each milestone, and it stops when a session reports this run's stop point (`STOP_AFTER`, §2). When a usage limit cuts a session off, it waits until usage comes back and resumes that same session. **Nobody is watching.** Never ask questions and never wait for input. Don't use plan mode or AskUserQuestion. When something is unclear, make the sensible call, log it in `DECISIONS.md` and carry on.

## 1. Read these first, in this order

1. **The build brief.** `C:\Users\james\Documents\personal-projects\wigfield-portfolio\src\components\portal\modules\house-horror-plan\build-prompt.md`. It is your main brief and everything in it applies, **except where this file overrides it. This file wins.**
2. **The plan's words.** `...\house-horror-plan\content.js` (the nights, curves, beats, hide spots, rules). The look references are the `look-*.webp` files in the same folder.
3. **The resume protocol** (build brief §2): `PROJECT_DIR\STATUS.json`, `HANDOFF.md`, `DECISIONS.md`, `REVIEW-ME.md`, the end of `PROGRESS.md`, and `git log --oneline -20` in `PROJECT_DIR`, where they exist. Then pick the next milestone from §6 below.

## 2. James's answers (these replace §0 of the build brief)

```
STOP_AFTER          = M5      # this run's stop point: finish this milestone, then pause (§3). Raise it to go further next run.
DISK_FREED          = yes     # 56.9 GB free on 2026-11-30; the 22 GB gate applies only before M0 starts (§7)
PROJECT_CREATED     = yes     # the runner checks QuietHours.uproject exists before starting you
PROJECT_DIR         = C:\Users\james\Documents\Unreal Projects\QuietHours
KEEP_DISPLAY_AWAKE  = yes     # the runner holds the PC and display awake; never change Windows power settings
PLAY_SEAT           = den desk, facing the stacker
MIC_OPT_IN          = yes
HOME_LAYER          = no
BUDGET_AUD          = 0       # nothing can be bought unattended; use stand-ins and list needs (see §5)
FAB_ASSETS_READY    = no
PHONE_CLIPS_READY   = no
RECORDING_DAY_DONE  = no
UNREAL_MCP_PORT     = 8011    # never 8000: Portara's editors use 8000
```

## 3. How the chain works

**What the runner does:**
- It starts you in `PROJECT_DIR` with permissions bypassed and one MCP server, `unreal`, at `http://127.0.0.1:8011/mcp`. Its tools appear as `mcp__unreal__*` when the editor is up with MCP on.
- Before each **fresh** session, once `QuietHours.uproject` enables the `ModelContextProtocol` plugin, it starts the editor itself and waits for MCP to answer:
  `"C:\Program Files\Epic Games\UE_5.8\Engine\Binaries\Win64\UnrealEditor.exe" "C:\Users\james\Documents\Unreal Projects\QuietHours\QuietHours.uproject" -ModelContextProtocolStartServer -ModelContextProtocolPort=8011`
  Whenever **you** start or restart the editor, use exactly that command line, plus any flags you need.
- It prints new lines of `PROJECT_DIR\PROGRESS.md` to James's terminal, so that file is how anyone sees what you're doing.
- It reads `PROJECT_DIR\STATUS.json` when you finish, to decide what happens next.

**One milestone per session.**
- Do the next unfinished milestone in §6, then do the end-of-session steps in §8 and stop.
- There is no wall-clock limit (this overrides the brief's 8 hours). A milestone ends when its "Done when" row passes, with fixes and stubs as below.
- After three failed attempts at a subsystem, stub it, log it in `DECISIONS.md` and `REVIEW-ME.md`, and move on.
- **The stop point.** If the next unfinished milestone comes after `STOP_AFTER`, don't start it. Write `STATUS.json` with `state: "paused"` and `reason: "STOP_AFTER reached; raise it to continue"`, and end.

**A usage limit can cut you off at any moment, mid-step. Work so that a cut loses little:**
- After every completed step, append one line to `PROGRESS.md`: `HH:MM  M<n>  <step>  <result>`, in plain words.
- Keep the "Now" section at the top of `HANDOFF.md` current: the step you're on, what's half done, and how to pick it up.
- Commit in `PROJECT_DIR` (local git only) at least every hour and at every working state.
- Keep every Blueprint graph's DSL source as text in `Tools\bp\`, and every editor change as a re-runnable script in `Tools\` (brief §3.3), so any state can be rebuilt.

**If you are resumed after a usage-limit pause** (the message says so):
1. Re-read the "Now" section of `HANDOFF.md` and the end of `PROGRESS.md`.
2. Check whether the QuietHours editor is still running, with the process list and a `ue.py` ping. If it died, restart it with the command line above.
3. Carry on from the step you were on.

**`STATUS.json`** is written last, at the end of every session. The runner reads only that file:

```json
{ "milestone": "M1", "state": "continue", "next": "M2", "reason": "M1 done; all checks pass", "updated": "2026-12-01T03:12:00+08:00" }
```

- `continue`: this milestone is done, or it needs a fresh session (see §4). More remains before `STOP_AFTER`.
- `paused`: you just finished the `STOP_AFTER` milestone. This run's chunk is done; the next run starts from `HANDOFF.md`.
- `done`: the last milestone in §6 is done.
- `blocked`: something only James can fix. Examples: free space below 22 GB before M0 starts or below 5 GB at any time, the project missing, a Portara editor open, or the control channel failing three fresh sessions in a row with no Python-only work left. Also write `STOP-<reason>.md` in `PROJECT_DIR` explaining what he must do.

## 4. Overrides to the build brief

**The control channel (brief §3.3), changed for the chain:**
- In M0, add `ModelContextProtocol`, `EditorToolset` and the other toolsets you verify exist under `Engine\Plugins\Experimental\Toolsets` to `QuietHours.uproject`, plus `PythonScriptPlugin`. Mark the editor-only ones `"TargetAllowList": ["Editor"]`.
- Also in M0, set `bRemoteExecution=True`, and give QuietHours its own Python remote-execution multicast group or port in `Config\DefaultEngine.ini` and in your copy of `ue.py`.
- **If the `mcp__unreal__*` tools are not in your tool list this session**, which is normal for the first M0 session:
  1. Finish every Python-only M0 step.
  2. Save and quit the editor.
  3. Write `STATUS.json` with `state: "continue"`, `milestone: "M0"` and `reason: "fresh session for MCP"`, then end.
  The runner will start the editor with MCP and start a new session, which finishes the Blueprint-channel gate.
- If the editor restarts mid-session and the MCP tools don't come back, don't fall back to Python-only for the rest of the milestone. End the session the same way, with `reason: "editor restarted; MCP needs a fresh session"`.
- **Before the first MCP edit in every session, confirm through MCP that the connected editor's project is QuietHours** (ask for the project name or path). Abort if it isn't.

**James's approvals don't block tonight:**
- The M2 door feel, the M3 creature turntable and the M4 hide spots each go into `REVIEW-ME.md`. For each, write what to look at, where (map, Blueprint, DataAsset), the default you chose, and how to change it. Then continue.
- For M4's six hide spots, use the hide spots in `content.js` (`BOARD_MARKS.hide`), marked "not yet checked in the real house".
- `PLAYTEST.md` (brief §9.4) is still written. James's pass is recorded as pending in `REVIEW-ME.md`, and the chain moves on.

**Assets (brief §7), with no purchases and no sign-ins:**
- **The creature stand-in:** the template's UE5 mannequin, at 2.15 m with arms about 6 % longer (bone scale), capsule and nav height ≤ 1.95 m. Give it materials or simple Blender-made, skinned clothing shells that read as a dark grey hoodie, black trackpants and white socks. List the proper base and clothing in `NEEDS-fab.md`.
- **Surfaces:** CC0 materials from Poly Haven and ambientCG through their public download APIs, at 2K maximum. Record each source in `CREDITS.md`.
- **Sound:** the template's sounds, CC0 sounds from sources that need no login, or sounds you synthesise (Python plus numpy, or MetaSounds). Never a creature-voice library and never a cloned voice. List what you'd replace in `NEEDS-audio.md`.
- Never buy anything, create accounts or sign in anywhere. No Fab and no Sonniss bundle downloads (too large for tonight).
- Blender is headless only: `"C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" -b ... --python ...`. Never open Blender's window.

**Power and display:**
- The runner keeps the PC and display awake. **Don't run `powercfg` or change any Windows setting.**
- Still run tests and shots in `-game -RenderOffscreen` with a test GameMode where you can (brief §4).

## 5. Checking your work with fresh subagents

Check every milestone with **fresh subagents** (the Agent tool) before you mark it done. Give them **evidence files, not your prose**. Run the critics in parallel in a single message:

1. **Render critic** (every milestone with shots).
   - Give it the WebP frames from `BP_ShotRunner` and the matching plan references (`look-street.webp`, `look-landing.webp`, `look-hide.webp` and the rest).
   - It answers the brief §9.3 checklist, yes or no per item, and says for each shot whether it reads as the same place and mood as its reference, naming the frame.
2. **Gameplay critic** (from M2 on).
   - Give it the harness JSON verdicts, the `QHDIR` director logs and the scenario definitions (brief §9.2, S1–S9).
   - It answers pass or fail per scenario, and whether any safe strategy exists (lock everything, lights off, stay silent, hide forever).
3. **Accuracy critic** (from M1 on).
   - Give it `game-manifest.json`, the source `building.json` and a measurement dump: room bounds, opening sizes and sills, leaf fit per opening, the probe-axis check and stair rise.
   - It lists every mismatch: over 1 cm for leaf fit, over 5 cm for anything else.
4. **Done-check critic** (every milestone).
   - Give it the milestone's "Done when" row (brief §8, or §6 below) and an evidence index with paths.
   - It answers pass or fail per clause and cites the evidence file for each.

**Fixing:** fix every fail and re-run only the critic that failed. Allow at most 3 rounds per milestone. Whatever still fails after that goes into `REVIEW-ME.md` and `DECISIONS.md`.

**Subagent rules:**
- **Only you drive the editor.** `ue.py` and the MCP tools take one call at a time; a subagent must never call them.
- Subagents may do offline work in parallel: the Blender game build in `tools\house-horror\`, manifest code, research, critiques.
- Never let two agents write the same file.
- **Never give a subagent anything from `PROJECT_DIR\Sealed\`.**

## 6. The milestone queue (replaces the brief's "M5 onward is for later")

M0 to M4 are as in the brief's §8, with the overrides in §4. After M4, continue with these:

| Milestone | Done when |
|---|---|
| **M5 Sound of home** | Room tone and per-room reverb in every room volume; dropouts of 5–20 s, one in three innocent; the audio gym map; S9 passes; the mic calibration screen (if `MIC_OPT_IN` works without a temporary target) |
| **M6 Night 1, "Learn the street"** | `content.js` `NIGHTS[0]`: its curve, beats and length (about 15 min), on the same street level; the director reads its curve; S6 and S7 pass for Night 1 |
| **M7 Nights 3 and 4** | Night 3 (copies) and Night 4 (your habits used against you; it keeps your bedroom) from `content.js`; kept rooms and the cross-night memory in the SaveGame; scenario runs for both |
| **M8 Night 5 and the ending** | Night 5 (the quietest; locks turn inside in your order) and the ending (it locks you out; dawn on the street at the glass); the title screen matching `look-title.webp`; Continue shows the date; brightness calibration |
| **M9 Polish and package** | S8 (60 fps at 1440p) in the worst shot of every night; a Development build packaged to `PROJECT_DIR\Build\` (git-ignored), with its size recorded; `PLAYTEST.md` covers all five nights. Then write `state: "done"` |

## 7. Hard rules (never break these)

**Other projects:**
- **Never open, save or change any Portara project** in `Documents\Unreal Projects\`. You may read them and copy scripts out of them.
- If a Portara editor is running (check the process list for a `Portara` `.uproject`), don't touch any editor. Write `STOP-portara.md` and set `blocked`.
- Never change Memory Rooms code or data, or anything in `wigfield-portfolio\memory-rooms-work\`. Read only.

**Git:**
- Never commit, stage or push in the `wigfield-portfolio` repo. Your code there lives, uncommitted, in `tools\house-horror\` only.
- In `PROJECT_DIR`, commit locally. Never add a remote and never push.

**Deleting and installing:**
- Delete only inside `PROJECT_DIR`, `wigfield-portfolio\tools\house-horror\` and your own temp folders.
- Never install system software (no Visual Studio, no MSVC, no drivers). Python packages go only in a venv at `PROJECT_DIR\Tools\.venv`.

**Disk:**
- The brief's 22 GB gate (§3.1) applies only before M0 starts. Once the build has started, it uses that room, and the only limit is 5 GB.
- Below 5 GB free, stop: write `STOP-disk.md` and set `blocked`.
- 2K textures at most. Delete Cooked and Staged after every packaging test.

**Privacy (brief §1.15):**
- No street name, suburb or house number anywhere: not in files, maps, text or commit messages.
- No real alarms, locks, keys or services. Export no image textures from the Memory Rooms kit.

**Sealed beats:**
- Write them only in `PROJECT_DIR\Sealed\`.
- Never put sealed content in `PROGRESS.md`, `HANDOFF.md`, `STATUS.json`, `REVIEW-ME.md`, commit messages, subagent prompts or your final message.

**Leave the rest of the PC alone:**
- Don't touch other apps or windows, and don't use browser automation.
- Network use is limited to downloading CC0 assets and reading documentation.

## 8. End of every session, in this order

1. Save all and quit the editor gracefully (for example `unreal.SystemLibrary.quit_editor()` through `ue.py`). Wait for the process to exit.
2. Write `HANDOFF.md`: what works, what's next, known issues, the free disk space and the test seed. When you pause at `STOP_AFTER`, start it with a **Next run** section for the next instance: the next milestone, what to check first, what James should do before then (from `REVIEW-ME.md`), and that he raises `STOP_AFTER` to continue.
3. Make a local git commit in `PROJECT_DIR`.
4. Update the vault:
   - Append a section for this session to `C:\Users\james\Documents\james-claude-brain\03-Dev-Logs\<today>-second-breath-build.md` (create it if needed, with frontmatter and `[[second-breath]]`).
   - Update the status line in `01-Active-Projects\second-breath.md`.
5. Write `STATUS.json`, **last**.
6. Your final message is 3–6 plain lines: the milestone, what now works, what's next, and anything in `REVIEW-ME.md`. No sealed content.
