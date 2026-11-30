/* ============================================================================
   PORTAL — ICON SYSTEM
   ----------------------------------------------------------------------------
   A tiny set of stylish, minimalist, SINGLE-COLOUR line icons. No emoji, no
   font glyphs — every symbol on the portal is one of these SVGs so the whole
   workspace stays visually consistent and on-brand with the Reading Room theme.

   Usage:
     import Icon from '../icons';            // (or './icons' from the shell)
     <Icon name="university" />              // 18px, inherits currentColor
     <Icon name="chevron" size={14} />      // sized for inline use

   Drawing rules (keep new icons consistent):
     • 24×24 viewBox, no fill, stroke = currentColor, 1.6 stroke width.
     • Round caps + joins, geometry that reads at 14–20px.
   Add a new icon by dropping a path fragment into PATHS below, then reference
   it by key from the registry (icon: 'myicon') or anywhere via <Icon name=… />.
   ========================================================================== */

const PATHS = {
  /* ── Nav / page symbols ─────────────────────────────────────────────── */
  // Overview — a 2×2 dashboard grid
  overview: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
    </>
  ),
  // University — a mortarboard / graduation cap
  university: (
    <>
      <path d="M12 4 22 8.5 12 13 2 8.5 12 4Z" />
      <path d="M6 10.4V15c0 1.3 2.7 2.6 6 2.6s6-1.3 6-2.6v-4.6" />
      <path d="M22 8.5v4.4" />
    </>
  ),
  // Syllabite — an open book (study / syllabus)
  syllabite: (
    <>
      <path d="M12 6.6C10.4 5.4 8.1 4.9 5.4 4.9c-.8 0-1.4.6-1.4 1.4v10.8c0 .8.6 1.3 1.4 1.3 2.7 0 5 .5 6.6 1.7" />
      <path d="M12 6.6c1.6-1.2 3.9-1.7 6.6-1.7.8 0 1.4.6 1.4 1.4v10.8c0 .8-.6 1.3-1.4 1.3-2.7 0-5 .5-6.6 1.7" />
      <path d="M12 6.6v13.5" />
    </>
  ),
  // Business — a briefcase
  business: (
    <>
      <rect x="3" y="7.5" width="18" height="12.5" rx="2.2" />
      <path d="M8.5 7.5V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.5" />
      <path d="M3 13h18" />
    </>
  ),
  // Personal — a single user
  personal: (
    <>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5 20c0-3.6 3.1-6.2 7-6.2s7 2.6 7 6.2" />
    </>
  ),
  // Investments — a rising trend line with arrowhead
  investments: (
    <>
      <path d="M3 16.8 9.5 10.2l3.8 3.8L21 6.4" />
      <path d="M15.4 6.4H21V12" />
    </>
  ),
  // Portara — a nested gateway / archway (a "portal")
  portara: (
    <>
      <path d="M5 20v-9a7 7 0 0 1 14 0v9" />
      <path d="M8.5 20v-8a3.5 3.5 0 0 1 7 0v8" />
      <path d="M3.5 20h17" />
    </>
  ),

  /* ── Module symbols ─────────────────────────────────────────────────── */
  // Honours — a scan / activity waveform (medical imaging)
  honours: <path d="M3 12h3.5l2.2 6.5 4.4-13L15.5 12H21" />,
  // Codebase — a connected node graph
  codebase: (
    <>
      <circle cx="6" cy="12" r="2.4" />
      <circle cx="18" cy="6" r="2.4" />
      <circle cx="18" cy="18" r="2.4" />
      <path d="M8.1 10.9 15.9 7.1" />
      <path d="M8.1 13.1 15.9 16.9" />
    </>
  ),
  // Workspace — an app window with a side rail (the live visualizer tool)
  workspace: (
    <>
      <rect x="3" y="4.5" width="18" height="15" rx="2" />
      <path d="M9 4.5v15" />
      <path d="M12 9h6" />
      <path d="M12 13h6" />
    </>
  ),
  // Backend — a database / stack
  backend: (
    <>
      <ellipse cx="12" cy="6" rx="7" ry="3" />
      <path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6" />
      <path d="M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" />
    </>
  ),
  // Wall Art — a framed landscape (a picture on the wall)
  art: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="1.8" />
      <circle cx="8.8" cy="9" r="1.5" />
      <path d="M4.7 16.6 9 12l2.7 2.7L15 11l4.3 4.3" />
    </>
  ),
  // Pixel — a sprite canvas (3×3 grid) with one lit pixel
  pixel: (
    <>
      <rect x="4.5" y="4.5" width="15" height="15" rx="1.4" />
      <path d="M9.5 4.5v15M14.5 4.5v15M4.5 9.5h15M4.5 14.5h15" />
      <rect x="9.5" y="9.5" width="5" height="5" rx="0.4" fill="currentColor" stroke="none" />
    </>
  ),
  // Link — two chain links (wiring tools together: studio ↔ Supabase ↔ MCP)
  link: (
    <>
      <path d="M10 13.5a3.2 3.2 0 0 0 4.6.3l2.6-2.6a3.2 3.2 0 1 0-4.5-4.5l-1.3 1.3" />
      <path d="M14 10.5a3.2 3.2 0 0 0-4.6-.3l-2.6 2.6a3.2 3.2 0 1 0 4.5 4.5l1.3-1.3" />
    </>
  ),
  // Feedback — a speech bubble with message lines (user submissions)
  feedback: (
    <>
      <path d="M20 4.5H4A1.5 1.5 0 0 0 2.5 6v9A1.5 1.5 0 0 0 4 16.5h3v3.4l4.2-3.4H20A1.5 1.5 0 0 0 21.5 15V6A1.5 1.5 0 0 0 20 4.5Z" />
      <path d="M6.5 9.5h11M6.5 12.5h7" />
    </>
  ),
  // Eye — an almond eye with an iris (PD Reader: reads pupil centres from a scan)
  eye: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3.1" />
    </>
  ),
  // Mamba Updates — a document (a written page) with a scan waveform, tying the
  // honours-project explainer feed to the tracker's imaging motif.
  mamba: (
    <>
      <path d="M6 3.5h8L18.5 8v11a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19V5A1.5 1.5 0 0 1 6 3.5Z" />
      <path d="M14 3.5V8h4.5" />
      <path d="M7.5 14h1.7l1 2.6 1.5-4.2 1 1.6h3.3" />
    </>
  ),
  // Presentations — a projector screen on a stand with a rising line inside
  presentation: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="1.8" />
      <path d="M12 16v4" />
      <path d="M9 20.5h6" />
      <path d="M7.5 12l3-3.2 2 2L16.5 7" />
    </>
  ),
  // RSVP Papers — a word on a baseline with the focal letter marked by ticks
  // above and below (the speed-reader's fixed recognition point)
  rsvp: (
    <>
      <path d="M12 3.5v3.2M12 17.3v3.2" />
      <path d="M3.5 12h4.6M15.9 12h4.6" />
      <rect x="10.4" y="9.6" width="3.2" height="4.8" rx="0.7" />
    </>
  ),
  // Transport — play / pause / skip (RSVP reader controls)
  play: <path d="M7.5 5.2v13.6L18.5 12 7.5 5.2Z" />,
  pause: (
    <>
      <path d="M8 5.5v13" />
      <path d="M16 5.5v13" />
    </>
  ),
  skipBack: (
    <>
      <path d="M17.5 6v12L9 12l8.5-6Z" />
      <path d="M6.5 6v12" />
    </>
  ),
  skipForward: (
    <>
      <path d="M6.5 6v12L15 12 6.5 6Z" />
      <path d="M17.5 6v12" />
    </>
  ),
  // List — three ruled lines with markers (a table of contents)
  list: (
    <>
      <path d="M8.5 6.5h12M8.5 12h12M8.5 17.5h12" />
      <path d="M3.5 6.5h1.5M3.5 12h1.5M3.5 17.5h1.5" />
    </>
  ),
  // Sliders — two horizontal controls with knobs (settings)
  sliders: (
    <>
      <path d="M3.5 8h17M3.5 16h17" />
      <circle cx="9" cy="8" r="2.2" fill="var(--surface, #fff)" />
      <circle cx="15" cy="16" r="2.2" fill="var(--surface, #fff)" />
    </>
  ),
  // Deck Studio — a stack of slides (a front card + one peeking behind it)
  deck: (
    <>
      <rect x="3.5" y="7" width="13" height="10.5" rx="1.6" />
      <path d="M7 7V6a1.5 1.5 0 0 1 1.5-1.5H19A1.5 1.5 0 0 1 20.5 6v9.5A1.5 1.5 0 0 1 19 17h-2.5" />
    </>
  ),
  // Flask — an Erlenmeyer flask (an interactive "lab" / playground explainer)
  flask: (
    <>
      <path d="M9.2 3.5h5.6" />
      <path d="M10 3.5v5.6L5.1 17.9A1.7 1.7 0 0 0 6.6 20.5h10.8a1.7 1.7 0 0 0 1.5-2.6L14 9.1V3.5" />
      <path d="M7.6 14.5h8.8" />
    </>
  ),
  // Specimen — a petri dish with cells (artificial-life simulations)
  specimen: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="9.5" cy="10" r="2.2" />
      <circle cx="14.8" cy="14" r="1.6" />
      <circle cx="14.5" cy="8.6" r="0.7" />
      <circle cx="9" cy="15.4" r="0.7" />
    </>
  ),
  // Projector — a projector body with its lens throwing a cone onto a surface
  projector: (
    <>
      <rect x="2.5" y="9" width="8.5" height="6" rx="1.4" />
      <circle cx="8.2" cy="12" r="1.5" />
      <path d="M11 10.2 20.5 5.5v13L11 13.8" />
      <path d="M20.5 5.5v13" />
      <path d="M4.5 15v2.2M9 15v2.2" />
    </>
  ),
  // Chart — axes with a rising curve and an end marker (run-results analysis)
  chart: (
    <>
      <path d="M4 4v14.5A1.5 1.5 0 0 0 5.5 20H20" />
      <path d="M7.5 14.5 11 10.5l2.8 2.5 4.2-5" />
      <circle cx="18" cy="8" r="1.3" />
    </>
  ),
  // Cube — an isometric box (a 3-D tensor / volume; the shape-tracer tab)
  cube: (
    <>
      <path d="M12 3 20.5 8v8L12 21 3.5 16V8L12 3Z" />
      <path d="M3.5 8 12 13l8.5-5" />
      <path d="M12 13v8" />
    </>
  ),
  // Network — a tiny 2-3-2 neural net (nodes + trimmed edges; the DL section)
  network: (
    <>
      <circle cx="4.2" cy="7.2" r="1.7" />
      <circle cx="4.2" cy="16.8" r="1.7" />
      <circle cx="12" cy="4.2" r="1.7" />
      <circle cx="12" cy="12" r="1.7" />
      <circle cx="12" cy="19.8" r="1.7" />
      <circle cx="19.8" cy="7.2" r="1.7" />
      <circle cx="19.8" cy="16.8" r="1.7" />
      <path d="M6.35 6.37 9.85 5.03M6.16 8.41 10.04 10.79M6.16 15.59 10.04 13.21M6.35 17.63 9.85 18.97M14.15 5.03 17.65 6.37M17.84 8.41 13.96 10.79M13.96 13.21 17.84 15.59M14.15 18.97 17.65 17.63" />
    </>
  ),

  // Compass — a ring with a needle diamond (the America travel section)
  compass: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M15.4 8.6 13.5 13.5 8.6 15.4 10.5 10.5 15.4 8.6Z" />
    </>
  ),
  // Map — a tri-fold road map with a route dot (trip plans)
  map: (
    <>
      <path d="M3.5 6.6 9 4.5l6 2.1 5.5-2.1v12.9L15 19.5l-6-2.1-5.5 2.1V6.6Z" />
      <path d="M9 4.5v12.9" />
      <path d="M15 6.6v12.9" />
      <circle cx="12" cy="11" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),

  // Cup — an espresso cup on a saucer with two steam wisps (Barista · Machine Care)
  cup: (
    <>
      <path d="M5 9.5h11v4a5.5 5.5 0 0 1-11 0v-4Z" />
      <path d="M16 11h1.4a2.3 2.3 0 0 1 0 4.6H15.4" />
      <path d="M3.5 20.5h14" />
      <path d="M8.6 3.6c-.9.9.9 1.9 0 3.1M12.2 3.6c-.9.9.9 1.9 0 3.1" />
    </>
  ),
  // Notebook — a bound notebook page: rings, two prose lines, one code cell (DL Project 2)
  notebook: (
    <>
      <rect x="6" y="3.5" width="13.5" height="17" rx="1.5" />
      <path d="M4 7.5h3.5M4 12h3.5M4 16.5h3.5" />
      <path d="M9.8 7.8h6.6M9.8 10.9h4.4" />
      <rect x="9.5" y="13.6" width="7.2" height="3.8" rx="0.6" />
    </>
  ),

  /* ── Utility glyphs (replace inline text symbols) ───────────────────── */
  chevron: <path d="M9 6 15 12 9 18" />,                 // collapsible caret (right; rotate to open)
  check: <path d="M5 12.5 10 17.5 19 7" />,
  // Enter full-screen — four corner brackets pointing outward
  expand: (
    <>
      <path d="M8 3H3v5" />
      <path d="M16 3h5v5" />
      <path d="M3 16v5h5" />
      <path d="M21 16v5h-5" />
    </>
  ),
  // Exit full-screen — four corner brackets pointing inward
  compress: (
    <>
      <path d="M3 8h5V3" />
      <path d="M21 8h-5V3" />
      <path d="M3 16h5v5" />
      <path d="M21 16h-5v5" />
    </>
  ),
  arrowRight: (
    <>
      <path d="M4 12h15" />
      <path d="M13 6l6 6-6 6" />
    </>
  ),
  arrowDown: (
    <>
      <path d="M12 4v15" />
      <path d="M6 13l6 6 6-6" />
    </>
  ),
  arrowLeft: (
    <>
      <path d="M20 12H5" />
      <path d="M11 6l-6 6 6 6" />
    </>
  ),
  swap: (
    <>
      <path d="M6 8.5h13" />
      <path d="M15.5 5l3.5 3.5-3.5 3.5" />
      <path d="M18 15.5H5" />
      <path d="M8.5 12 5 15.5 8.5 19" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3 20 6v6c0 4.6-3.3 7.7-8 9-4.7-1.3-8-4.4-8-9V6l8-3Z" />
      <path d="M8.8 12.2 11 14.4l4.2-4.4" />
    </>
  ),
  edit: (
    <>
      <path d="M4 20h4L19 9l-4-4L4 16v4Z" />
      <path d="M13.5 6.5 17.5 10.5" />
    </>
  ),
  // Moon - a crescent with a small star (Dream Rooms)
  moon: (
    <>
      <path d="M19.5 14.6A7.8 7.8 0 1 1 10.2 4.4a6.3 6.3 0 0 0 9.3 10.2Z" />
      <path d="M16.5 4.2v2.6M15.2 5.5h2.6" />
    </>
  ),
  cloud: <path d="M7.5 18.5h9.5a4.2 4.2 0 0 0 .4-8.4 6.2 6.2 0 0 0-12-1.1A4.6 4.6 0 0 0 7.5 18.5Z" />,
  download: (
    <>
      <path d="M12 3.5v11" />
      <path d="M7.5 10 12 14.5 16.5 10" />
      <path d="M5 19.5h14" />
    </>
  ),
  // Resume - an A4 sheet with a head-and-shoulders and three text lines (Resume)
  resume: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="1.6" />
      <circle cx="9.6" cy="8" r="1.7" />
      <path d="M7.3 12.2c.5-1.3 1.3-1.9 2.3-1.9s1.8.6 2.3 1.9" />
      <path d="M13.6 7.4h2.9M13.6 10.2h2.9M8 15.2h8.5M8 18h6" />
    </>
  ),
  printer: (
    <>
      <path d="M7 8.5V4h10v4.5" />
      <rect x="4.5" y="8.5" width="15" height="7.5" rx="1.6" />
      <rect x="7.5" y="13.5" width="9" height="5.8" rx="1" />
      <circle cx="16.3" cy="11.4" r="0.7" />
    </>
  ),
  // Dual monitors — two screens side by side on stands (Dev setup)
  monitors: (
    <>
      <rect x="2.5" y="5" width="9" height="7.5" rx="1.2" />
      <rect x="12.5" y="5" width="9" height="7.5" rx="1.2" />
      <path d="M7 12.5v3.5M17 12.5v3.5M4.5 18.5h5M14.5 18.5h5" />
    </>
  ),
  // Record - a vinyl record: rim, two grooves, the label and its spindle hole (Specta Selecta)
  record: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M6.6 9.4a6 6 0 0 1 2.8-2.8M17.4 14.6a6 6 0 0 1-2.8 2.8" />
      <circle cx="12" cy="12" r="2.6" />
      <circle cx="12" cy="12" r="0.55" fill="currentColor" stroke="none" />
    </>
  ),
  // Anchor - ring, shank, stock and curved arms with flukes (Skippers forms)
  anchor: (
    <>
      <circle cx="12" cy="4.8" r="1.8" />
      <path d="M12 6.6v13.9" />
      <path d="M8.5 10h7" />
      <path d="M4.5 13.6c.4 3.9 3.6 6.9 7.5 6.9s7.1-3 7.5-6.9" />
      <path d="M2.9 15.3l1.6-1.7 1.8 1.5M17.7 15.1l1.8-1.5 1.6 1.7" />
    </>
  ),
  // Night house - a two-storey house with one lit window and a low moon (Second Breath plan)
  nighthouse: (
    <>
      <path d="M4 20.5V10.2L12 4.5l8 5.7v10.3" />
      <path d="M2.5 20.5h19" />
      <rect x="13.6" y="12" width="3" height="3" fill="currentColor" stroke="none" />
      <path d="M9.6 20.5v-4.6h2.8v4.6" />
      <path d="M20.4 3.4a2.4 2.4 0 1 0 1.1 3.3 1.9 1.9 0 0 1-1.1-3.3Z" />
    </>
  ),
  // Idea Lab / Drawing Board — a set square on the board, a pencil laid across it
  drafting: (
    <>
      <path d="M3.5 20.5V6l14.5 14.5z" />
      <path d="M7 17v-4.6l4.6 4.6z" />
      <path d="M13.5 3.5l7 7M12.4 4.6l1.1-1.1 7 7-1.1 1.1" />
    </>
  ),
};

export default function Icon({ name, size = 18, strokeWidth = 1.6, className, ...rest }) {
  const path = PATHS[name];
  if (!path) return null;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {path}
    </svg>
  );
}
