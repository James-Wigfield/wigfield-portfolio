import { useId } from 'react';
import playImg from './look-play.webp';
import sheetImg from './look-sheet.webp';
import hideImg from './look-hide.webp';
import titleImg from './look-title.webp';

/* ============================================================================
   HOUSE HORROR · PLAN — the boards (pre-production frames).
   Every frame is 2.39:1 and always night: a fixed palette of moon, fog,
   tungsten and one warning red. Two boards are paintovers: a Blender Cycles
   plate of the real house (tools/house-horror-plan/blender/look_test.py) with
   the HUD or the scale drawn on top. The rest are hand-built SVG. Numbered
   markers sit in HTML over the frame (Board in tabs.jsx), so they stay
   readable on a phone; small decorative SVG text is .hhp-fine (hidden there).
   ========================================================================== */

export const W = 1200;
export const H = 502;
const C = {
  bg: '#07090d',
  bg2: '#0c1017',
  fog: '#3a4658',
  moon: '#9fb4d8',
  moonHi: '#c9d6ea',
  pale: '#cfcac0',
  warm: '#f2a65a',
  warmHi: '#ffd7a3',
  red: '#d9533f',
  ink: '#e8e6e1',
  dim: '#8a93a3',
};

/* film grain + vignette shared by the SVG frames */
function Finish({ id, vignette = 0.75, grain = 0.12 }) {
  return (
    <>
      <defs>
        <filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" stitchTiles="stitch" />
          <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.6 -0.55" />
        </filter>
        <radialGradient id={`${id}-vig`} cx="50%" cy="48%" r="72%">
          <stop offset="55%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity={vignette} />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-vig)`} />
      <rect width={W} height={H} filter={`url(#${id}-grain)`} opacity={grain} style={{ mixBlendMode: 'screen' }} />
    </>
  );
}

function useNs() {
  return `hh${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
}

/* ── 1 · in play: the library hall at 3:07 (Cycles plate + phone HUD) ───── */
const PW = 1600;
const PH = 669;

export function FirstPerson() {
  return (
    <>
      <img src={playImg} width={PW} height={PH} alt="" className="hhp-still hhp-plate" />
      <svg viewBox={`0 0 ${PW} ${PH}`} className="hhp-overlay" role="img" aria-label="First person in the upstairs library hall at 3 a.m.: torchlight on the cupboards, moonlight on the window seat, the end of the hall in darkness with something standing in the bedroom doorway, and the phone raised in the lower left showing only the time.">
        <g transform="translate(96 470) rotate(-6)">
          <rect x="0" y="0" width="150" height="270" rx="20" fill="#030405" />
          <rect x="6" y="6" width="138" height="258" rx="15" fill="#0d121a" />
          <rect x="6" y="6" width="138" height="258" rx="15" fill="none" stroke="#9fb4d8" strokeOpacity="0.12" />
          <text x="75" y="84" textAnchor="middle" fill="#dfe3ea" fontFamily="system-ui, -apple-system, 'Segoe UI', sans-serif" fontSize="46" fontWeight="300">3:07</text>
          <text className="hhp-fine" x="75" y="108" textAnchor="middle" fill="#7f8896" fontFamily="system-ui, -apple-system, 'Segoe UI', sans-serif" fontSize="13">Sunday 29 November</text>
        </g>
      </svg>
    </>
  );
}

/* ── 3 · the creature sheet: a Cycles silhouette line-up + a scale ruled over it
   ortho camera: 13.2 m across 1600 px (121.2 px/m), floor at y = 544 ─────── */
const SPM = 121.2;
const FLOOR = 544;
const hy = (m) => FLOOR - m * SPM;
const SX = { person: 133, hang: 448, phone: 764, duck: 1091, glass: 1442 };

export function CreatureSheet() {
  return (
    <>
      <img src={sheetImg} width={PW} height={PH} alt="" className="hhp-still hhp-plate" />
      <svg viewBox={`0 0 ${PW} ${PH}`} className="hhp-overlay" role="img" aria-label="Silhouette sheet of the Understudy: a person 1.78 m tall for scale, then four poses at 2.15 m: listening with its head tilted, rehearsing with empty hands held like a phone, ducking under a 2.04 m door frame, and pressed to a pane of glass.">
        <line x1="40" x2={PW - 40} y1={FLOOR} y2={FLOOR} stroke={C.ink} strokeOpacity="0.45" />
        {[1, 2].map((m) => (
          <g key={m}>
            <line x1="40" x2={PW - 40} y1={hy(m)} y2={hy(m)} stroke={C.ink} strokeOpacity="0.1" strokeDasharray="2 8" />
            <text className="hhp-fine" x="44" y={hy(m) - 6} fill={C.dim} fontFamily="ui-monospace, monospace" fontSize="15">{m}.0 m</text>
          </g>
        ))}
        <line x1="40" x2={PW - 40} y1={hy(2.74)} y2={hy(2.74)} stroke={C.warm} strokeOpacity="0.45" strokeDasharray="10 8" />
        <text className="hhp-fine" x="44" y={hy(2.74) - 8} fill={C.warm} fillOpacity="0.8" fontFamily="ui-monospace, monospace" fontSize="15" letterSpacing="1.5">CEILING 2.74 M</text>
        <line x1={SX.person - 70} x2={SX.glass + 70} y1={hy(2.15)} y2={hy(2.15)} stroke={C.red} strokeOpacity="0.5" strokeDasharray="3 5" />
        <text className="hhp-fine" x={SX.person + 52} y={hy(2.15) - 8} fill={C.red} fillOpacity="0.85" fontFamily="ui-monospace, monospace" fontSize="15" letterSpacing="1.5">IT · 2.15 M</text>
        <line x1={SX.person - 60} x2={SX.person + 60} y1={hy(1.78)} y2={hy(1.78)} stroke={C.ink} strokeOpacity="0.5" />
        <text className="hhp-fine" x={SX.person} y={FLOOR + 30} textAnchor="middle" fill={C.ink} fillOpacity="0.75" fontFamily="ui-monospace, monospace" fontSize="15" letterSpacing="1.5">YOU · 1.78 M</text>
        <text className="hhp-fine" x={SX.duck} y={FLOOR + 30} textAnchor="middle" fill={C.ink} fillOpacity="0.75" fontFamily="ui-monospace, monospace" fontSize="15" letterSpacing="1.5">DOOR 2.04 M</text>
        <text className="hhp-fine" x={SX.glass - 10} y={FLOOR + 30} textAnchor="middle" fill={C.ink} fillOpacity="0.75" fontFamily="ui-monospace, monospace" fontSize="15" letterSpacing="1.5">GLASS</text>
      </svg>
    </>
  );
}

/* ── 2 · hiding: inside the robe, a slit of bedroom ─────────────────────── */
export function Hiding() {
  return <img src={hideImg} width={PW} height={PH} alt="Hiding under your own bed: the slats above, the bed leg, and two feet in socks standing in the moonlight a metre away." className="hhp-still hhp-plate" />;
}

/* ── 4 · title screen ───────────────────────────────────────────────────── */
export function TitleScreen({ title = 'Second Breath' }) {
  return (
    <>
      <img src={titleImg} width={PW} height={PH} alt="" className="hhp-still hhp-plate" />
      <svg viewBox={`0 0 ${PW} ${PH}`} className="hhp-overlay" role="img" aria-label={`Title screen: ${title}, over a dead street at night with one streetlight and one lit window left.`}>
        <defs>
          <linearGradient id="hhp-title-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#05070b" stopOpacity="0.7" />
            <stop offset="1" stopColor="#05070b" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width={PW} height="260" fill="url(#hhp-title-sky)" />
        <text x={PW / 2} y="150" textAnchor="middle" fill="#e8e6e1" fontFamily="'Cormorant Garamond', Georgia, serif" fontSize="58" letterSpacing="9" fontWeight="500">{title}</text>
        <g fontFamily="system-ui, -apple-system, 'Segoe UI', sans-serif" fontSize="19" textAnchor="middle">
          <text x={PW / 2} y="600" fill="#e8e6e1">Continue · Sunday 29 November</text>
          <text className="hhp-fine" x={PW / 2} y="632" fill="#8a93a3">Settings</text>
        </g>
      </svg>
    </>
  );
}

/* ── the three more ideas ───────────────────────────────────────────────── */

/* A · penthouse: the open-plan living at the top of a tower, rain on glass */
export function Penthouse() {
  const id = useNs();
  const lights = Array.from({ length: 260 }, (_, i) => {
    const x = (i * 131.7) % 1100 + 50;
    const y = 334 + ((i * 71.3) % 44);
    const warm = i % 7 === 0;
    return { x, y, r: 0.8 + ((i * 17) % 10) / 10, c: warm ? C.warm : i % 23 === 0 ? '#e0607e' : '#a8c4e6', o: 0.25 + ((i * 29) % 60) / 100 };
  });
  const towers = [[140, 230, 54], [230, 270, 40], [330, 190, 70], [460, 250, 46], [760, 210, 64], [880, 260, 44], [990, 175, 80], [1100, 240, 50]];
  const drops = Array.from({ length: 70 }, (_, i) => ({ x: (i * 83.1) % W, y: (i * 47.9) % 330 + 20, l: 8 + (i % 5) * 7 }));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="hhp-art" role="img" aria-label="The house's upstairs living room at the top of a tower: a rain-streaked glass wall, a city far below in fog, warm lamps inside.">
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#070b12" />
          <stop offset="0.55" stopColor="#14202c" />
          <stop offset="1" stopColor="#1d2a33" />
        </linearGradient>
        <linearGradient id={`${id}-haze`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a4a58" stopOpacity="0" />
          <stop offset="1" stopColor="#c08850" stopOpacity="0.28" />
        </linearGradient>
        <radialGradient id={`${id}-lamp`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={C.warmHi} stopOpacity="0.55" />
          <stop offset="1" stopColor={C.warm} stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}-b2`}><feGaussianBlur stdDeviation="1.2" /></filter>
        <filter id={`${id}-b8`}><feGaussianBlur stdDeviation="8" /></filter>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      {/* far towers in fog */}
      {towers.map(([x, top, w], i) => (
        <g key={i} filter={`url(#${id}-b2)`}>
          <rect x={x - w / 2} y={top} width={w} height={H - top} fill="#0c141c" opacity="0.92" />
          {Array.from({ length: 10 }, (_, k) => (
            <rect key={k} x={x - w / 2 + 6 + ((k * 13) % (w - 12))} y={top + 12 + k * 18} width="3" height="2" fill={k % 4 ? '#8fb0d6' : C.warm} opacity="0.5" />
          ))}
        </g>
      ))}
      <rect y="280" width={W} height="222" fill={`url(#${id}-haze)`} />
      {lights.map((l, i) => <circle key={i} cx={l.x} cy={l.y} r={l.r} fill={l.c} opacity={l.o} />)}
      {/* the glass wall: mullions + rain */}
      {[0, 300, 600, 900, 1200].map((x) => <rect key={x} x={x - 7} y="0" width="14" height="380" fill="#05070a" />)}
      <rect y="0" width={W} height="16" fill="#05070a" />
      {drops.map((d, i) => <line key={i} x1={d.x} y1={d.y} x2={d.x + 1.5} y2={d.y + d.l} stroke="#b9cbe0" strokeOpacity="0.28" strokeWidth="1.2" />)}
      {/* inside: the floor, the island, the sofa, two lamps */}
      <rect y="380" width={W} height="122" fill="#0d0b09" />
      <polygon points="0,380 1200,380 1200,392 0,392" fill="#16120e" />
      <ellipse cx="330" cy="392" rx="240" ry="60" fill={`url(#${id}-lamp)`} />
      <rect x="180" y="398" width="300" height="44" fill="#1a140f" />
      <rect x="180" y="398" width="300" height="5" fill={C.warm} opacity="0.4" />
      <path d="M770 452 h300 v-40 c0 -14 -10 -22 -24 -22 h-252 c-14 0 -24 8 -24 22 z" fill="#14100c" />
      <line x1="300" y1="300" x2="300" y2="396" stroke="#0d0b09" strokeWidth="2" />
      <ellipse cx="300" cy="300" rx="26" ry="10" fill={C.warmHi} opacity="0.9" />
      <ellipse cx="300" cy="316" rx="80" ry="50" fill={`url(#${id}-lamp)`} filter={`url(#${id}-b8)`} />
      <Finish id={id} vignette={0.7} grain={0.1} />
    </svg>
  );
}

/* B · house music: the plan as an instrument, rooms as reverbs */
export function HouseMusic({ rooms = [] }) {
  const id = useNs();
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="hhp-art" role="img" aria-label="The house plan as an instrument: a sound source in the foyer sends rings through the open doors, each room labelled with its reverb time.">
      <defs>
        <radialGradient id={`${id}-ring`} cx="50%" cy="50%" r="50%">
          <stop offset="0.6" stopColor={C.warm} stopOpacity="0" />
          <stop offset="0.95" stopColor={C.warm} stopOpacity="0.4" />
          <stop offset="1" stopColor={C.warm} stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${id}-house`}>
          {rooms.map((r) => <rect key={r.id} x={r.x} y={r.y} width={r.w} height={r.h} />)}
        </clipPath>
      </defs>
      <rect width={W} height={H} fill="#0a0c10" />
      {/* ripples clipped to the rooms: sound only travels inside */}
      <g clipPath={`url(#${id}-house)`}>
        {[60, 130, 210, 300, 400, 520, 650].map((r, i) => (
          <circle key={r} cx="560" cy="165" r={r} fill="none" stroke={C.warm} strokeOpacity={0.5 - i * 0.06} strokeWidth={2.2 - i * 0.2} />
        ))}
      </g>
      {rooms.map((r) => (
        <g key={r.id}>
          <rect x={r.x} y={r.y} width={r.w} height={r.h} fill="none" stroke={C.ink} strokeOpacity="0.5" strokeWidth="1.5" />
          <text className="hhp-fine" x={r.x + 8} y={r.y + 20} fill={C.dim} fontFamily="ui-monospace, monospace" fontSize="13" letterSpacing="1">{r.label}</text>
          <text className="hhp-fine" x={r.x + 8} y={r.y + 40} fill={C.ink} fontFamily="'Cormorant Garamond', Georgia, serif" fontSize="22">{r.rt}</text>
        </g>
      ))}
      <circle cx="560" cy="165" r="7" fill={C.warmHi} />
      {/* a waveform along the bottom: the same clap in three rooms */}
      {[0, 1, 2].map((k) => (
        <path
          key={k}
          d={Array.from({ length: 120 }, (_, i) => {
            const x = 90 + k * 360 + i * 2.6;
            const decay = Math.exp(-i / (k === 0 ? 70 : k === 1 ? 26 : 12));
            const y = 452 + Math.sin(i * 1.7 + k) * 26 * decay * (0.6 + ((i * 7) % 5) / 10);
            return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
          }).join(' ')}
          fill="none"
          stroke={k === 0 ? C.warm : C.moon}
          strokeOpacity="0.8"
          strokeWidth="1.4"
        />
      ))}
      <Finish id={id} vignette={0.6} grain={0.08} />
    </svg>
  );
}
