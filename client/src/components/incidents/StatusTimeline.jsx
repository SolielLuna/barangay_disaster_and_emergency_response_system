import { Check } from 'lucide-react'
import { STATUSES } from '../../config/constants.js'
import { formatTime } from '../../utils/time.js'

// The six-step progress line. Prop: incident (with its status, history, and confirmedAt).
// Each finished step shows its time and who made it. "Assigned" also shows whether the
// responder has accepted the assignment.
export default function StatusTimeline({ incident }) {
  const current = STATUSES.indexOf(incident.status)
  const entry = (status) => (incident.history || []).find((x) => x.status === status)

  return (
    <ol className="timeline">
      {STATUSES.map((s, i) => {
        const state = i < current || (i === current && s === 'Resolved') ? 'done' : i === current ? 'now' : 'todo'
        const h = entry(s)
        return (
          <li key={s} className={`tl tl--${state}`}>
            <span className="tl__dot">{state === 'done' ? <Check size={15} /> : i + 1}</span>
            <span className="tl__label">
              {s}
              <span className="tl__time">{h ? formatTime(h.at) : state === 'todo' ? 'Waiting' : ''}</span>
              {h?.by && <span className="tl__by">by {h.by}</span>}
              {s === 'Assigned' && state !== 'todo' && (
                incident.confirmedAt
                  ? <span className="tl__ok">Accepted {formatTime(incident.confirmedAt)}</span>
                  : state === 'now' && <span className="tl__wait">Waiting for the responder to accept</span>
              )}
            </span>
          </li>
        )
      })}
    </ol>
  )
}