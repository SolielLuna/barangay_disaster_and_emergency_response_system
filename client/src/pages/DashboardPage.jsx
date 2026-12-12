import { Link } from 'react-router-dom'
import { Siren, UserRoundCheck, Home, CircleCheck, MapPin, TriangleAlert, Phone, BookOpen } from 'lucide-react'
import AlertBanner from '../components/alerts/AlertBanner.jsx'
import BroadcastItem from '../components/alerts/BroadcastItem.jsx'
import ResponderUpdates from '../components/incidents/ResponderUpdates.jsx'
import { StatusBadge } from '../components/common/Badges.jsx'
import { LoadingState, EmptyState } from '../components/common/States.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useIncidents } from '../context/IncidentsContext.jsx'
import { useShelters } from '../context/SheltersContext.jsx'
import { useAlerts } from '../context/AlertsContext.jsx'
import { shelterStatus } from '../config/constants.js'
import { placeLabel } from '../utils/format.js'
import { timeAgo } from '../utils/time.js'

export default function DashboardPage() {
  const { can, user } = useAuth()
  const { incidents, responders, loaded, setAvailability } = useIncidents()
  const { shelters } = useShelters()
  const { broadcasts } = useAlerts()

  const active = incidents.filter((i) => i.status !== 'Resolved').length
  const awaiting = incidents.filter((i) => i.status === 'Reported').length
  const resolved = incidents.length - active
  const available = responders.filter((r) => r.available).length
  const crowded = shelters.filter((s) => shelterStatus(s).label !== 'Available').length

  const stats = [
    { id: 'active', label: 'Active incidents', value: active, hint: `${awaiting} awaiting verification`, tone: 'red', Icon: Siren },
    { id: 'resp', label: 'Responders', value: responders.length, hint: `${available} available`, tone: 'navy', Icon: UserRoundCheck },
    { id: 'shelters', label: 'Evacuation centers', value: shelters.length, hint: `${crowded} nearly full or full`, tone: 'orange', Icon: Home },
    { id: 'resolved', label: 'Resolved incidents', value: resolved, hint: 'All time', tone: 'green', Icon: CircleCheck },
  ]

  const myResponder = can('updateAvailability') ? responders.find((r) => r.id === user.responderId) : null
  // assignments waiting for this responder to accept
  const toAccept = user.responderId ? incidents.filter((i) => i.responderId === user.responderId && i.status === 'Assigned' && !i.confirmedAt) : []
  const awaitingAccept = incidents.filter((i) => i.status === 'Assigned' && !i.confirmedAt).length
  const tableTitle = can('viewAllIncidents') ? 'Recent incidents' : user.role === 'RESPONDER' ? 'My assignments' : 'My reports'

  return (
    <div className="stack">
      <AlertBanner />

      <div className="actions">
        {can('submitReport') && <Link to="/report" className="btn btn--danger"><TriangleAlert size={18} /> Report a hazard</Link>}
        {can('useMap') && <Link to="/map" className="btn"><MapPin size={18} /> Find evacuation center</Link>}
        {can('viewContacts') && <Link to="/contacts" className="btn btn--ghost"><Phone size={18} /> Emergency contacts</Link>}
        {can('viewInstructions') && <Link to="/instructions" className="btn btn--ghost"><BookOpen size={18} /> Emergency instructions</Link>}
      </div>

      {toAccept.length > 0 && (
        <div className="assign-alert" role="alert">
          <strong>You have {toAccept.length} new assignment{toAccept.length > 1 ? 's' : ''} to accept.</strong>
          <Link to={`/tracking?ref=${toAccept[0].ref}`} className="btn btn--sm" style={{ width: 'auto' }}>Open Live Tracking</Link>
        </div>
      )}

      {myResponder && (
        <section className="card">
          <h3 className="card__title">My responder status</h3>
          <div className="duty">
            <div>
              <strong>{myResponder.name}</strong> ({myResponder.unit})
              <div className="note" style={{ marginTop: 4 }}>
                {myResponder.incidentRef
                  ? `Responding to ${myResponder.incidentRef}. Finish the incident to change availability.`
                  : myResponder.available ? 'You are available for assignments.' : 'You are off duty and will not be assigned.'}
              </div>
            </div>
            <button
              className={`btn ${myResponder.available ? 'btn--ghost' : ''}`}
              disabled={!!myResponder.incidentRef}
              onClick={() => setAvailability(myResponder.id, !myResponder.available)}
            >
              {myResponder.available ? 'Go off duty' : 'Go available'}
            </button>
          </div>
        </section>
      )}

      {can('viewStats') && (
        <div className="grid-4">
          {stats.map(({ id, label, value, hint, tone, Icon }) => (
            <div key={id} className={`card stat stat--${tone}`}>
              <div className="stat__icon"><Icon size={22} /></div>
              <div>
                <div className="stat__value">{value}</div>
                <div className="stat__label">{label}</div>
                <div className="stat__hint">{hint}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {can('viewAllIncidents') && (
        <section className="card">
          <h3 className="card__title">Responder confirmations{awaitingAccept > 0 ? ` (${awaitingAccept} waiting to accept)` : ''}</h3>
          <ResponderUpdates incidents={incidents} responders={responders} />
        </section>
      )}

      <div className="grid-2">
        <section className="card">
          <h3 className="card__title">Evacuation centers</h3>
          {shelters.length === 0 ? (
            <EmptyState title="No evacuation centers yet" />
          ) : (
            <ul className="shelters">
              {shelters.map((s) => {
                const st = shelterStatus(s)
                return (
                  <li key={s.id}>
                    <div className="shelters__row">
                      <strong>{s.name}</strong>
                      <span className={`badge badge--${st.tone}`}>{st.label}</span>
                    </div>
                    <div className="bar"><div className={`bar__fill bar__fill--${st.tone}`} style={{ width: `${st.pct}%` }} /></div>
                    <small>{s.occupancy} of {s.capacity} occupied ({st.pct}%)</small>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <h3 className="card__title">Announcements</h3>
            <Link to="/alerts" className="note" style={{ margin: 0 }}>View all</Link>
          </div>
          {broadcasts.length === 0 ? (
            <EmptyState title="No announcements" text="Announcements from the barangay will appear here." />
          ) : (
            <ul className="news">
              {broadcasts.slice(0, 3).map((b) => <BroadcastItem key={b.id} broadcast={b} />)}
            </ul>
          )}
        </section>
      </div>

      <section className="card">
        <h3 className="card__title">{tableTitle}</h3>
        {!loaded ? (
          <LoadingState />
        ) : incidents.length === 0 ? (
          <EmptyState title="Nothing to show yet" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Reference</th><th>Type</th><th>Location</th><th>Status</th></tr></thead>
              <tbody>
                {incidents.slice(0, 5).map((i) => (
                  <tr key={i.ref}>
                    <td className="mono">{i.ref}</td>
                    <td>{i.type}<small>{timeAgo(i.createdAt)}</small></td>
                    <td>{placeLabel(i)}</td>
                    <td><StatusBadge status={i.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}