import { useEffect, useRef, useState } from 'react';
import { usePortalRoute } from '../../portalRoute';
import { refreshBuilds, reducedMotion } from './kit/motion';
import { CHAPTERS } from './content';
import { Hero, Workflow, Site, Capture, Format, Reading, Kit, DataShape, Privacy, Skill, BuildPath, Specimen, AgentLegend } from './chapters';
import BUILD_PROMPT_RAW from './build-prompt.md?raw';
import { splitStages } from './stagePrompts';
import { HERO_IMG } from './heroImg';
import { PaperDefs } from './paper';
import './idea-lab-plan.css';
import './site-mocks.css';

/* ============================================================================
   IDEAS LAB · PLAN  (Personal section)
   ----------------------------------------------------------------------------
   The plan for a standard way to turn a spoken idea into a visual plan:
   a new sidebar section, one plan format + a visual kit + a renderer, and a
   Claude skill with a small sub-agent team, a pick → revise → approve loop
   and stage prompts written only from the approved plan. Rev B adds the two
   settings (kind: personal | business × tier 3 quick → 1 deep), the At a
   glance screen, Export PDF + a video-overview prompt, and the build cut into
   stages. Rev C moves Ideas Lab to its own site (own repo, Worker,
   subdomain, password; three looks + two layouts drawn in siteMocks.jsx),
   adds capture from a phone into an inbox the skill pulls at a terminal,
   and makes every plan's designs 2–3 options by tier. This page doesn't
   build any of that; build-prompt.md (cut into one
   prompt per stage by stagePrompts.js, shown in chapter 09) is for the later
   sessions that do.

   The page is the first specimen of the format it proposes: one styled
   scroll (no tabs), a slim sticky chapter rail, every chapter opening with a
   picture, text blocks ≤ 40 words and never two in a row, decisions drawn
   with the picker (picks in localStorage for now, see kit/picks.js).

   Map:  content.js (every word) · chapters.jsx (the chapters)
         kit/ (the seed of the visual kit, one component per file)
         kitSamples.jsx (chapter 03's live component sheet)
         art.jsx (hero + option drawings) · siteMocks.jsx + site-mocks.css
         (the new site's mock-ups) · specimen/ (the made-up bakery:
         plan data, mock screens, the Blender hero still)
   Checks: tools/idea-lab-plan/ (page-check.mjs, check-plan.mjs, blender/)
   Deep link: /portal/idea-lab-plan/<chapter id>
   ========================================================================== */

// a Windows checkout (core.autocrlf) gives CRLF; stagePrompts copies clean LF text
const { promptFor } = splitStages(BUILD_PROMPT_RAW);


function Rail({ active, progress, onGo }) {
  const [open, setOpen] = useState(false);
  const cur = CHAPTERS.find((c) => c.id === active) || CHAPTERS[0];
  const go = (id) => {
    setOpen(false);
    onGo(id);
  };
  return (
    <nav className="ilp-rail" aria-label="Chapters" data-open={open || undefined}>
      <div className="ilp-rail__progress" aria-hidden="true">
        <span style={{ transform: `scaleY(${progress})` }} />
      </div>
      <button type="button" className="ilp-rail__now" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="ilp-rail__n">{cur.n}</span>
        <span className="ilp-rail__t">{cur.short}</span>
        <span className="ilp-rail__of">/ {CHAPTERS[CHAPTERS.length - 1].n}</span>
        <span className="ilp-rail__line" aria-hidden="true">
          <span style={{ transform: `scaleX(${progress})` }} />
        </span>
      </button>
      <ol className="ilp-rail__list">
        {CHAPTERS.map((c) => (
          <li key={c.id}>
            <a href={`#ch-${c.id}`} aria-current={active === c.id ? 'location' : undefined} onClick={(e) => { e.preventDefault(); go(c.id); }}>
              <span className="ilp-rail__n">{c.n}</span>
              <span className="ilp-rail__t">{c.short}</span>
            </a>
          </li>
        ))}
        <li className="ilp-rail__extra">
          <a href="#build-prompt" onClick={(e) => { e.preventDefault(); go('build-prompt'); }}>
            <span className="ilp-rail__n">↳</span>
            <span className="ilp-rail__t">Stage prompts</span>
          </a>
        </li>
      </ol>
    </nav>
  );
}

export default function IdeaLabPlan() {
  const { sub, setSub } = usePortalRoute();
  const rootRef = useRef(null);
  const [active, setActive] = useState('idea');
  const [progress, setProgress] = useState(0);
  const firstSub = useRef(sub);

  // sticky offset under the portal's own sticky top bar
  useEffect(() => {
    const root = rootRef.current;
    const bar = document.querySelector('.portal__topbar');
    if (!root || !bar || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => root.style.setProperty('--ilp-top', `${bar.offsetHeight}px`));
    ro.observe(bar);
    return () => ro.disconnect();
  }, []);

  // diagrams measure themselves after mount: keep the scroll triggers in step
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => refreshBuilds());
    ro.observe(root);
    document.fonts?.ready.then(() => refreshBuilds());
    return () => ro.disconnect();
  }, []);

  // active chapter + progress
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const root = rootRef.current;
      if (!root) return;
      const top = parseFloat(getComputedStyle(root).getPropertyValue('--ilp-top')) || 0;
      const r = root.getBoundingClientRect();
      const span = Math.max(1, r.height - window.innerHeight + top);
      setProgress(Math.min(1, Math.max(0, (top - r.top) / span)));
      let cur = CHAPTERS[0].id;
      for (const c of CHAPTERS) {
        const el = document.getElementById(`ch-${c.id}`);
        if (el && el.getBoundingClientRect().top - top < window.innerHeight * 0.35) cur = c.id;
      }
      setActive(cur);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  // a deep link to a chapter scrolls there once the page has laid out
  useEffect(() => {
    const id = firstSub.current.split('/').filter(Boolean)[0];
    if (!id || !CHAPTERS.some((c) => c.id === id)) return undefined;
    const t = setTimeout(() => document.getElementById(`ch-${id}`)?.scrollIntoView({ block: 'start', behavior: 'instant' }), 350);
    return () => clearTimeout(t);
  }, []);

  const onGo = (id) => {
    const el = document.getElementById(id === 'build-prompt' ? 'build-prompt' : `ch-${id}`);
    el?.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'instant' : 'smooth' });
    if (id !== 'build-prompt') setSub(id === 'idea' ? '' : id, { replace: true });
  };

  return (
    <div className="pt-module ilp" ref={rootRef}>
      <PaperDefs />
      <Rail active={active} progress={progress} onGo={onGo} />
      <div className="ilp-main">
        <Hero />
        <AgentLegend />
        <Workflow />
        <Site />
        <Capture />
        <Format />
        <Reading />
        <Kit heroImg={HERO_IMG} />
        <DataShape />
        <Privacy />
        <Skill />
        <BuildPath promptFor={promptFor} />
        <Specimen heroImg={HERO_IMG} />
        <footer className="ilp-foot">
          <span className="ilp-micro">End of plan · revised · rev D</span>
          <span>Nothing here is built yet. Push and deploy wait for your OK.</span>
        </footer>
      </div>
    </div>
  );
}
