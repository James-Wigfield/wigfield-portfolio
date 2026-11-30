import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

/* ============================================================================
   KIT · MOTION — every figure builds itself up once, as it scrolls into view.
   ----------------------------------------------------------------------------
   A figure marks its parts with data-b:
     data-b="draw"  a line, path, rect or circle whose stroke is drawn on
     data-b="pop"   a node that fades in with a small settle
     data-b="grow"  a bar that grows from its left edge
     data-b="fade"  anything else (rises 8 px as it fades in)
   Parts build in DOM order, so a diagram is written in the order it should
   be read. Rules: a data-b element never carries its own transform attribute
   (wrap it in a positioned <g>), and the hidden state comes from CSS
   ([data-build="wait"] [data-b] { opacity: 0 }), which is only switched on
   when motion is allowed. Reduced motion → no triggers, everything visible.
   ========================================================================== */

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

export function reducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Arm one figure. Returns a cleanup. */
export function armBuild(el) {
  if (!el || reducedMotion()) return () => {};
  el.dataset.build = 'wait';
  let tl = null;
  const st = ScrollTrigger.create({
    trigger: el,
    start: 'top 86%',
    once: true,
    onEnter: () => {
      const parts = [...el.querySelectorAll('[data-b]')];
      el.dataset.build = 'go';
      if (!parts.length) return;
      tl = gsap.timeline({
        onComplete: () => gsap.set(parts, { clearProps: 'opacity,transform,strokeDasharray,strokeDashoffset,visibility' }),
      });
      const step = parts.length > 30 ? 0.035 : 0.06;
      parts.forEach((p, i) => {
        const at = Math.min(i * step, 1.5);
        const kind = p.dataset.b;
        if (kind === 'draw') {
          tl.fromTo(p, { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.75, ease: 'power2.inOut' }, at);
        } else if (kind === 'grow') {
          tl.fromTo(p, { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: 1, duration: 0.7, ease: 'power3.out' }, at);
        } else if (kind === 'pop') {
          tl.fromTo(p, { opacity: 0, scale: 0.9, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: 0.45, ease: 'back.out(1.7)' }, at);
        } else {
          tl.fromTo(p, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' }, at);
        }
      });
    },
  });
  return () => {
    st.kill();
    tl?.kill();
  };
}

let refreshTimer = 0;
/** Layout moved (a diagram measured itself, fonts arrived): recompute trigger positions. */
export function refreshBuilds() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 160);
}
