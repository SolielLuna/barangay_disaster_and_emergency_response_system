import { Link } from 'react-router-dom'
import { timeAgo } from '../../utils/time.js'
import { EmptyState } from '../common/States.jsx'

// The latest confirmations from responders (for officers).
// Props: incidents, responders. It builds the list from each incident's history.
export default function ResponderUpdates({ incidents, responders }) {
  const events = []
  incidents.forEach((i) => {
    if (!i.responderId) return
    const name = responders.find((r) => r.id === i.responderId)?.name || 'The responder'
    if (i.confirmedAt) events.push({ key: `${i.ref}-accept`, at: i.confirmedAt, ref: i.ref, text: `${name} accepted the assignment for ${i.type}` })
    ;(i.history || []).forEach((h) => {
      if (h.status === 'En Route') events.push({ key: `${i.ref}-enroute`, at: h.at, ref: i.ref, text: `${name} started En Route to ${i.type}` })
      if (h.status === 'On Scene') events.push({ key: `${i.ref}-scene`, at: h.at, ref: i.ref, text: `${name} confirmed arrival on scene (${i.type})` })
      if (h.status === 'Resolved') events.push({ key: `${i.ref}-done`, at: h.at, ref: i.ref, text: `${name} confirmed the ${i.type} is resolved` })
    })
  })
  events.sort((a, b) => new Date(b.at) - new Date(a.at))

  if (events.length === 0) {
    return <EmptyState title="No confirmations yet" text="When a responder accepts, arrives, or resolves an incident, it appears here." />
  }
  return (
    <ul className="feed">
      {events.slice(0, 6).map((e) => (
        <li key={e.key}>
          <span>{e.text}</span>
          <small><Link to={`/tracking?ref=${e.ref}`} className="mono">{e.ref}</Link> · {timeAgo(e.at)}</small>
        </li>
      ))}
    </ul>
  )
}