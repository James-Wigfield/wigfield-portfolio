import { useId } from 'react';

/* Loaves for the made-up specimen's mock screens. Fixed bakery colours: they
   are part of the app being planned, not the portal, so they never re-theme. */

const CRUST = {
  boule: ['#d8a25c', '#9a5a24'],
  batard: ['#d49a52', '#8f511e'],
  baguette: ['#e0ad66', '#a7642a'],
  tin: ['#e2b06c', '#a8682c'],
  rye: ['#8a5a36', '#4f3019'],
  fruit: ['#cf9450', '#8b4c1c'],
};

export default function Loaf({ kind = 'boule', size = 56, dim = false }) {
  const id = useId().replace(/:/g, '');
  const [hi, lo] = CRUST[kind] || CRUST.boule;
  const g = `url(#${id})`;
  let body;
  if (kind === 'baguette') {
    body = (
      <>
        <rect x="3" y="15" width="58" height="12" rx="6" fill={g} transform="rotate(-8 32 21)" />
        {[14, 24, 34, 44].map((x) => (
          <path key={x} d={`M${x} ${23 - (x - 14) * 0.14} l7 -5`} stroke="#f1d5a3" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        ))}
      </>
    );
  } else if (kind === 'tin' || kind === 'fruit') {
    body = (
      <>
        <path d="M10 34 V20 C10 9, 54 9, 54 20 V34 Z" fill={g} />
        <path d="M10 22 C10 13, 54 13, 54 22" stroke="#f0cf98" strokeWidth="1.2" fill="none" opacity="0.7" />
        {kind === 'fruit' && [[20, 24], [30, 28], [41, 23], [26, 31], [46, 30], [35, 21]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.5" fill="#3c1f10" />)}
      </>
    );
  } else {
    const rx = kind === 'batard' ? 28 : 25;
    const ry = kind === 'batard' ? 11 : 14;
    body = (
      <>
        <ellipse cx="32" cy="23" rx={rx} ry={ry} fill={g} />
        {kind === 'boule' && <path d="M18 21 C26 15, 38 15, 46 21 M24 27 C30 22, 40 22, 44 26" stroke="#f1d5a3" strokeWidth="1.8" strokeLinecap="round" fill="none" />}
        {kind === 'batard' && <path d="M12 25 C24 16, 40 15, 52 19" stroke="#f3d9a8" strokeWidth="2.2" strokeLinecap="round" fill="none" />}
        {kind === 'rye' &&
          [[18, 20], [24, 26], [30, 18], [36, 25], [42, 19], [46, 26], [28, 29], [38, 30]].map(([x, y]) => (
            <ellipse key={`${x}${y}`} cx={x} cy={y} rx="1.4" ry="0.8" fill="#e3cf9f" transform={`rotate(30 ${x} ${y})`} />
          ))}
      </>
    );
  }
  return (
    <svg className="prf-loaf" width={size} height={(size * 40) / 64} viewBox="0 0 64 40" aria-hidden="true" style={dim ? { filter: 'grayscale(1)', opacity: 0.38 } : undefined}>
      <defs>
        <radialGradient id={id} cx="40%" cy="30%" r="80%">
          <stop offset="0" stopColor={hi} />
          <stop offset="1" stopColor={lo} />
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="36" rx="25" ry="2.6" fill="#000" opacity="0.12" />
      {body}
    </svg>
  );
}
