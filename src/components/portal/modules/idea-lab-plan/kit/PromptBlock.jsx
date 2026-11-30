import { useMemo, useRef, useState } from 'react';
import Icon from '../../../icons';
import { copyText } from './copy';

/* ============================================================================
   KIT · PROMPT BLOCK — the build prompt as a markdown file in VS Code chrome.
   The prompt is written only from the approved plan; `tail` (James's picks,
   generated live from the decision pickers) is appended to what gets copied
   and shown as the last lines of the file.
   ========================================================================== */

function inline(text, keyBase) {
  const out = [];
  const re = /(`[^`]+`|\*\*[^*]+\*\*)/g;
  let last = 0;
  let m;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    out.push(
      <span key={`${keyBase}-${i++}`} className={tok.startsWith('`') ? 'ilp-md-code' : 'ilp-md-bold'}>
        {tok}
      </span>,
    );
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function highlight(src) {
  let fenced = false;
  return src.split('\n').map((line, n) => {
    if (line.startsWith('```')) {
      fenced = !fenced;
      return <span className="ilp-md-fence">{line}</span>;
    }
    if (fenced) return <span className="ilp-md-json">{line}</span>;
    const h = line.match(/^(#{1,6})\s(.*)$/);
    if (h) {
      return (
        <span className="ilp-md-head">
          <span className="ilp-md-mark">{h[1]} </span>
          {h[2]}
        </span>
      );
    }
    const li = line.match(/^(\s*)(\d+\.|-)\s(.*)$/);
    if (li) {
      return (
        <>
          {li[1]}
          <span className="ilp-md-mark">{li[2]} </span>
          {inline(li[3], n)}
        </>
      );
    }
    return inline(line, n);
  });
}

export default function PromptBlock({ prompt, tail = '', file = 'build-prompt.md', status }) {
  const [copied, setCopied] = useState('idle');
  const [open, setOpen] = useState(false);
  const timer = useRef(0);
  const full = `${prompt.trimEnd()}\n${tail}`;
  const lines = useMemo(() => highlight(full), [full]);
  const wordCount = useMemo(() => full.split(/\s+/).filter(Boolean).length, [full]);
  const onCopy = async () => {
    const ok = await copyText(full);
    setCopied(ok ? 'done' : 'fail');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied('idle'), 2200);
  };
  const shown = open ? lines : lines.slice(0, 18);
  return (
    <div className="ilp-prompt" data-open={open || undefined}>
      <div className="ilp-prompt__chrome">
        <span className="ilp-prompt__dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="ilp-prompt__tab">{file}</span>
        <span className="ilp-prompt__meta">
          {wordCount.toLocaleString()} words{status ? ` · ${status}` : ''}
        </span>
        <button type="button" className="ilp-prompt__copy" data-state={copied} onClick={onCopy}>
          <Icon name={copied === 'done' ? 'check' : 'edit'} size={13} />
          <span aria-live="polite">{copied === 'done' ? 'Copied' : copied === 'fail' ? 'Copy failed' : 'Copy prompt'}</span>
        </button>
      </div>
      <pre className="ilp-prompt__body" tabIndex={0} aria-label="Build prompt, markdown">
        {shown.map((l, i) => (
          <span className="ilp-prompt__line" key={i}>
            <span className="ilp-prompt__ln" aria-hidden="true">
              {i + 1}
            </span>
            <span className="ilp-prompt__txt">
              {l}
              {'\n'}
            </span>
          </span>
        ))}
      </pre>
      <button type="button" className="ilp-prompt__more" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {open ? 'Fold the prompt' : `Show all ${lines.length} lines`}
      </button>
    </div>
  );
}
