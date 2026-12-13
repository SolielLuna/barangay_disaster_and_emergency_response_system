import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Marker, Polyline, Popup, useMap } from 'react-leaflet'
import { ShieldCheck, UserPlus, Send, Flag, CircleCheck, MapPin, ThumbsUp, ThumbsDown, Radio } from 'lucide-react'
import BarangayMap from '../components/map/BarangayMap.jsx'
import { pin } from '../components/map/markers.js'
import StatusTimeline from '../components/incidents/StatusTimeline.jsx'
import { StatusBadge, UrgencyBadge } from '../components/common/Badges.jsx'
import { LoadingState, EmptyState } from '../components/common/States.jsx'
import { api } from '../api/client.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useIncidents } from '../context/IncidentsContext.jsx'
import { SIM_SPEEDS } from '../config/constants.js'
import { remainingMeters, fmtDistance } from '../utils/geo.js'
import { placeLabel } from '../utils/format.js'

// Zooms to the incident (and responder) when a different incident is selected.
function FitTo({ incidentRef, points }) {
  const map = useMap()
  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 16)
    else map.fitBounds(points, { padding: [50, 50], maxZoom: 17 })
  }, [incidentRef]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

export default function TrackingPage() {
  const { user, can } = useAuth()
  const {
    incidents, responders, speed, loaded, setSpeed, sharing, setSharing, gps,
    verifyIncident, assignResponder, acceptAssignment, declineAssignment, startEnRoute, confirmArrival, confirmResolved,
  } = useIncidents()
  const [params, setParams] = useSearchParams()
  const [pick, setPick] = useState('')
  const [route, setRoute] = useState(null)

  const ordered = [...incidents].sort((a, b) => (a.status === 'Resolved') - (b.status === 'Resolved'))
  const selected = incidents.find((i) => i.ref === params.get('ref')) || ordered[0]
  const selectedRef = selected?.ref
  const selectedStatus = selected?.status

  // While the responder is En Route, load the real road route they are following.
  useEffect(() => {
    if (!selectedRef || selectedStatus !== 'En Route') {
      setRoute(null)
      return undefined
    }
    let cancelled = false
    api.get(`/api/incidents/${selectedRef}/route`).then((r) => !cancelled && setRoute(r)).catch(() => {})
    return () => { cancelled = true }
  }, [selectedRef, selectedStatus])

  if (!loaded) return <LoadingState text="Loading incidents..." />
  if (!selected) {
    return (
      <div className="card">
        <EmptyState title="No incidents to track" text="When a report is submitted, you can follow it here.">
          {can('submitReport') && <Link to="/report" className="btn btn--sm" style={{ width: 'auto' }}>Report a hazard</Link>}
        </EmptyState>
      </div>
    )
  }

  const responder = responders.find((r) => r.id === selected.responderId)
  const name = responder?.name || 'The responder'
  const free = responders.filter((r) => r.available)
  const chosen = free.some((r) => String(r.id) === pick) ? pick : String(free[0]?.id ?? '')

  // Only the responder assigned to this incident makes the confirmations.
  const isMine = !!user.responderId && user.responderId === selected.responderId
  const accepted = !!selected.confirmedAt
  const traveling = selected.status === 'En Route' && selected.tripActive
  const arrived = selected.status === 'En Route' && !selected.tripActive

  const canVerify = selected.status === 'Reported' && can('verifyIncident')
  const canAssign = selected.status === 'Verified' && can('assignResponder')

  const live = !!responder?.live
  const remaining = route && responder && traveling ? remainingMeters(route.path, [responder.lat, responder.lng]) : null
  const etaMinutes = remaining != null ? Math.max(1, Math.round(remaining / ((route.distance / route.duration) * (live ? 1 : speed)) / 60)) : null

  const stateText = {
    Assigned: accepted ? 'Accepted the assignment' : 'Waiting to accept the assignment',
    'En Route': traveling ? `Traveling along the road route (${live ? 'live GPS' : 'simulated'})` : 'Reached the scene, will confirm arrival',
    'On Scene': 'On scene',
    Resolved: 'Confirmed resolved. Heading back to base.',
  }[selected.status]

  // A one-line "what happens next" for everyone.
  let nextText = ''
  if (selected.status === 'Reported') nextText = 'Waiting for an officer to verify the report.'
  else if (selected.status === 'Verified') nextText = 'Waiting for an officer to assign a responder.'
  else if (selected.status === 'Assigned') nextText = isMine ? (accepted ? 'Your turn: press Start En Route when you leave base.' : 'Your turn: accept or decline this assignment.') : accepted ? `${name} accepted. Waiting for ${name} to start En Route.` : `Waiting for ${name} to accept the assignment.`
  else if (selected.status === 'En Route') nextText = isMine ? (arrived ? 'Your turn: press Confirm arrival.' : 'Follow the route. You can confirm arrival when you reach the scene.') : arrived ? `${name} reached the scene and will confirm arrival.` : `${name} is on the way.`
  else if (selected.status === 'On Scene') nextText = isMine ? 'Your turn: press Confirm incident resolved when the area is safe.' : `${name} is on scene. Waiting for confirmation that it is resolved.`
  else nextText = 'This incident is resolved.'
  const yourTurn = nextText.startsWith('Your turn')

  const points = [[selected.lat, selected.lng]]
  if (responder && selected.status !== 'Resolved') points.push([responder.lat, responder.lng])

  return (
    <div className="stack">
      <div className={`sim-note ${live ? 'sim-note--live' : ''}`}>
        {live
          ? <><strong>Live GPS:</strong> the responder's position comes from their own device and updates every few seconds.</>
          : <><strong>Simulated position:</strong> this responder is not sharing a GPS location, so the movement along the real road route is simulated. A responder can turn on <em>Share live location</em> to track live.</>}
      </div>

      <div className="track-layout">
        <section className="card">
          <h3 className="card__title">Incidents</h3>
          <div className="track-list">
            {ordered.map((i) => {
              const r = responders.find((x) => x.id === i.responderId)
              const mine = !!user.responderId && user.responderId === i.responderId
              const needsYou = mine && ((i.status === 'Assigned') || (i.status === 'En Route' && !i.tripActive) || i.status === 'On Scene')
              return (
                <button key={i.ref} className={`track-item ${i.ref === selected.ref ? 'track-item--on' : ''}`} onClick={() => setParams({ ref: i.ref })}>
                  <div className="track-item__row"><strong>{i.type}</strong><StatusBadge status={i.status} /></div>
                  <small className="mono">{i.ref}</small>
                  <small>{r ? `Responder: ${r.name}` : 'No responder assigned'}</small>
                  {needsYou && <small style={{ color: 'var(--orange)', fontWeight: 700 }}>Needs your confirmation</small>}
                </button>
              )
            })}
          </div>
        </section>

        <div className="stack">
          <section className="card">
            <div className="track-head">
              <div>
                <h2>{selected.type} <span className="mono">{selected.ref}</span></h2>
                <small className="note">{placeLabel(selected)}</small>
              </div>
              <UrgencyBadge urgency={selected.urgency} />
            </div>
            <div style={{ marginTop: 18 }}><StatusTimeline incident={selected} /></div>
            <div className={`next-action ${yourTurn ? 'next-action--you' : ''}`} style={{ marginTop: 14 }} role="status">{nextText}</div>
          </section>

          <div className="detail-grid">
            <section className="card">
              <h3 className="card__title">Assigned responder</h3>
              {responder ? (
                <dl className="kv">
                  <dt>Name</dt><dd>{responder.name}</dd>
                  <dt>Unit</dt><dd>{responder.unit}</dd>
                  <dt>State</dt><dd>{stateText}</dd>
                  {remaining != null && (
                    <>
                      <dt>Distance left</dt><dd>{fmtDistance(remaining)} by road</dd>
                      <dt>ETA</dt><dd>about {etaMinutes} min</dd>
                    </>
                  )}
                </dl>
              ) : (
                <p className="note">No responder yet. An officer verifies the report, then assigns a responder.</p>
              )}
            </section>

            <section className="card">
              <h3 className="card__title">{isMine ? 'Your confirmations' : 'Actions'}</h3>

              {/* Officer steps */}
              {canVerify && <button className="btn" onClick={() => verifyIncident(selected.ref)}><ShieldCheck size={18} /> Verify incident</button>}
              {canAssign && (free.length ? (
                <div className="ctrl-row">
                  <select value={chosen} onChange={(e) => setPick(e.target.value)} aria-label="Choose responder">
                    {free.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.unit})</option>)}
                  </select>
                  <button className="btn" onClick={() => assignResponder(selected.ref, Number(chosen))}><UserPlus size={18} /> Assign responder</button>
                </div>
              ) : <p className="note note--err">All responders are busy. Wait for one to finish a job.</p>)}

              {/* Responder steps, in order: accept, start, arrive, resolve */}
              {isMine && selected.status === 'Assigned' && !accepted && (
                <div className="ctrl-row">
                  <button className="btn" onClick={() => acceptAssignment(selected.ref)}><ThumbsUp size={18} /> Accept assignment</button>
                  <button className="btn btn--danger-ghost" onClick={() => declineAssignment(selected.ref)}><ThumbsDown size={18} /> Decline</button>
                </div>
              )}
              {isMine && selected.status === 'Assigned' && accepted && (
                <button className="btn" onClick={() => startEnRoute(selected.ref)}><Send size={18} /> Start En Route</button>
              )}
              {isMine && traveling && (
                <button className="btn" disabled><Flag size={18} /> Traveling to the scene...</button>
              )}
              {isMine && arrived && (
                <button className="btn" onClick={() => confirmArrival(selected.ref)}><Flag size={18} /> Confirm arrival on scene</button>
              )}
              {isMine && selected.status === 'On Scene' && (
                <button className="btn" onClick={() => confirmResolved(selected.ref)}><CircleCheck size={18} /> Confirm incident resolved</button>
              )}

              {!canVerify && !canAssign && !isMine && (
                <p className="note" style={{ marginTop: 0 }}>
                  {selected.status === 'Resolved' ? 'This incident is resolved.' : 'No action is needed from you right now. The responder makes the next confirmation.'}
                </p>
              )}
              {isMine && selected.status === 'Resolved' && <p className="note" style={{ marginTop: 0 }}>You confirmed this incident as resolved.</p>}

              {user.responderId && (
                <div style={{ marginTop: 18 }}>
                  <button className={`btn ${sharing ? '' : 'btn--ghost'}`} onClick={() => setSharing(!sharing)}>
                    <Radio size={18} /> {sharing ? 'Sharing live location (tap to stop)' : 'Share live location'}
                  </button>
                  <p className="note" style={{ marginBottom: 0 }}>
                    {gps.error
                      ? gps.error
                      : sharing
                        ? (gps.sentAt ? `Sending your GPS (accuracy about ${gps.accuracy} m). Keep this page open.` : 'Waiting for your device location...')
                        : 'Turn this on before you start En Route so officers and residents see your real position.'}
                  </p>
                </div>
              )}

              {can('viewResponders') && (
                <div style={{ marginTop: 18 }}>
                  <span className="note" style={{ display: 'block', marginTop: 0, marginBottom: 6 }}>Simulation speed (1x is real time; only used when a responder is not sharing GPS)</span>
                  <div className="seg">
                    {SIM_SPEEDS.map((s) => <button key={s} className={speed === s ? 'seg--on' : ''} onClick={() => setSpeed(s)}>{s}x</button>)}
                  </div>
                </div>
              )}
            </section>
          </div>

          <section className="card">
            <div className="track-head" style={{ marginBottom: 12 }}>
              <h3 className="card__title" style={{ margin: 0 }}>Live view</h3>
              <Link to={`/map?focus=${selected.ref}`} className="btn btn--sm btn--ghost" style={{ width: 'auto' }}><MapPin size={16} /> Open full map</Link>
            </div>
            <div className="track-map">
              <BarangayMap>
                <FitTo incidentRef={selected.ref} points={points} />
                <Marker position={[selected.lat, selected.lng]} icon={pin('#d62839', '!')}><Popup>{selected.type} ({selected.ref})</Popup></Marker>
                {route && <Polyline positions={route.path} pathOptions={{ color: '#1d467f', weight: 5 }} />}
                {responder && selected.status !== 'Resolved' && (
                  <Marker position={[responder.lat, responder.lng]} icon={pin('#0b2545', 'R')} zIndexOffset={500}>
                    <Popup>{responder.name} ({live ? 'live GPS' : 'simulated position'})</Popup>
                  </Marker>
                )}
              </BarangayMap>
            </div>
            <p className="note">The blue line is the real road route the responder follows.</p>
          </section>
        </div>
      </div>
    </div>
  )
}