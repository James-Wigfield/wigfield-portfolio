/* ============================================================================
   KIT · VIDEO OVERVIEW PROMPT — what sits in the dropdown under Export PDF.
   ----------------------------------------------------------------------------
   Pasted into NotebookLM's Video Overview steering prompt, with the plan's
   exported PDF as the only source (same flow as the study modules, see
   deep-learning/tricky-topics/nlm.js: Explainer format, no published length
   limit, so every prompt stays under 1,000 characters).
   ========================================================================== */

export const NLM_LIMIT = 1000;

const LENGTH = { 3: 'about 3 minutes', 2: 'about 5 minutes', 1: 'about 8 minutes' };

/** plan: { title, kind: 'personal' | 'business', tier: 1 | 2 | 3, stages?: [] } */
export function videoPrompt(plan) {
  const biz = plan.kind === 'business';
  const n = plan.stages?.length;
  const middle = biz
    ? plan.tier === 3
      ? 'what could be built and its potential, standalone or as part of an existing project'
      : 'how it works, then its potential, competitors and pricing'
    : 'what it looks like and how it works';
  return [
    `An Explainer video of the plan “${plan.title}”, for the person who will decide whether to build it.`,
    'Open with the At a glance page: what it is, who it is for and the feasibility verdict.',
    `Then walk the plan’s own pictures in order: ${middle}.`,
    `Finish with the build${n ? `, ${n} stages,` : ''} and the open decisions with the default for each.`,
    'Use only numbers that are in the PDF and say which are estimates. No hype.',
    `Keep it to ${LENGTH[plan.tier] || LENGTH[2]}.`,
  ].join(' ');
}

export const NLM_STEPS = ['Export PDF, then “Save as PDF” in the print dialog.', 'NotebookLM: a new notebook with the PDF as its only source.', 'Studio → Video Overview → Explainer; paste the prompt and generate.'];
