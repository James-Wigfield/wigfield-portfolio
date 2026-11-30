import { AgentMark } from './Base';

/* ============================================================================
   KIT · PLAN STATUS — where a plan is in its life.
     <Stamp status rev />          the drafting stamp in the corner of a plan
     <StatusTrack current />       captured → draft → revised ↺ → approved →
                                   building, with shelved as a side exit
     <Revisions items />           the revision table: rev, status, who, what
   Status is the plan's (draft / revised / approved); the gallery shows the
   idea's life (captured / planned / building / shelved).
   ========================================================================== */

const STATUSES = [
  { id: 'captured', label: 'Captured', d: 'a voice note, no plan yet' },
  { id: 'draft', label: 'Draft', d: 'rev A, written by the team' },
  { id: 'revised', label: 'Revised', d: 'rev B, C… after your picks', loop: true },
  { id: 'approved', label: 'Approved', d: 'frozen, prompt written' },
  { id: 'building', label: 'Building', d: 'a build session has it' },
];

const STAMP_TONE = { captured: 'later', draft: 'ink', revised: 'blue', approved: 'go', building: 'go', shelved: 'later' };

export function Stamp({ status = 'draft', rev = 'A', note }) {
  return (
    <span className="ilp-stamp ilp-stamp--plan" data-tone={STAMP_TONE[status]} data-b="pop">
      <span className="ilp-stamp__k">Plan status</span>
      {status} · rev {rev}
      {note && <span className="ilp-stamp__note">{note}</span>}
    </span>
  );
}

export function StatusTrack({ current = 'draft' }) {
  const at = STATUSES.findIndex((s) => s.id === current);
  return (
    <div className="ilp-track">
      <ol className="ilp-track__line">
        {STATUSES.map((s, i) => (
          <li key={s.id} data-state={i < at ? 'past' : i === at ? 'now' : 'next'} data-b="fade">
            <span className="ilp-track__dot" aria-hidden="true" />
            <strong>
              {s.label}
              {s.loop && <span className="ilp-track__loop" aria-label="repeats"> ↺</span>}
            </strong>
            <span>{s.d}</span>
          </li>
        ))}
      </ol>
      <p className="ilp-track__exit" data-b="fade">
        <span className="ilp-track__dot" data-shelved="" aria-hidden="true" />
        <strong>Shelved</strong>
        <span>from any step · kept, never deleted</span>
      </p>
    </div>
  );
}

export function Revisions({ items }) {
  return (
    <table className="ilp-revs">
      <thead>
        <tr>
          <th scope="col">Rev</th>
          <th scope="col">Status</th>
          <th scope="col">By</th>
          <th scope="col">What changed</th>
        </tr>
      </thead>
      <tbody>
        {items.map((r) => (
          <tr key={r.rev}>
            <td className="ilp-revs__rev">{r.rev}</td>
            <td>{r.status}</td>
            <td>
              <AgentMark id={r.by} quiet />
            </td>
            <td>{r.what}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
