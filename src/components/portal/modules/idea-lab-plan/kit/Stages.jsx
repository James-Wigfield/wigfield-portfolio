import { useRef, useState } from 'react';
import Icon from '../../../icons';
import { Micro, Dot } from './Base';
import { copyText } from './copy';
import PromptBlock from './PromptBlock';

/* ============================================================================
   KIT · BUILD STAGES — an approved plan, cut into big chunks.
     stages  [{ n, title, ms?, len, builds[], done, status?, handover? }]
             status: todo | building | done (a build session ticks it)
     promptFor (stage) => markdown | null   null = locked (plan not approved)
     tail     appended to every copied prompt (James's picks)
     slug     names the copied file
   One card per stage: what it builds, how you know it's done, its status and
   the handover the last session left. Copy a stage's prompt straight from
   its card, or open it in the editor below.
   ========================================================================== */

const STATUS = { todo: { tone: 'later', label: 'to do' }, building: { tone: 'maybe', label: 'building' }, done: { tone: 'go', label: 'done' } };

function CopyBtn({ text, n }) {
  const [state, setState] = useState('idle');
  const timer = useRef(0);
  const onCopy = async () => {
    const ok = await copyText(text);
    setState(ok ? 'done' : 'fail');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), 2200);
  };
  return (
    <button type="button" className="ilp-btn ilp-stage__copy" data-state={state} onClick={onCopy}>
      <Icon name={state === 'done' ? 'check' : 'edit'} size={13} />
      <span aria-live="polite">{state === 'done' ? 'Copied' : state === 'fail' ? 'Copy failed' : `Copy stage ${n} prompt`}</span>
    </button>
  );
}

export default function Stages({ stages, promptFor = () => null, tail = '', slug = 'plan', status, showEditor = true }) {
  const [sel, setSel] = useState(stages[0]?.n);
  const cur = stages.find((s) => s.n === sel);
  const curPrompt = cur ? promptFor(cur) : null;
  const full = (p) => `${p.trimEnd()}\n${tail}`;
  return (
    <div className="ilp-stages">
      <ol className="ilp-stages__row" style={{ '--n': stages.length }}>
        {stages.map((s) => {
          const st = STATUS[s.status || 'todo'];
          const p = promptFor(s);
          return (
            <li key={s.n} className="ilp-stage" data-status={s.status || 'todo'} data-sel={sel === s.n || undefined} data-b="fade">
              <header className="ilp-stage__head">
                <span className="ilp-stage__n">{s.n}</span>
                <span className="ilp-stage__titles">
                  <Micro>
                    Stage {s.n} of {stages.length}
                    {s.ms ? ` · ${s.ms}` : ''}
                  </Micro>
                  <strong>{s.title}</strong>
                </span>
              </header>
              <span className="ilp-stage__meta">
                <Dot tone={st.tone}>{st.label}</Dot>
                <span>{s.len}</span>
              </span>
              <ul className="ilp-stage__builds" aria-label="What it builds">
                {s.builds.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
              <Micro>Done when</Micro>
              <span className="ilp-stage__done">{s.done}</span>
              {s.handover && (
                <p className="ilp-stage__handover">
                  <span className="ilp-hand">handover:</span> {s.handover}
                </p>
              )}
              <div className="ilp-stage__actions">
                {p ? (
                  <>
                    <CopyBtn text={full(p)} n={s.n} />
                    {showEditor && (
                      <button type="button" className="ilp-linkbtn" aria-pressed={sel === s.n} onClick={() => setSel(s.n)}>
                        {sel === s.n ? 'Shown below' : 'Read it'}
                      </button>
                    )}
                  </>
                ) : (
                  <span className="ilp-stage__locked">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <rect x="5" y="11" width="14" height="10" rx="2" />
                      <path d="M8 11V8a4 4 0 018 0v3" />
                    </svg>
                    Prompt written when you approve
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {showEditor && curPrompt && <PromptBlock prompt={curPrompt} tail={tail} file={`${slug}-stage-${cur.n}.md`} status={status} label={`Stage ${cur.n} prompt`} />}
    </div>
  );
}
