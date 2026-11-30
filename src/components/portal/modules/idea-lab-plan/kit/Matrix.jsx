/* ============================================================================
   KIT · MATRIX — a dot table: rows × columns, each cell a mark.
     rows  [{ k, label, sub? }]
     cols  [{ k, label }]
     cells { [rowK]: { [colK]: 'all' | 'some' | 'no' | 'default' } }
     marks { all, some, no, default }   legend words (optional)
   ● all · ◐ some (adapted) · ○ no · ◉ default (the recommended one)
   ========================================================================== */

const MARK = {
  all: (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="5" className="ilp-mk ilp-mk--all" />
    </svg>
  ),
  some: (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="5" className="ilp-mk ilp-mk--ring" />
      <path d="M8 3a5 5 0 010 10z" className="ilp-mk ilp-mk--all" />
    </svg>
  ),
  no: (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="4.5" className="ilp-mk ilp-mk--ring ilp-mk--faint" />
    </svg>
  ),
  default: (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" className="ilp-mk ilp-mk--ring ilp-mk--pencil" />
      <circle cx="8" cy="8" r="3.6" className="ilp-mk ilp-mk--pencil-fill" />
    </svg>
  ),
};

export default function Matrix({ rows, cols, cells, marks, caption, className = '' }) {
  return (
    <div className={`ilp-matrix ${className}`}>
      <table>
        {caption && <caption className="ilp-sr">{caption}</caption>}
        <thead>
          <tr>
            <th scope="col" className="ilp-matrix__corner" />
            {cols.map((c) => (
              <th scope="col" key={c.k}>
                <span>{c.label}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.k}>
              <th scope="row">
                <strong>{r.label}</strong>
                {r.sub && <span>{r.sub}</span>}
              </th>
              {cols.map((c) => {
                const v = cells[r.k]?.[c.k] || 'no';
                return (
                  <td key={c.k} data-v={v} title={`${r.label} · ${c.label}: ${marks?.[v] || v}`}>
                    <span data-b="pop" className="ilp-matrix__mk">
                      {MARK[v]}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {marks && (
        <ul className="ilp-matrix__legend">
          {Object.entries(marks).map(([k, label]) => (
            <li key={k}>
              <span className="ilp-matrix__mk">{MARK[k]}</span>
              {label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
