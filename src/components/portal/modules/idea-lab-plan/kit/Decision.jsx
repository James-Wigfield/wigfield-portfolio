import { useRef, useState } from 'react';
import { usePicks, choiceOf } from './picks';
import { copyText } from './copy';
import { Dot, Micro } from './Base';

/* ============================================================================
   KIT · DECISION PICKER — one big decision, 2–3 options drawn side by side.
     d { id, q, why?, rec, options: [{ id, label, line, art, crit? }] }
       crit [{ k, tone, v }]  optional criteria rows, the same k in each option
     art(artId, option) → a small drawing for the option (supplied by the page)
   The recommended option carries a labelled dot. Clicking an option picks it
   (James's red pencil rings it); clicking again clears it, back to the
   default. The note is his margin note for the next revise pass.
   ========================================================================== */

function PencilRing() {
  return (
    <svg className="ilp-ring" viewBox="0 0 120 44" preserveAspectRatio="none" aria-hidden="true">
      <path d="M8 24 C 6 10, 40 4, 66 5 C 96 6, 116 12, 113 24 C 110 37, 76 41, 52 40 C 24 39, 5 33, 9 21 C 11 15, 22 10, 34 9" />
    </svg>
  );
}

const LETTERS = 'ABCD';

export default function Decision({ planId, d, n, art, compact = false }) {
  const { picks, setPick, setNote } = usePicks(planId);
  const cur = picks[d.id] || {};
  const chosen = cur.pick || null;
  const eff = chosen || d.rec;
  const onKey = (ev, i) => {
    const k = ev.key;
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(k)) return;
    ev.preventDefault();
    const dir = k === 'ArrowRight' || k === 'ArrowDown' ? 1 : -1;
    const j = (i + dir + d.options.length) % d.options.length;
    setPick(d.id, d.options[j].id);
    ev.currentTarget.parentElement.children[j]?.focus();
  };
  return (
    <section className="ilp-dec" data-picked={Boolean(chosen) || undefined} data-compact={compact || undefined} id={`dec-${d.id}`}>
      <header className="ilp-dec__head">
        <Micro>Decision {n ?? ''}</Micro>
        <h3 className="ilp-dec__q">{d.q}</h3>
        <span className="ilp-dec__state">
          {chosen ? (
            <Dot tone="pencil">picked: {LETTERS[d.options.findIndex((o) => o.id === chosen)]}</Dot>
          ) : (
            <Dot tone="later">on the default: {LETTERS[d.options.findIndex((o) => o.id === d.rec)]}</Dot>
          )}
        </span>
      </header>
      <div className="ilp-dec__opts" role="radiogroup" aria-label={d.q} data-n={d.options.length}>
        {d.options.map((o, i) => {
          const on = chosen === o.id;
          const rec = d.rec === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={eff === o.id ? 0 : -1}
              className="ilp-opt"
              data-on={on || undefined}
              data-eff={eff === o.id || undefined}
              onClick={() => setPick(d.id, on ? null : o.id)}
              onKeyDown={(ev) => onKey(ev, i)}
            >
              {art && <span className="ilp-opt__art">{art(o.art, o)}</span>}
              <span className="ilp-opt__top">
                <span className="ilp-opt__letter">{LETTERS[i]}</span>
                {rec && <Dot tone="go">recommended</Dot>}
                {on && <Dot tone="pencil">your pick</Dot>}
              </span>
              <span className="ilp-opt__label">
                {o.label}
                {on && <PencilRing />}
              </span>
              <span className="ilp-opt__line">{o.line}</span>
              {o.crit && (
                <span className="ilp-opt__crit">
                  {o.crit.map((c) => (
                    <span key={c.k} className="ilp-opt__critrow">
                      <span className="ilp-opt__critk">{c.k}</span>
                      <Dot tone={c.tone}>{c.v}</Dot>
                    </span>
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {!compact && (
        <label className="ilp-dec__note">
          <span className="ilp-dec__notehead">
            <span className="ilp-hand">Your note</span>
            {cur.note ? <Dot tone="go">saved in this browser</Dot> : <span className="ilp-dec__notehint">for the revise pass</span>}
          </span>
          <textarea
            rows={2}
            value={cur.note || ''}
            placeholder={d.hint || 'A margin note for the revise pass'}
            onChange={(ev) => setNote(d.id, ev.target.value)}
          />
        </label>
      )}
    </section>
  );
}

/** Every decision on the plan in one ruled table, with copy + clear. */
export function DecisionLedger({ planId, decisions }) {
  const { picks, reset } = usePicks(planId);
  const [state, setState] = useState('idle');
  const [confirm, setConfirm] = useState(false);
  const timer = useRef(0);
  const picked = decisions.filter((d) => picks[d.id]?.pick).length;
  const onCopy = async () => {
    const payload = Object.fromEntries(
      decisions.map((d) => {
        const c = choiceOf(d, picks);
        return [d.id, { pick: c.option.id, label: c.option.label, picked: c.picked, note: c.note || undefined }];
      }),
    );
    const ok = await copyText(JSON.stringify({ plan: planId, at: new Date().toISOString(), decisions: payload }, null, 2));
    setState(ok ? 'done' : 'fail');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), 2200);
  };
  return (
    <div className="ilp-ledger">
      <div className="ilp-ledger__head">
        <span className="ilp-ledger__count">
          <strong>{picked}</strong> of {decisions.length} picked · the rest stay on the recommended default
        </span>
        <span className="ilp-ledger__actions">
          <button type="button" className="ilp-btn" onClick={onCopy} aria-live="polite">
            {state === 'done' ? 'Copied picks' : state === 'fail' ? 'Copy failed' : 'Copy picks as JSON'}
          </button>
          <button
            type="button"
            className="ilp-linkbtn ilp-linkbtn--quiet"
            data-confirm={confirm || undefined}
            onClick={() => {
              if (!confirm) {
                setConfirm(true);
                return;
              }
              reset();
              setConfirm(false);
            }}
            onBlur={() => setConfirm(false)}
            disabled={!picked && !decisions.some((d) => picks[d.id]?.note)}
          >
            {confirm ? 'Sure? Clear them all' : 'Clear picks and notes'}
          </button>
        </span>
      </div>
      <ol className="ilp-ledger__rows">
        {decisions.map((d, i) => {
          const c = choiceOf(d, picks);
          return (
            <li key={d.id}>
              <span className="ilp-ruled__n">{String(i + 1).padStart(2, '0')}</span>
              <a className="ilp-ledger__q" href={`#dec-${d.id}`}>
                {d.q}
              </a>
              <span className="ilp-ledger__a">
                {c.picked ? <Dot tone="pencil">your pick</Dot> : <Dot tone="go">recommended</Dot>}
                <strong>{c.option.label}</strong>
              </span>
              {c.note && <span className="ilp-ledger__note ilp-hand">“{c.note}”</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
