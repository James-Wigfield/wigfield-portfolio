import { useRef, useState } from 'react';
import Icon from '../../../icons';
import { copyText } from './copy';
import { videoPrompt, NLM_STEPS, NLM_LIMIT } from './nlm';

/* ============================================================================
   KIT · EXPORT BAR — top right of every plan.
     [ Export PDF ]                  prints the plan in print mode (M4)
     Video overview prompt ▾         the NotebookLM prompt, with Copy
   `onExport` is the real print; without it (the samples on the plan page)
   the button only says where the real one arrives.
   ========================================================================== */

export default function ExportBar({ plan, onExport }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(false);
  const [copied, setCopied] = useState('idle');
  const timer = useRef(0);
  const prompt = videoPrompt(plan);
  const biz = plan.kind === 'business';

  const onPdf = () => {
    if (onExport) onExport();
    else setNote(true);
  };
  const onCopy = async () => {
    const ok = await copyText(prompt);
    setCopied(ok ? 'done' : 'fail');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied('idle'), 2200);
  };

  return (
    <div className="ilp-export" data-open={open || undefined}>
      <div className="ilp-export__row">
        <button type="button" className="ilp-btn ilp-export__pdf" onClick={onPdf}>
          <Icon name="printer" size={14} />
          Export PDF
        </button>
        {note && <span className="ilp-export__note ilp-hand">prints for real in the build (M4)</span>}
      </div>
      <button type="button" className="ilp-export__toggle" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span>Video overview prompt</span>
        <Icon name="chevron" size={12} />
      </button>
      {open && (
        <div className="ilp-export__drop">
          <ol className="ilp-export__steps">
            {NLM_STEPS.map((s, i) => (
              <li key={s}>
                <span className="ilp-ruled__n">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
          <div className="ilp-export__code">
            <div className="ilp-export__chrome">
              <span>notebooklm-prompt.txt</span>
              <span className="ilp-export__count">
                {prompt.length} / {NLM_LIMIT} chars
              </span>
              <button type="button" className="ilp-prompt__copy" data-state={copied} onClick={onCopy}>
                <Icon name={copied === 'done' ? 'check' : 'edit'} size={12} />
                <span aria-live="polite">{copied === 'done' ? 'Copied' : copied === 'fail' ? 'Copy failed' : 'Copy'}</span>
              </button>
            </div>
            <p className="ilp-export__text">{prompt}</p>
          </div>
          {biz && <p className="ilp-export__warn">Business plan: uploading the PDF hands it to Google.</p>}
        </div>
      )}
    </div>
  );
}
