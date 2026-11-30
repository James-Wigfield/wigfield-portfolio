import { useSyncExternalStore } from 'react';

/* ============================================================================
   KIT · PICKS — James's picks and notes on a plan's decisions.
   ----------------------------------------------------------------------------
   One small store per plan, shared by every decision picker, the decisions
   ledger and the build prompt (which appends the picks when copied).
   FOR NOW it lives in localStorage (wrapped: a blocked or private window
   still renders, it just forgets). In the real build this becomes
   PUT /api/ideas/:slug/feedback behind the portal password, so the next
   Claude session can read it; the shape below is that payload.

     { [decisionId]: { pick: optionId | null, note: string, at: ISO } }
   ========================================================================== */

const stores = new Map();

function read(key) {
  try {
    const raw = window.localStorage.getItem(key);
    const v = raw ? JSON.parse(raw) : {};
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

function write(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage blocked: keep it in memory for this visit */
  }
}

function storeFor(planId) {
  if (stores.has(planId)) return stores.get(planId);
  const key = `ilp:picks:${planId}`;
  let state = typeof window === 'undefined' ? {} : read(key);
  const subs = new Set();
  const store = {
    get: () => state,
    subscribe: (fn) => {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    set: (id, patch) => {
      const prev = state[id] || { pick: null, note: '' };
      state = { ...state, [id]: { ...prev, ...patch, at: new Date().toISOString() } };
      write(key, state);
      subs.forEach((fn) => fn());
    },
    reset: () => {
      state = {};
      write(key, state);
      subs.forEach((fn) => fn());
    },
  };
  stores.set(planId, store);
  return store;
}

/** Live picks for a plan + setters. */
export function usePicks(planId) {
  const store = storeFor(planId);
  const picks = useSyncExternalStore(store.subscribe, store.get, store.get);
  return { picks, setPick: (id, pick) => store.set(id, { pick }), setNote: (id, note) => store.set(id, { note }), reset: store.reset };
}

/** The effective choice for a decision: James's pick, else the recommended default. */
export function choiceOf(decision, picks) {
  const p = picks?.[decision.id];
  const id = p?.pick || decision.rec;
  const option = decision.options.find((o) => o.id === id) || decision.options[0];
  return { option, picked: Boolean(p?.pick), note: p?.note || '' };
}

/** The picks as a markdown block for the end of a build prompt. */
export function picksMarkdown(decisions, picks) {
  const lines = ['', '## Decisions as James left them on the page', ''];
  for (const d of decisions) {
    const { option, picked, note } = choiceOf(d, picks);
    lines.push(`- **${d.q}** → ${option.label}${picked ? ' (picked)' : ' (recommended default, not changed)'}${note ? ` — note: “${note.trim()}”` : ''}`);
  }
  lines.push('', 'Build from these. Where a decision says "default", use the recommended option.');
  return lines.join('\n');
}
