import Loaf from './Loaf';

/* ============================================================================
   PROOF (a MADE-UP specimen idea) — the mock screens the designer would draw.
   Live HTML in the app's own colours (.prf-*), so they look the same in every
   portal theme, like screenshots. Two genuinely different directions:
     A · The shop list     a familiar food-order list (James's default rule:
                           a layout people already know)
     B · Tomorrow's tray   the morning's bake drawn as a tray you reserve from
   plus the baker's 4 a.m. bake sheet, shared by both.
   ========================================================================== */

const MENU = [
  { kind: 'boule', name: 'Country sourdough', g: '800 g', p: '9.50', left: 6, qty: 1 },
  { kind: 'rye', name: 'Seeded rye', g: '750 g', p: '10.00', left: 9, qty: 0 },
  { kind: 'fruit', name: 'Fruit loaf', g: '600 g', p: '8.50', left: 0, qty: 0 },
  { kind: 'baguette', name: 'Baguette', g: '300 g', p: '4.50', left: 14, qty: 2 },
];

export function ProofList() {
  return (
    <div className="prf prf-list">
      <header className="prf-list__head">
        <span className="prf-brand">Hartley Lane Bakehouse</span>
        <span className="prf-sub">Order by 8 pm · collect from 7 am</span>
      </header>
      <nav className="prf-days" aria-label="Pickup day">
        <span data-on="">Tomorrow · Sat 6</span>
        <span>Sun 7</span>
        <span>Tue 9</span>
      </nav>
      <div className="prf-slot">
        Collect <strong>7:00 – 7:30</strong>
        <span aria-hidden="true">▾</span>
      </div>
      <ul className="prf-menu">
        {MENU.map((m) => (
          <li key={m.name} data-out={m.left === 0 || undefined}>
            <Loaf kind={m.kind} size={50} dim={m.left === 0} />
            <span className="prf-menu__t">
              <strong>{m.name}</strong>
              <span>
                {m.g} · {m.left ? `${m.left} left` : 'sold out'}
              </span>
            </span>
            <span className="prf-menu__r">
              <span className="prf-price">${m.p}</span>
              {m.left > 0 &&
                (m.qty ? (
                  <span className="prf-step">
                    <i>−</i>
                    <b>{m.qty}</b>
                    <i>+</i>
                  </span>
                ) : (
                  <span className="prf-add">Add</span>
                ))}
            </span>
          </li>
        ))}
      </ul>
      <div className="prf-bar">
        <span>
          3 loaves · <strong>$18.50</strong>
        </span>
        <span className="prf-bar__go">Reserve &amp; pay →</span>
      </div>
    </div>
  );
}

const TRAY = [
  ['boule', 'you'], ['boule', 'taken'], ['boule', 'free'], ['boule', 'free'],
  ['rye', 'taken'], ['rye', 'free'], ['rye', 'free'], ['baguette', 'you'],
  ['baguette', 'free'], ['baguette', 'taken'], ['fruit', 'taken'], ['fruit', 'taken'],
];

export function ProofTray() {
  return (
    <div className="prf prf-tray">
      <header className="prf-tray__head">
        <span className="prf-kicker">Hartley Lane · Saturday</span>
        <span className="prf-brand prf-brand--big">Tomorrow’s tray</span>
        <span className="prf-sub">Out of the oven at 6:40. Tap a loaf to hold it.</span>
      </header>
      <div className="prf-tray__tray">
        {TRAY.map(([k, s], i) => (
          <span key={i} className="prf-tray__cell" data-s={s}>
            <Loaf kind={k} size={52} dim={s === 'taken'} />
            {s === 'you' && <b className="prf-tray__tag">yours</b>}
          </span>
        ))}
      </div>
      <div className="prf-tray__key">
        <span><i data-s="free" />free</span>
        <span><i data-s="you" />held for you</span>
        <span><i data-s="taken" />taken</span>
      </div>
      <div className="prf-tray__slots">
        <span>Collect</span>
        <b>7:00</b>
        <b data-on="">7:15</b>
        <b>7:30</b>
        <b>7:45</b>
      </div>
      <div className="prf-bar prf-bar--tray">
        <span>
          2 held · <strong>$14.00</strong>
        </span>
        <span className="prf-bar__go">Hold my loaves →</span>
      </div>
    </div>
  );
}

const SHEET = [
  { kind: 'boule', name: 'Country sourdough', pre: 31, walk: 24, kg: 44.0 },
  { kind: 'rye', name: 'Seeded rye', pre: 12, walk: 10, kg: 16.5 },
  { kind: 'fruit', name: 'Fruit loaf', pre: 18, walk: 6, kg: 14.4 },
  { kind: 'baguette', name: 'Baguette', pre: 22, walk: 30, kg: 15.6 },
];

export function ProofBakeSheet() {
  return (
    <div className="prf prf-sheet">
      <header className="prf-sheet__head">
        <span className="prf-brand">Bake sheet · Sat 6 Dec</span>
        <span className="prf-sub">Orders closed 8:00 pm · 83 pre-ordered loaves</span>
      </header>
      <table className="prf-sheet__t">
        <thead>
          <tr>
            <th scope="col">Loaf</th>
            <th scope="col">Pre-ordered</th>
            <th scope="col">+ Walk-in guess</th>
            <th scope="col">Bake</th>
            <th scope="col">Weight</th>
          </tr>
        </thead>
        <tbody>
          {SHEET.map((r) => (
            <tr key={r.name}>
              <th scope="row">
                <Loaf kind={r.kind} size={34} />
                {r.name}
              </th>
              <td>{r.pre}</td>
              <td>{r.walk}</td>
              <td className="prf-sheet__bake">{r.pre + r.walk}</td>
              <td>{r.kg.toFixed(1)} kg</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="prf-sheet__foot">Walk-in guess = last 4 Saturdays, average. Tap a number to change it.</p>
    </div>
  );
}
