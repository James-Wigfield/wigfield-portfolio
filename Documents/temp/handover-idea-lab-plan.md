# Handover · Idea Lab plan page (2026-12-01)

**State:** the plan page at `/portal/idea-lab-plan` is built and committed on local `main` (`ab458c3`, 1 ahead of origin). **Not pushed or deployed** (waits for James).
**Brief:** `Documents/temp/prompt-dumping/plan_idea_lab_framework.md`

The page plans "Idea Lab": you speak an idea, an `idea-lab` skill and a small agent team turn it into a visual plan, and the plans live in a new portal section. Only the plan page exists so far. Its example idea, "Proof", is made up.

## Next
1. James reads the page and makes picks on the 6 decisions (saved in the browser for now).
2. `git push origin main`, then `npm run deploy` from a clean worktree (the working tree has unrelated changes).
3. In chapter 08, **Copy prompt** (it copies with the picks), then run it in a new session to build M0–M7 (~8 sessions).

## Run and check
```bash
npx vite --port 5197 --strictPort            # open /portal/idea-lab-plan
node tools/idea-lab-plan/page-check.mjs      # 77 PASS
node tools/idea-lab-plan/check-plan.mjs      # 68 ok, 1 warning
```
Lint the module folder only (whole-repo lint has old errors). Screenshots: `tools/idea-lab-plan/out/shots/`.

## Defaults James may override
Section name **Drawing Board**. Plan data kept behind the Worker, not in the public repo. A write-only `save_idea` for phone capture. Old plan pages stay where they are. Skill lives in this repo. Token costs are estimates.

## Rough edges
The page is long. There's a small label overlap in the phone view of the specimen's architecture diagram.

## Don't stage
`PERON-V2-BRIEF.md`, `tools/dream-rooms/*`, `Documents/house-horror/`, `tools/house-horror/`, `joes-house/`, prompt dumps.

**Code:** `src/components/portal/modules/idea-lab-plan/` · **Vault:** `01-Active-Projects/idea-lab.md`
