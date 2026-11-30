/* ============================================================================
   KIT · WHO DREW WHAT — the people and sub-agents a plan credits.
   Every chapter is signed by the agent that produced it (`by`), and the plan
   status stamp counts them. `tone` maps to a --ilp-r-<tone> colour token in
   idea-lab-plan.css, tuned per portal theme.
   ========================================================================== */

export const AGENTS = {
  james: { label: 'James', short: 'You', tone: 'pencil', glyph: 'pencil', role: 'Picks options, leaves notes, approves' },
  editor: { label: 'Editor', short: 'Editor', tone: 'ink', glyph: 'stack', role: 'The main session: briefs, merges, judges, writes the plan data' },
  research: { label: 'Research scout', short: 'Research', tone: 'amber', glyph: 'lens', role: 'Competitors, prices, hosting costs (WebSearch)' },
  reuse: { label: 'Reuse scout', short: 'Reuse', tone: 'green', glyph: 'box', role: 'What James already has that fits: repo, memory, vault' },
  architect: { label: 'Architect', short: 'Architect', tone: 'blue', glyph: 'compass', role: 'Architecture, data flow, hosting, monthly cost, milestones' },
  designer: { label: 'Designer', short: 'Designer', tone: 'magenta', glyph: 'nib', role: 'Key screens in genuinely different directions' },
  sceptic: { label: 'Sceptic', short: 'Sceptic', tone: 'violet', glyph: 'query', role: 'Fresh context: what is wrong, missing or infeasible' },
};

export const agentOf = (id) => AGENTS[id] || AGENTS.editor;
