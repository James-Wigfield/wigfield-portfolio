import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getPortalKey } from '../../auth';
import { usePortalRoute } from '../../portalRoute';
import './specta-selecta-next.css';

/* ============================================================================
   SPECTA SELECTA · NEXT UPDATE  (Personal section)
   ----------------------------------------------------------------------------
   A thin loader. The page itself is a private bundle: after portal sign-in it
   is fetched from the Worker (GET /api/specta-selecta/private/next-update.js,
   portal password as the bearer, see workers/specta-selecta.js), imported from
   a blob URL and mounted here. Nothing about the page's content lives in this
   repo or in the site's public bundle.

   Bundle contract:  export function mount(el, { sub, navigate })
                       → { update({ sub }), unmount() }
   Deep link: /portal/specta-selecta-next/<tab>
   ========================================================================== */

const BUNDLE_URL = '/api/specta-selecta/private/next-update.js';

let pending = null;

/** Fetch the private bundle once per page load and import it. */
function loadBundle() {
  if (!pending) {
    pending = (async () => {
      const key = getPortalKey();
      let res;
      try {
        res = await fetch(BUNDLE_URL, {
          cache: 'no-store',
          headers: key ? { authorization: `Bearer ${key}` } : {},
        });
      } catch (e) {
        throw new Error(`Couldn’t reach the site’s API (${e.message}). It needs the Worker: the deployed site, or npm run cf:dev.`);
      }
      if (!res.ok) {
        let message = '';
        try { message = (await res.json()).error || ''; } catch { /* not JSON */ }
        throw new Error(message || `The page didn’t load (${res.status}).`);
      }
      const code = await res.text();
      const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
      try {
        return await import(/* @vite-ignore */ url);
      } finally {
        URL.revokeObjectURL(url);
      }
    })().catch((error) => {
      pending = null; // let a retry fetch again
      throw error;
    });
  }
  return pending;
}

export default function SpectaSelectaNext() {
  const { sub, setSub } = usePortalRoute();
  const hostRef = useRef(null);
  const viewRef = useRef(null);
  const subRef = useRef(sub);
  const navRef = useRef(setSub);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  // keep the latest route values for the bundle (set before the mount effect runs)
  useLayoutEffect(() => {
    subRef.current = sub;
    navRef.current = setSub;
  });

  useEffect(() => {
    let alive = true;
    loadBundle()
      .then((mod) => {
        if (!alive || !hostRef.current) return;
        viewRef.current = mod.mount(hostRef.current, {
          sub: subRef.current,
          navigate: (next, options) => navRef.current(next, options),
        });
        setStatus('ready');
      })
      .catch((e) => {
        if (!alive) return;
        setError(e.message);
        setStatus('error');
      });
    return () => {
      alive = false;
      viewRef.current?.unmount();
      viewRef.current = null;
    };
  }, [attempt]);

  useEffect(() => {
    viewRef.current?.update({ sub });
  }, [sub]);

  const retry = () => {
    setStatus('loading');
    setAttempt((n) => n + 1);
  };

  return (
    <div className="pt-module ssn-host">
      {status === 'loading' && <p className="ssn-host__note">Loading the plan…</p>}
      {status === 'error' && (
        <div className="ssn-host__note" role="alert">
          <p>{error}</p>
          <button type="button" className="ssn-host__retry" onClick={retry}>
            Try again
          </button>
        </div>
      )}
      <div ref={hostRef} className="ssn-host__mount" />
    </div>
  );
}
