/* ============================================================================
   IDEA LAB · PLAN — cut build-prompt.md into one prompt per build stage.
   The file is: shared preamble · <!-- stage n: Title (Mx–My) --> sections ·
   <!-- end --> (the shared ending). A stage's prompt = preamble + a line
   naming the stage + its section + the ending. The checks in
   tools/idea-lab-plan/page-check.mjs assert every stage has a section.
   ========================================================================== */

const MARK = /^<!-- stage (\d+): (.+?) -->$/gm;

export function splitStages(md) {
  const text = md.replace(/\r\n/g, '\n');
  const endAt = text.indexOf('<!-- end -->');
  const marks = [...text.matchAll(MARK)];
  if (!marks.length || endAt < 0) return { count: 0, promptFor: () => null };
  const preamble = text.slice(0, marks[0].index).trimEnd();
  const ending = text.slice(endAt + '<!-- end -->'.length).trim();
  const sections = new Map();
  marks.forEach((m, i) => {
    const from = m.index + m[0].length;
    const to = i + 1 < marks.length ? marks[i + 1].index : endAt;
    sections.set(Number(m[1]), { title: m[2], body: text.slice(from, to).trim() });
  });
  const count = sections.size;
  const promptFor = (n) => {
    const s = sections.get(n);
    if (!s) return null;
    const prev = n > 1 ? ` Read \`C:/Users/james/Documents/personal-projects/wigfield-portfolio/Documents/temp/handover-idea-lab-stage-${n - 1}.md\` first.` : '';
    return `${preamble}\n\n## This session: stage ${n} of ${count} · ${s.title}\n\nDo only this stage.${prev}\n\n${s.body}\n\n${ending.replace(/<n>/g, String(n))}\n`;
  };
  return { count, promptFor, titles: [...sections.entries()].map(([n, s]) => ({ n, title: s.title })) };
}
