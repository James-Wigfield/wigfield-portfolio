import { useEffect, useRef } from 'react';
import { usePortalRoute } from '../../portalRoute';
import PromptBlock from './PromptBlock';
import { TABS, PITCH, TITLE } from './content';
import { Pitch, Night, Look, House, Build, More } from './tabs';
import BUILD_PROMPT_RAW from './build-prompt.md?raw';
import './house-horror-plan.css';

/* ============================================================================
   SECOND BREATH · PLAN  (Personal section)
   ----------------------------------------------------------------------------
   The plan for a first-person horror game set in James's own house, rebuilt
   in Unreal Engine 5.8 from the Memory Rooms model by a later, unattended
   Claude Code session using the build prompt at the top of this page
   (build-prompt.md, the source of truth). This page is the visual check of
   that plan: six short tabs, each led by a pre-production board. It doesn't
   build the game.

   Map:  build-prompt.md (the prompt) · content.js (every other word)
         tabs.jsx (one component per tab) · art.jsx (the night boards, SVG)
         diagrams.jsx (house board, tension curve, sound score)
         houseBoard.js (GENERATED: tools/house-horror-plan/board-data.mjs)
         look-*.webp (Blender Cycles look test on the real house geometry)
   Evidence scripts: tools/house-horror-plan/ (blender/, board*.mjs, page-check)
   Deep link: /portal/house-horror-plan/<tab>
   ========================================================================== */

// a Windows checkout (core.autocrlf) gives CRLF; copy clean LF text
const BUILD_PROMPT = BUILD_PROMPT_RAW.replace(/\r\n/g, '\n');

const VIEWS = { pitch: Pitch, night: Night, look: Look, house: House, build: Build, more: More };

export default function HouseHorrorPlan() {
  const { sub, setSub } = usePortalRoute();
  const head = sub.split('/').filter(Boolean)[0];
  const tab = VIEWS[head] ? head : 'pitch';
  const View = VIEWS[tab];
  const tabsRef = useRef(null);

  // on a phone the tab strip scrolls: keep the active tab in the middle of it
  useEffect(() => {
    const nav = tabsRef.current;
    const btn = document.getElementById(`hhp-tab-${tab}`);
    if (!nav || !btn || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollLeft = btn.offsetLeft - nav.offsetLeft - (nav.clientWidth - btn.offsetWidth) / 2;
  }, [tab]);

  const go = (id) => {
    setSub(id === 'pitch' ? '' : id);
    if (tabsRef.current && tabsRef.current.getBoundingClientRect().top < 0) {
      tabsRef.current.scrollIntoView({ block: 'start' });
    }
  };

  const onKey = (ev) => {
    const i = TABS.findIndex((t) => t.id === tab);
    let next = null;
    if (ev.key === 'ArrowRight') next = TABS[(i + 1) % TABS.length];
    if (ev.key === 'ArrowLeft') next = TABS[(i - 1 + TABS.length) % TABS.length];
    if (!next) return;
    ev.preventDefault();
    go(next.id);
    requestAnimationFrame(() => document.getElementById(`hhp-tab-${next.id}`)?.focus());
  };

  return (
    <div className="pt-module hhp">
      <PromptBlock prompt={BUILD_PROMPT} />

      <header className="hhp-hero">
        <div className="hhp-hero__fog" aria-hidden="true" />
        <span className="hhp-micro">Personal · plan · not built yet</span>
        <h1 className="hhp-hero__title">{TITLE}</h1>
        <p className="hhp-hero__lede">{PITCH}</p>
        <p className="hhp-hero__meta">A first-person horror game in your own house · Unreal Engine 5.8 · headphones</p>
      </header>

      <nav className="hhp-tabs" ref={tabsRef} role="tablist" aria-label="Plan sections" onKeyDown={onKey}>
        {TABS.map((t, i) => (
          <button
            key={t.id}
            id={`hhp-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls="hhp-panel"
            tabIndex={tab === t.id ? 0 : -1}
            className="hhp-tabs__tab"
            onClick={() => go(t.id)}
          >
            <span className="hhp-tabs__n">{String(i + 1).padStart(2, '0')}</span>
            {t.label}
          </button>
        ))}
      </nav>

      <div id="hhp-panel" role="tabpanel" aria-labelledby={`hhp-tab-${tab}`} className="hhp-panel">
        <View />
      </div>
    </div>
  );
}
