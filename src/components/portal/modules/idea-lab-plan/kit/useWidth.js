import { useEffect, useRef, useState } from 'react';

/* The live width of a figure's box. Diagrams lay themselves out in real
   pixels for that width (viewBox = 0 0 w h), so text never shrinks on a
   phone: a narrow box gets a re-arranged picture, not a smaller one. */
export function useWidth() {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver((entries) => setW(Math.floor(entries[0].contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}
