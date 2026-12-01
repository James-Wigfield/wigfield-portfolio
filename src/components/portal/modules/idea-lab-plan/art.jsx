import { useId } from 'react';
import { useWidth } from './kit/useWidth';
import { Phone } from './kit/Device';
import { ProofList, ProofTray, ProofBakeSheet } from './specimen/ProofScreens';
import { HERO_IMG } from './heroImg';
import { rect, ellipse, hachure } from './sketch';
import { DBox } from './paper';
import paperTooth from './site/paper-tooth.webp';
import heroPhone from './specimen/proof-hero-phone.webp';

/* ============================================================================
   IDEA LAB · PLAN — the page's own drawings (SVG, theme tokens via classes):
     <HeroArt>      the idea in one picture
     optionArt(id)  the small drawing on each decision option
     specimenArt(id) the made-up bakery's screens and option drawings
   Drawn on a 200 × 110 sheet per option so every option reads the same size.
   ========================================================================== */

/* ── shared marks ────────────────────────────────────────────────────────── */
/** A white sheet with the site's real paper inside it (the look + layout picks). */
function PaperSheet({ x, y, w, h }) {
  const id = `ilx-ps-${useId().replace(/:/g, '')}`;
  return (
    <g>
      <pattern id={id} patternUnits="userSpaceOnUse" x={x} y={y} width="640" height="640">
        <image href={paperTooth} width="640" height="640" preserveAspectRatio="none" />
      </pattern>
      <rect x={x} y={y} width={w} height={h} className="ilx-art-sheet" />
      <rect x={x} y={y} width={w} height={h} fill={`url(#${id})`} />
      <rect x={x} y={y} width={w} height={h} className="ilx-art-edge" />
    </g>
  );
}

const Arrow = ({ d, tone = 'ink3', b = 'draw' }) => <path d={d} className="ilp-a-arrow" data-tone={tone} data-b={b} markerEnd="url(#ilp-art-head)" />;

function Defs() {
  return (
    <defs>
      <marker id="ilp-art-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M0,1 L9,5 L0,9 z" className="ilp-arrowhead" data-tone="ink3" />
      </marker>
    </defs>
  );
}

function Sheet({ x, y, w = 46, h = 60, tone, children }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <g data-b="pop">
        <rect width={w} height={h} rx="1.5" className="ilp-a-sheet" data-tone={tone} />
        <path d={`M6 8h${w - 18}M6 14h${w - 24}`} className="ilp-a-hair" />
        {children}
      </g>
    </g>
  );
}

function Mini({ id }) {
  return <svg className="ilp-optart" viewBox="0 0 200 110" aria-hidden="true"><Defs />{ART[id] || null}</svg>;
}

/* ── option drawings ─────────────────────────────────────────────────────── */
const phoneShape = (x, y, s = 1) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    <rect width="26" height="48" rx="5" className="ilp-a-dev" />
    <path d="M9 4h8" className="ilp-a-hair" />
  </g>
);

// a stack of sheets: a stage prompt, a PDF page
const Page = ({ x, y, w = 30, h = 40, tone, lines = 3, b = 'pop' }) => (
  <g transform={`translate(${x},${y})`}>
    <g data-b={b}>
      <rect width={w} height={h} rx="1.5" className="ilp-a-sheet" data-tone={tone} />
      <path d={Array.from({ length: lines }, (_, i) => `M5 ${8 + i * 7}h${w - 10 - (i % 2) * 6}`).join('')} className="ilp-a-hair" />
    </g>
  </g>
);

// rev C · rows of little screens: how many design options each tier gets
function desRow(counts, greyFirst = false) {
  const tones = ['blue', 'magenta', 'amber'];
  return (
    <g>
      {counts.map((n, t) => (
        <g key={t} transform={`translate(${14 + t * 62},20)`}>
          {Array.from({ length: n }, (_, i) => (
            <g key={i} transform={`translate(${i * 17},${i * 4})`}>
              <g data-b="pop">
                <rect width="22" height="34" rx="1.5" className={greyFirst && t === 0 ? 'ilp-a-sheet' : 'ilp-a-solid'} data-tone={greyFirst && t === 0 ? 'later' : tones[i]} />
              </g>
            </g>
          ))}
          <text x="20" y="72" textAnchor="middle" className="ilp-a-cap">tier {3 - t}</text>
        </g>
      ))}
    </g>
  );
}

// rev C · an inbox list → how many plans get drawn in one go
function pullArt(n, cap) {
  return (
    <g>
      <g data-b="pop">
        <rect x="18" y="20" width="76" height="62" rx="2" className="ilp-a-sheet" />
        {[0, 1, 2].map((i) => (
          <path key={i} d={`M26 ${34 + i * 16}h58`} className={i < n ? 'ilp-a-line' : 'ilp-a-hair'} data-tone={i < n ? 'pencil' : undefined} />
        ))}
      </g>
      <Arrow d="M98 50 H120" />
      {Array.from({ length: n }, (_, i) => (
        <Sheet key={i} x={126 + i * 14} y={24 + i * 8} w={36} h={48} tone="blue" />
      ))}
      <text x="100" y="102" textAnchor="middle" className="ilp-a-cap">{cap}</text>
    </g>
  );
}

const ART = {
  /* when the kind or tier isn't said */
  'def-fixed': (
    <g>
      <g data-b="pop">
        <rect x="46" y="22" width="108" height="50" rx="2" className="ilp-a-sheet" />
        <text x="100" y="44" textAnchor="middle" className="ilp-a-code">personal</text>
        <text x="100" y="60" textAnchor="middle" className="ilp-a-code">tier 2</text>
      </g>
      <text x="100" y="98" textAnchor="middle" className="ilp-a-cap">unless you say otherwise</text>
    </g>
  ),
  'def-ask': (
    <g>
      <g data-b="pop">
        <rect x="30" y="24" width="64" height="40" rx="2" className="ilp-a-sheet" />
        <text x="62" y="49" textAnchor="middle" className="ilp-a-code">kind?</text>
      </g>
      <g data-b="pop">
        <rect x="106" y="24" width="64" height="40" rx="2" className="ilp-a-sheet" />
        <text x="138" y="49" textAnchor="middle" className="ilp-a-code">tier?</text>
      </g>
      <text x="100" y="98" textAnchor="middle" className="ilp-a-cap">one question, every time</text>
    </g>
  ),
  'def-guess': (
    <g>
      <g data-b="pop">
        <rect x="22" y="26" width="70" height="36" rx="2" className="ilp-a-sheet" />
        <path d="M30 38h50M30 46h38M30 54h46" className="ilp-a-hair" />
      </g>
      <Arrow d="M96 44 H118" />
      <g data-b="pop">
        <rect x="124" y="26" width="56" height="36" rx="2" className="ilp-a-sheet" data-tone="later" />
        <text x="152" y="49" textAnchor="middle" className="ilp-a-code">B · 3 ?</text>
      </g>
      <text x="100" y="98" textAnchor="middle" className="ilp-a-cap">read from the words</text>
    </g>
  ),
  /* what goes in the PDF */
  'pdf-picked': (
    <g>
      <Page x={44} y={18} lines={4} />
      <Page x={84} y={18} lines={2} />
      <g data-b="pop">
        <circle cx="114" cy="56" r="7" className="ilp-a-solid" data-tone="pencil" />
      </g>
      <Page x={124} y={18} lines={3} />
      <text x="100" y="98" textAnchor="middle" className="ilp-a-cap">only what you picked</text>
    </g>
  ),
  'pdf-all': (
    <g>
      {[0, 1, 2, 3, 4].map((i) => (
        <Page key={i} x={22 + i * 32} y={18 + (i % 2) * 4} lines={3} />
      ))}
      <text x="100" y="98" textAnchor="middle" className="ilp-a-cap">every option, every road</text>
    </g>
  ),
  'pdf-brief': (
    <g>
      <Page x={64} y={18} lines={5} />
      <Page x={104} y={18} lines={2} />
      <text x="100" y="98" textAnchor="middle" className="ilp-a-cap">two or three pages</text>
    </g>
  ),
  /* how big a stage is */
  'stage-big': (
    <g>
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <Page x={24 + i * 56} y={22} w={40} h={46} lines={4} />
          {i < 2 && <Arrow d={`M${68 + i * 56} 45 H${76 + i * 56}`} />}
        </g>
      ))}
      <text x="100" y="98" textAnchor="middle" className="ilp-a-cap">3–5 sessions, a handover each</text>
    </g>
  ),
  'stage-one': (
    <g>
      <g data-b="pop">
        <rect x="70" y="8" width="60" height="72" rx="1.5" className="ilp-a-sheet" />
        <path d="M78 18h40M78 26h34M78 34h44M78 42h30M78 50h44M78 58h36M78 66h40" className="ilp-a-hair" />
      </g>
      <text x="100" y="98" textAnchor="middle" className="ilp-a-cap">one long session</text>
    </g>
  ),
  'stage-small': (
    <g>
      {Array.from({ length: 8 }, (_, i) => (
        <Page key={i} x={18 + i * 21} y={30} w={16} h={22} lines={1} />
      ))}
      <text x="100" y="98" textAnchor="middle" className="ilp-a-cap">a prompt per milestone</text>
    </g>
  ),
  'renders-type': (
    <g>
      <g transform="translate(20,26)">
        <g data-b="pop">
          {phoneShape(0, 0)}
          <path d="M5 14h16M5 20h12M5 26h16M5 32h9" className="ilp-a-hair" />
        </g>
      </g>
      <g transform="translate(84,32)">
        <g data-b="pop">
          <path d="M16 0 L32 9 L32 27 L16 36 L0 27 L0 9 Z" className="ilp-a-solid" data-tone="amber" />
          <path d="M16 0 L16 36 M0 9 L16 18 L32 9" className="ilp-a-line" />
        </g>
      </g>
      <g transform="translate(146,34)">
        <g data-b="pop">
          {[[1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2], [2, 2], [0, 3], [3, 3]].map(([cx, cy]) => <rect key={`${cx}${cy}`} x={cx * 8} y={cy * 8} width="8" height="8" className="ilp-a-px" />)}
        </g>
      </g>
      <text x="33" y="94" textAnchor="middle" className="ilp-a-cap">app</text>
      <text x="100" y="94" textAnchor="middle" className="ilp-a-cap">physical</text>
      <text x="162" y="94" textAnchor="middle" className="ilp-a-cap">pixel game</text>
    </g>
  ),
  'renders-html': (
    <g>
      <g data-b="pop">
        <rect x="40" y="16" width="120" height="76" rx="3" className="ilp-a-dev" />
        <path d="M40 28h120" className="ilp-a-line" />
        <circle cx="48" cy="22" r="2" className="ilp-a-dotfill" />
        <circle cx="55" cy="22" r="2" className="ilp-a-dotfill" />
      </g>
      <text x="100" y="68" textAnchor="middle" className="ilp-a-code" data-b="fade">&lt;/&gt;  svg</text>
    </g>
  ),
  'renders-hero': (
    <g>
      <g data-b="pop">
        {HERO_IMG ? <image href={HERO_IMG} x="16" y="16" width="128" height="72" preserveAspectRatio="xMidYMid slice" /> : null}
        <rect x="16" y="16" width="128" height="72" className="ilp-a-frame" />
      </g>
      <g transform="translate(156,38)">
        <g data-b="pop">{phoneShape(0, 0, 0.9)}</g>
      </g>
      <text x="80" y="104" textAnchor="middle" className="ilp-a-cap">a real render on every plan</text>
    </g>
  ),
  'store-repo': (
    <g>
      <g data-b="pop">
        <path d="M14 34h26l6 6h34v44H14z" className="ilp-a-sheet" />
        <text x="47" y="66" textAnchor="middle" className="ilp-a-code">repo</text>
      </g>
      <Arrow d="M86 60 H120" />
      <g data-b="pop">
        <circle cx="152" cy="58" r="26" className="ilp-a-sheet" />
        <path d="M126 58h52M152 32c-12 14-12 38 0 52M152 32c12 14 12 38 0 52" className="ilp-a-line" />
      </g>
      <text x="100" y="104" textAnchor="middle" className="ilp-a-cap" data-tone="no">anyone can read it</text>
    </g>
  ),
  'store-bundle': (
    <g>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${18 + i * 12},${26 + i * 10})`}>
          <g data-b="pop">
            <rect width="52" height="40" rx="2" className="ilp-a-sheet" />
            <text x="26" y="25" textAnchor="middle" className="ilp-a-code">plan.js</text>
          </g>
        </g>
      ))}
      <Arrow d="M96 62 H124" />
      <g transform="translate(132,34)">
        <g data-b="pop">
          <rect y="16" width="44" height="34" rx="3" className="ilp-a-solid" data-tone="blue" />
          <path d="M8 16v-6a14 14 0 0128 0v6" className="ilp-a-line" />
        </g>
      </g>
      <text x="100" y="104" textAnchor="middle" className="ilp-a-cap">a JS build for every plan</text>
    </g>
  ),
  'store-data': (
    <g>
      <g data-b="pop">
        <rect x="12" y="20" width="76" height="62" rx="3" className="ilp-a-dev" />
        <path d="M12 30h76M22 42h40M22 50h52M22 58h30" className="ilp-a-hair" />
      </g>
      <text x="50" y="98" textAnchor="middle" className="ilp-a-cap">renderer</text>
      <Arrow d="M132 51 H94" tone="ink3" />
      <g transform="translate(138,22)">
        <g data-b="pop">
          <path d="M24 0 L48 8 V30 C48 46 36 54 24 60 C12 54 0 46 0 30 V8 Z" className="ilp-a-solid" data-tone="green" />
          <text x="24" y="36" textAnchor="middle" className="ilp-a-code">{'{ }'}</text>
        </g>
      </g>
      <text x="162" y="98" textAnchor="middle" className="ilp-a-cap">signed in</text>
    </g>
  ),
  'cap-yes': (
    <g>
      <g transform="translate(22,26)">
        <g data-b="pop">
          {phoneShape(0, 0, 1.1)}
          <path d="M14 22v8M10 28a4 4 0 008 0" className="ilp-a-line" data-tone="pencil" />
        </g>
      </g>
      <Arrow d="M62 60 H98" />
      <text x="80" y="22" textAnchor="middle" className="ilp-a-code">save_idea</text>
      <g transform="translate(104,28)">
        <g data-b="pop">
          <rect width="78" height="50" rx="2" className="ilp-a-sheet" />
          <circle cx="12" cy="13" r="3" className="ilp-a-dotfill" data-tone="later" />
          <text x="20" y="16" className="ilp-a-cap">captured</text>
          <path d="M8 28h60M8 36h44" className="ilp-a-hair" />
        </g>
      </g>
      <text x="100" y="100" textAnchor="middle" className="ilp-a-cap">the PC session expands it later</text>
    </g>
  ),
  'cap-no': (
    <g>
      <g transform="translate(30,26)">
        <g data-b="pop">
          {phoneShape(0, 0, 1.1)}
          <path d="M-4 -4 L34 58" className="ilp-a-line" data-tone="no" />
        </g>
      </g>
      <g data-b="pop">
        <rect x="96" y="24" width="84" height="54" rx="2" className="ilp-a-dev" />
        <path d="M128 78v8M116 88h24" className="ilp-a-line" />
        <text x="138" y="56" textAnchor="middle" className="ilp-a-code">claude</text>
      </g>
      <text x="100" y="104" textAnchor="middle" className="ilp-a-cap">ideas wait for the desk</text>
    </g>
  ),
  'cap-full': (
    <g>
      <g transform="translate(20,26)">
        <g data-b="pop">{phoneShape(0, 0, 1.1)}</g>
      </g>
      <Arrow d="M58 52 H86" />
      <Sheet x={94} y={22} w={40} h={52} />
      <Sheet x={114} y={30} w={40} h={52} />
      <Sheet x={134} y={38} w={40} h={52} tone="no" />
      <text x="100" y="104" textAnchor="middle" className="ilp-a-cap" data-tone="no">unchecked, no team</text>
    </g>
  ),
  'home-repo': (
    <g>
      <g data-b="pop">
        <rect x="14" y="14" width="172" height="82" rx="2" className="ilp-a-sheet" />
        <text x="24" y="32" className="ilp-a-code ilp-a-code--sm">ideas-lab/</text>
        <text x="40" y="50" className="ilp-a-code ilp-a-code--sm">.claude/skills/idea-lab</text>
        <text x="40" y="66" className="ilp-a-code ilp-a-code--sm">tools/idea-lab/</text>
        <text x="40" y="82" className="ilp-a-code ilp-a-code--sm">…/idea-lab/schema</text>
      </g>
      <path d="M30 38v40M30 46h6M30 62h6M30 78h6" className="ilp-a-hair" />
    </g>
  ),
  'home-user': (
    <g>
      <g data-b="pop">
        <rect x="10" y="22" width="112" height="56" rx="2" className="ilp-a-sheet" />
        <text x="20" y="42" className="ilp-a-code ilp-a-code--sm">~/.claude/</text>
        <text x="20" y="60" className="ilp-a-code ilp-a-code--sm">skills/idea-lab</text>
      </g>
      <g data-b="pop">
        <rect x="140" y="30" width="52" height="40" rx="2" className="ilp-a-sheet" data-tone="later" />
        <text x="166" y="54" textAnchor="middle" className="ilp-a-code ilp-a-code--sm">schema</text>
      </g>
      <path d="M124 50 H138" className="ilp-a-line" data-dash="" data-b="fade" />
      <text x="100" y="100" textAnchor="middle" className="ilp-a-cap" data-tone="maybe">two copies to keep in step</text>
    </g>
  ),
  'home-both': (
    <g>
      <g data-b="pop">
        <rect x="14" y="30" width="64" height="40" rx="2" className="ilp-a-sheet" />
        <text x="46" y="54" textAnchor="middle" className="ilp-a-code">~ stub</text>
      </g>
      <Arrow d="M82 50 H110" />
      <g data-b="pop">
        <rect x="116" y="22" width="70" height="56" rx="2" className="ilp-a-sheet" />
        <text x="151" y="46" textAnchor="middle" className="ilp-a-code">repo</text>
        <text x="151" y="60" textAnchor="middle" className="ilp-a-code">skill</text>
      </g>
      <text x="100" y="100" textAnchor="middle" className="ilp-a-cap">starts anywhere, runs here</text>
    </g>
  ),
  'name-lab': (
    <g>
      <g data-b="pop">
        <path d="M86 18h28M92 18v24L74 80a6 6 0 005 9h42a6 6 0 005-9L108 42V18" className="ilp-a-line" />
        <path d="M80 70h40l6 11a4 4 0 01-4 6H78a4 4 0 01-4-6z" className="ilp-a-solid" data-tone="blue" />
      </g>
    </g>
  ),
  'name-board': (
    <g>
      <g data-b="pop">
        <path d="M48 26 L152 18 L162 80 L40 88 Z" className="ilp-a-sheet" />
        <path d="M40 88 L28 100 M162 80 L172 96" className="ilp-a-line" />
        <path d="M70 70 L110 36 L110 70 Z" className="ilp-a-line" data-tone="blue" />
        <path d="M118 44 L148 66" className="ilp-a-line" data-tone="pencil" />
      </g>
    </g>
  ),
  'name-ground': (
    <g>
      <g data-b="pop">
        <path d="M20 90 C60 50, 140 50, 180 90 Z" className="ilp-a-solid" data-tone="green" />
        <path d="M100 58 V20 M100 22 L128 30 L100 38" className="ilp-a-line" />
      </g>
    </g>
  ),
  'name-blue': (
    <g>
      <g data-b="pop">
        <rect x="34" y="20" width="132" height="72" rx="1" className="ilp-a-solid" data-tone="blue" />
        <path d="M34 38h132M34 56h132M34 74h132M66 20v72M100 20v72M134 20v72" className="ilp-a-grid" />
        <path d="M52 76 L52 46 L84 30 L116 46 L116 76 Z" className="ilp-a-line ilp-a-line--paper" />
      </g>
    </g>
  ),
  'mig-stay': (
    <g>
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(${16 + i * 44},28)`}>
          <g data-b="pop">
            <rect width="36" height="46" rx="2" className="ilp-a-sheet" data-tone="later" />
            <path d="M6 10h20M6 16h14" className="ilp-a-hair" />
          </g>
        </g>
      ))}
      <text x="100" y="96" textAnchor="middle" className="ilp-a-cap">left in the portal</text>
    </g>
  ),
  'mig-all': (
    <g>
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <g transform={`translate(${14 + i * 24},22)`}>
            <g data-b="pop">
              <rect width="18" height="24" rx="1.5" className="ilp-a-sheet" data-tone="later" />
            </g>
          </g>
          <g transform={`translate(${112 + i * 20},58)`}>
            <g data-b="pop">
              <rect width="16" height="24" rx="1.5" className="ilp-a-sheet" data-tone="blue" />
            </g>
          </g>
        </g>
      ))}
      <Arrow d="M64 52 C80 52, 92 62, 106 66" />
      <text x="100" y="102" textAnchor="middle" className="ilp-a-cap" data-tone="maybe">four rebuilds</text>
    </g>
  ),
  'mig-one': (
    <g>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${16 + i * 26},26)`}>
          <g data-b="pop">
            <rect width="20" height="28" rx="1.5" className="ilp-a-sheet" data-tone="later" />
          </g>
        </g>
      ))}
      <g transform="translate(96,22)">
        <g data-b="pop">
          <rect width="20" height="28" rx="1.5" className="ilp-a-sheet" data-tone="later" />
          <path d="M3 4 L17 24" className="ilp-a-line" data-tone="pencil" />
        </g>
      </g>
      <Arrow d="M118 40 C134 40, 140 50, 146 56" />
      <g transform="translate(148,48)">
        <g data-b="pop">
          <rect width="32" height="44" rx="1.5" className="ilp-a-sheet" data-tone="blue" />
          <path d="M5 9h22M5 15h16" className="ilp-a-hair" />
        </g>
      </g>
      <text x="62" y="80" textAnchor="middle" className="ilp-a-cap">Second Breath → new</text>
    </g>
  ),
  /* rev E · the site's look: white sheets, fixed colours (pictures of the screens) */
  'look-a': (
    <g className="ilx-art">
      <g data-b="pop">
        <PaperSheet x={44} y={4} w={112} h={100} />
        <text x="66" y="24" className="ilx-art-t">Proof</text>
        <path d="M66 31h64M66 37h50" className="ilx-art-rule ilx-art-rule--soft" />
        <rect x="58" y="49" width="86" height="34" className="ilx-art-shadow" />
        <rect x="56" y="45" width="88" height="36" className="ilx-art-print" />
        <image href={heroPhone} x="59" y="48" width="82" height="30" preserveAspectRatio="xMidYMid slice" />
        <path d="M66 91h68M66 97h52" className="ilx-art-rule ilx-art-rule--soft" />
      </g>
    </g>
  ),
  'look-b': (
    <g className="ilx-art">
      <g data-b="pop">
        <PaperSheet x={22} y={4} w={156} h={100} />
        <text x="32" y="22" className="ilx-art-t">Proof</text>
        <path d="M32 29h70" className="ilx-art-rule ilx-art-rule--soft" />
        <path d="M124 16h40M124 22h32M124 28h36" className="ilx-art-rule ilx-art-rule--soft" style={{ strokeWidth: 1.1 }} />
        {HERO_IMG ? <image href={HERO_IMG} x="22.5" y="38" width="155" height="30" preserveAspectRatio="xMidYMid slice" /> : <rect x="22.5" y="38" width="155" height="30" fill="#d9d4cc" />}
        <path d="M32 76h70M32 84h70M32 92h56" className="ilx-art-rule ilx-art-rule--soft" />
        <path d={rect(124, 76, 40, 20, 4, 0.4)} className="ilx-dw-ink ilx-dw-ink--thin" />
        <path d="M118 86h6" stroke="#2f62c9" strokeWidth="0.8" />
        <circle cx="114.5" cy="86" r="3.2" fill="none" stroke="#2f62c9" strokeWidth="1" />
      </g>
    </g>
  ),
  'look-c': (
    <g className="ilx-art">
      <g data-b="pop">
        <PaperSheet x={22} y={4} w={156} h={100} />
        <text x="32" y="22" className="ilx-art-t">Proof</text>
        <path d="M142 26 A18 18 0 0 1 172 26" fill="none" stroke="#1b1b1a" strokeWidth="1.2" />
        <path d="M157 30 L164 17" stroke="#b3322a" strokeWidth="1.6" strokeLinecap="round" />
        {Array.from({ length: 30 }, (_, i) => {
          const a = 2 + Math.abs(Math.sin(i * 0.8) * 5 + Math.sin(i * 0.3) * 3);
          return <path key={i} d={`M${32 + i * 4.6} ${48 - a} V${48 + a}`} stroke="#1b1b1a" strokeWidth="1.3" strokeLinecap="round" opacity="0.8" />;
        })}
        <path d="M32 40 V56" stroke="#b3322a" strokeWidth="1.4" />
        {[0, 1].map((i) => (
          <g key={i} transform={`rotate(${i ? 5 : -5} ${120 + i * 26} 84)`}>
            <rect x={110 + i * 26 + 2} y="70" width="18" height="30" rx="3" fill="rgba(0,0,0,0.14)" style={{ filter: 'blur(1.5px)' }} />
            <rect x={110 + i * 26} y="67" width="18" height="30" rx="3" fill="#1d1e22" />
            <rect x={111.5 + i * 26} y="69" width="15" height="26" rx="1.5" fill="#fbf7f0" />
          </g>
        ))}
        <path d="M32 74h56M32 82h56M32 90h40" className="ilx-art-rule ilx-art-rule--soft" />
      </g>
    </g>
  ),
  /* rev E · home layout */
  'lay-capture': (
    <g className="ilx-art">
      <g data-b="pop">
        <PaperSheet x={24} y={8} w={152} h={86} />
        <DBox x={60} y={18} w={80} h={24} seed={3} over={6} />
        <path d="M60 50h48M60 56h40" className="ilx-art-rule ilx-art-rule--soft" />
        <path d={hachure(60, 62, 24, 7, 2.4, 9)} className="ilx-dw-hatch ilx-dw-hatch--dark" />
        <rect x="60" y="62" width="24" height="7" fill="none" stroke="#1b1b1a" strokeWidth="1.1" />
        <path d="M60 78h80M60 85h80" className="ilx-art-rule ilx-art-rule--soft" />
      </g>
      <text x="100" y="106" textAnchor="middle" className="ilp-a-cap">field · inbox · ideas</text>
    </g>
  ),
  'lay-list': (
    <g className="ilx-art">
      <g data-b="pop">
        <PaperSheet x={24} y={8} w={152} h={86} />
        <DBox x={34} y={16} w={132} h={13} seed={4} over={5} />
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <path d={`M34 ${42 + i * 11}h${50 + ((i * 23) % 30)}`} className="ilx-art-rule" />
            <path d={`M128 ${42 + i * 11}h26`} className="ilx-art-rule ilx-art-rule--soft" />
          </g>
        ))}
      </g>
      <text x="100" y="106" textAnchor="middle" className="ilp-a-cap">one list, newest first</text>
    </g>
  ),
  'lay-console': (
    <g className="ilx-art">
      <g data-b="pop">
        <PaperSheet x={24} y={8} w={152} h={86} />
        <DBox x={34} y={18} w={56} h={18} seed={3} over={5} />
        <path d={ellipse(48, 56, 8, 8, 4)} className="ilx-dw-ink ilx-dw-ink--thin" />
        <path d={ellipse(76, 56, 8, 8, 5)} className="ilx-dw-ink ilx-dw-ink--thin" />
        <rect x="34" y="74" width="56" height="9" fill="none" stroke="#1b1b1a" strokeWidth="1.2" />
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <rect x={108 + i * 14} y="18" width="1.6" height="66" fill="#1b1b1a" opacity="0.5" />
            <path d={hachure(104 + i * 14, [72, 72, 56, 42, 26][i], 9.6, 7, 2.4, i + 3)} className="ilx-dw-hatch ilx-dw-hatch--dark" />
            <rect x={104 + i * 14} y={[72, 72, 56, 42, 26][i]} width="9.6" height="7" fill="none" stroke="#1b1b1a" strokeWidth="1.1" />
          </g>
        ))}
      </g>
      <text x="100" y="106" textAnchor="middle" className="ilp-a-cap">new idea · a fader per idea</text>
    </g>
  ),
  /* rev C · sign-in */
  'auth-pass': (
    <g>
      <g transform="translate(30,28)">
        <g data-b="pop">{phoneShape(0, 0, 1.1)}</g>
      </g>
      <Arrow d="M66 54 H90" />
      <g data-b="pop">
        <rect x="96" y="40" width="80" height="26" rx="2" className="ilp-a-sheet" />
        <text x="136" y="57" textAnchor="middle" className="ilp-a-code">• • • • • •</text>
      </g>
      <text x="100" y="100" textAnchor="middle" className="ilp-a-cap">remembered per device</text>
    </g>
  ),
  'auth-access': (
    <g>
      <g data-b="pop">
        <path d="M24 34h60v40H24z" className="ilp-a-sheet" />
        <path d="M24 34l30 22 30-22" className="ilp-a-line" />
      </g>
      <Arrow d="M90 54 H114" />
      <g data-b="pop">
        <rect x="120" y="40" width="60" height="26" rx="2" className="ilp-a-sheet" />
        <text x="150" y="57" textAnchor="middle" className="ilp-a-code">482 913</text>
      </g>
      <text x="100" y="100" textAnchor="middle" className="ilp-a-cap">a code by email</text>
    </g>
  ),
  'auth-portal': (
    <g>
      <g data-b="pop">
        <rect x="22" y="32" width="66" height="40" rx="2" className="ilp-a-sheet" data-tone="later" />
        <text x="55" y="56" textAnchor="middle" className="ilp-a-code">portal</text>
      </g>
      <path d="M90 52 H110" className="ilp-a-line" data-tone="maybe" data-b="draw" />
      <g data-b="pop">
        <rect x="112" y="32" width="66" height="40" rx="2" className="ilp-a-sheet" />
        <text x="145" y="56" textAnchor="middle" className="ilp-a-code">site</text>
      </g>
      <text x="100" y="100" textAnchor="middle" className="ilp-a-cap" data-tone="maybe">tied back to the portal</text>
    </g>
  ),
  /* rev C · design options per tier */
  'des-tier': desRow([2, 2, 3], true),
  'des-two': desRow([2, 2, 2]),
  'des-three': desRow([3, 3, 3]),
  /* rev C · capture + pull */
  'cap-page': (
    <g>
      <g transform="translate(24,24)">
        <g data-b="pop">
          {phoneShape(0, 0, 1.2)}
          <path d="M6 14h20M6 20h16M6 26h18" className="ilp-a-hair" />
          <rect x="5" y="44" width="22" height="7" className="ilp-a-solid" data-tone="pencil" />
        </g>
      </g>
      <Arrow d="M66 54 H100" />
      <g data-b="pop">
        <rect x="106" y="30" width="72" height="48" rx="2" className="ilp-a-sheet" />
        <text x="114" y="44" className="ilp-a-cap">inbox</text>
        <path d="M114 54h52M114 64h40" className="ilp-a-hair" />
      </g>
      <text x="100" y="102" textAnchor="middle" className="ilp-a-cap">type or dictate · one tap</text>
    </g>
  ),
  'cap-voice': (
    <g>
      <g transform="translate(24,24)">
        <g data-b="pop">
          {phoneShape(0, 0, 1.2)}
          <path d="M6 30v-4M10 32v-10M14 34v-14M18 31v-8M22 29v-3M26 30v-5" className="ilp-a-line" data-tone="pencil" />
        </g>
      </g>
      <Arrow d="M66 54 H96" />
      <g data-b="pop">
        <rect x="102" y="36" width="34" height="36" rx="2" className="ilp-a-solid" data-tone="green" />
        <text x="119" y="58" textAnchor="middle" className="ilp-a-code">R2</text>
      </g>
      <Arrow d="M140 54 H156" />
      <g data-b="pop">
        <rect x="160" y="38" width="30" height="24" rx="2" className="ilp-a-dev" />
        <path d="M175 62v6M168 70h14" className="ilp-a-line" />
      </g>
      <text x="100" y="102" textAnchor="middle" className="ilp-a-cap">transcribed at the PC</text>
    </g>
  ),
  'cap-app': (
    <g>
      <g data-b="pop">
        <path d="M26 30h70v32H52l-12 10v-10H26z" className="ilp-a-sheet" />
        <text x="61" y="50" textAnchor="middle" className="ilp-a-code">save_idea</text>
      </g>
      <Arrow d="M100 48 H124" />
      <g data-b="pop">
        <rect x="128" y="30" width="54" height="40" rx="2" className="ilp-a-sheet" />
        <text x="136" y="44" className="ilp-a-cap">inbox</text>
        <path d="M136 54h36M136 62h26" className="ilp-a-hair" />
      </g>
      <text x="100" y="98" textAnchor="middle" className="ilp-a-cap">from a chat on the phone</text>
    </g>
  ),
  'pull-one': pullArt(1, 'one at a time'),
  'pull-all': pullArt(3, 'all in one go'),
  'pull-pick': (
    <g>
      <g data-b="pop">
        <rect x="30" y="18" width="92" height="66" rx="2" className="ilp-a-sheet" />
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <rect x="38" y={28 + i * 18} width="9" height="9" className="ilp-a-sheet" />
            <path d={`M54 ${33 + i * 18}h56`} className="ilp-a-hair" />
          </g>
        ))}
        <path d="M39 50l3 3 5-6" className="ilp-a-line" data-tone="pencil" />
      </g>
      <text x="152" y="62" textAnchor="middle" className="ilp-a-code" style={{ fontSize: 30 }}>
        ?
      </text>
      <text x="100" y="102" textAnchor="middle" className="ilp-a-cap">you choose which</text>
    </g>
  ),
  'store-supa': (
    <g>
      <g data-b="pop">
        <ellipse cx="100" cy="30" rx="26" ry="7" className="ilp-a-solid" data-tone="green" />
        <path d="M74 30v36c0 4 12 7 26 7s26-3 26-7V30" className="ilp-a-solid" data-tone="green" />
      </g>
      <g data-b="pop">
        <rect x="12" y="40" width="44" height="26" rx="2" className="ilp-a-sheet" data-tone="later" />
        <text x="34" y="57" textAnchor="middle" className="ilp-a-code">portal</text>
      </g>
      <g data-b="pop">
        <rect x="144" y="40" width="44" height="26" rx="2" className="ilp-a-sheet" />
        <text x="166" y="57" textAnchor="middle" className="ilp-a-code">site</text>
      </g>
      <path d="M58 53 H72 M128 53 H142" className="ilp-a-line" data-b="draw" />
      <text x="100" y="100" textAnchor="middle" className="ilp-a-cap" data-tone="maybe">one database, two sites</text>
    </g>
  ),
  'pay-later': (
    <g>
      <g data-b="pop">
        <path d="M40 46h120l-10 44H50z" className="ilp-a-sheet" />
        <ellipse cx="100" cy="46" rx="60" ry="6" className="ilp-a-sheet" />
      </g>
      <g data-b="pop">
        <circle cx="100" cy="30" r="12" className="ilp-a-solid" data-tone="amber" />
        <text x="100" y="34" textAnchor="middle" className="ilp-a-code">$</text>
      </g>
      <text x="100" y="104" textAnchor="middle" className="ilp-a-cap">pay at the counter</text>
    </g>
  ),
  'pay-now': (
    <g>
      <g transform="translate(66,22)">
        <g data-b="pop">
          {phoneShape(0, 0, 1.2)}
          <rect x="5" y="20" width="22" height="14" rx="2" className="ilp-a-solid" data-tone="blue" />
        </g>
      </g>
      <path d="M112 40a12 12 0 010 20M120 34a20 20 0 010 32" className="ilp-a-line" data-b="draw" />
      <text x="100" y="104" textAnchor="middle" className="ilp-a-cap">pay when reserving</text>
    </g>
  ),
};

export function OptionArt({ id }) {
  return <Mini id={id} />;
}

/* the made-up specimen: screens in devices, plus its option drawings */
export function SpecimenArt({ id }) {
  if (id === 'proof-list') return <Phone width={262}><ProofList /></Phone>;
  if (id === 'proof-tray') return <Phone width={262}><ProofTray /></Phone>;
  if (id === 'proof-sheet') return <ProofBakeSheet />;
  return <Mini id={id} />;
}

/* ── the idea in one picture ─────────────────────────────────────────────── */
const WAVE = [6, 14, 22, 10, 30, 18, 38, 24, 12, 34, 20, 8, 28, 16, 36, 22, 10, 26, 14, 6];

function HeroWide() {
  return (
    <svg className="ilp-svg ilp-hero-art" viewBox="0 -8 980 256" role="img" aria-label="A voice note becomes a plan drawn by a team; you pick and note; it goes round; once approved it becomes a build prompt.">
      <Defs />
      {/* 1 · you talk */}
      <g transform="translate(20,70)">
        <g data-b="pop">
          <rect width="200" height="120" rx="3" className="ilp-a-sheet" />
          {WAVE.map((h, i) => (
            <rect key={i} x={16 + i * 8.6} y={60 - h} width="4.4" height={h * 2} rx="2" className="ilp-a-wave" />
          ))}
        </g>
        <text x="4" y="-14" className="ilp-hand ilp-a-quote" data-b="fade">“bakery thing… dunno about payments”</text>
      </g>
      <Arrow d="M232 130 H286" />
      {/* 2 · the team draws */}
      <g transform="translate(300,40)">
        <Sheet x={0} y={14} w={128} h={170} />
        <Sheet x={22} y={6} w={128} h={170} />
        <g transform="translate(44,0)">
          <g data-b="pop">
            <rect width="132" height="178" rx="2" className="ilp-a-sheet" data-tone="paper" />
            <path d="M10 14h70M10 22h50" className="ilp-a-hair" />
            <rect x="10" y="34" width="52" height="40" rx="2" className="ilp-a-solid" data-tone="blue" />
            <path d="M70 40h50M70 48h40M70 56h48" className="ilp-a-hair" />
            <path d="M14 112 A28 28 0 0 1 70 112" className="ilp-a-line" data-tone="amber" />
            <path d="M42 112 L58 94" className="ilp-a-line" />
            <rect x="80" y="88" width="20" height="30" rx="1" className="ilp-a-solid" data-tone="magenta" />
            <rect x="104" y="98" width="20" height="20" rx="1" className="ilp-a-solid" data-tone="green" />
            <path d="M10 140h112M10 152h80M10 164h96" className="ilp-a-hair" />
          </g>
        </g>
        <text x="110" y="192" textAnchor="middle" className="ilp-a-cap">the team draws it</text>
      </g>
      {/* 3 · you pick */}
      <g transform="translate(540,52)">
        <g data-b="pop">
          <rect width="170" height="150" rx="2" className="ilp-a-sheet" />
          <rect x="12" y="22" width="44" height="58" rx="2" className="ilp-a-sheet" />
          <rect x="63" y="22" width="44" height="58" rx="2" className="ilp-a-sheet" />
          <rect x="114" y="22" width="44" height="58" rx="2" className="ilp-a-sheet" />
          <text x="34" y="98" textAnchor="middle" className="ilp-a-code">A</text>
          <text x="85" y="98" textAnchor="middle" className="ilp-a-code">B</text>
          <text x="136" y="98" textAnchor="middle" className="ilp-a-code">C</text>
        </g>
        <path d="M64 88 C58 70, 64 16, 88 14 C114 12, 116 64, 110 88 C104 106, 66 106, 64 88" className="ilp-a-ring" data-b="draw" />
        <text x="18" y="132" className="ilp-hand ilp-a-note" data-b="fade">B, but warmer</text>
        <text x="85" y="180" textAnchor="middle" className="ilp-a-cap">you pick + note</text>
      </g>
      {/* the loop: your picks go back to the team */}
      <path d="M612 50 C590 -2, 480 -4, 452 40" className="ilp-a-arrow" data-tone="pencil" data-dash="" markerEnd="url(#ilp-art-head)" data-b="fade" />
      <text x="534" y="6" textAnchor="middle" className="ilp-hand ilp-a-note" data-b="fade">round again ↺</text>
      <Arrow d="M720 130 H770" />
      {/* 4 · approved → prompt */}
      <g transform="translate(780,64)">
        <g data-b="pop">
          <rect width="170" height="132" rx="3" className="ilp-a-code-bg" />
          <path d="M14 24h70M14 38h110M24 52h96M24 66h80M14 80h120M14 94h60" className="ilp-a-codeline" />
        </g>
        <g transform="translate(80,92)">
          <g data-b="pop">
            <rect x="-6" y="-24" width="104" height="38" rx="2" className="ilp-a-stamp" transform="rotate(-8)" />
            <text x="46" y="2" textAnchor="middle" className="ilp-a-stamptext" transform="rotate(-8)">APPROVED</text>
          </g>
        </g>
        <text x="85" y="168" textAnchor="middle" className="ilp-a-cap">approved → build prompt</text>
      </g>
      <text x="120" y="232" textAnchor="middle" className="ilp-a-cap">you talk</text>
    </svg>
  );
}

function HeroNarrow({ w }) {
  const s = Math.min(1, w / 340);
  return (
    <svg className="ilp-svg ilp-hero-art" viewBox="0 0 340 560" width={w} height={560 * s} role="img" aria-label="A voice note becomes a plan drawn by a team; you pick and note; it goes round; once approved it becomes a build prompt.">
      <Defs />
      <g transform="translate(20,30)">
        <g data-b="pop">
          <rect width="300" height="74" rx="3" className="ilp-a-sheet" />
          {WAVE.map((h, i) => (
            <rect key={i} x={16 + i * 14} y={37 - h * 0.8} width="6" height={h * 1.6} rx="3" className="ilp-a-wave" />
          ))}
        </g>
        <text x="0" y="-10" className="ilp-hand ilp-a-quote" data-b="fade">“bakery thing… dunno about payments”</text>
      </g>
      <Arrow d="M170 114 V146" />
      <g transform="translate(70,152)">
        <Sheet x={0} y={10} w={150} h={110} />
        <g transform="translate(40,0)">
          <g data-b="pop">
            <rect width="160" height="118" rx="2" className="ilp-a-sheet" data-tone="paper" />
            <rect x="12" y="16" width="56" height="40" rx="2" className="ilp-a-solid" data-tone="blue" />
            <path d="M78 22h66M78 30h50M78 38h60" className="ilp-a-hair" />
            <rect x="78" y="62" width="22" height="34" rx="1" className="ilp-a-solid" data-tone="magenta" />
            <rect x="106" y="74" width="22" height="22" rx="1" className="ilp-a-solid" data-tone="green" />
            <path d="M16 96 A26 26 0 0 1 66 96" className="ilp-a-line" data-tone="amber" />
          </g>
        </g>
      </g>
      <text x="170" y="292" textAnchor="middle" className="ilp-a-cap">the team draws it</text>
      <Arrow d="M170 300 V330" />
      <g transform="translate(40,336)">
        <g data-b="pop">
          <rect width="260" height="84" rx="2" className="ilp-a-sheet" />
          <rect x="14" y="14" width="70" height="44" rx="2" className="ilp-a-sheet" />
          <rect x="95" y="14" width="70" height="44" rx="2" className="ilp-a-sheet" />
          <rect x="176" y="14" width="70" height="44" rx="2" className="ilp-a-sheet" />
        </g>
        <path d="M92 40 C88 14, 120 6, 140 8 C170 10, 172 50, 162 64 C150 76, 96 72, 92 40" className="ilp-a-ring" data-b="draw" />
        <text x="196" y="76" className="ilp-hand ilp-a-note" data-b="fade">B, but warmer</text>
      </g>
      <text x="170" y="440" textAnchor="middle" className="ilp-a-cap">you pick + note · round again ↺</text>
      <Arrow d="M170 448 V474" />
      <g transform="translate(60,480)">
        <g data-b="pop">
          <rect width="220" height="64" rx="3" className="ilp-a-code-bg" />
          <path d="M14 18h80M14 30h150M24 42h110" className="ilp-a-codeline" />
        </g>
        <g transform="translate(120,40)">
          <g data-b="pop">
            <rect x="-6" y="-22" width="100" height="34" rx="2" className="ilp-a-stamp" transform="rotate(-8)" />
            <text x="44" y="2" textAnchor="middle" className="ilp-a-stamptext" transform="rotate(-8)">APPROVED</text>
          </g>
        </g>
      </g>
    </svg>
  );
}

export function HeroArt() {
  const [ref, w] = useWidth();
  return (
    <div ref={ref} className="ilp-measure" style={w ? undefined : { minHeight: 300 }}>
      {w > 0 && (w < 760 ? <HeroNarrow w={w} /> : <HeroWide />)}
    </div>
  );
}
