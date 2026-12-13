import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Circle, Marker, Polyline, Popup, useMap, useMapEvents } from 'react-leaflet'
import { LocateFixed, MousePointerClick, Footprints, X } from 'lucide-react'
import BarangayMap from '../components/map/BarangayMap.jsx'
import { pin } from '../components/map/markers.js'
import { api } from '../api/client.js'
import { useApi } from '../hooks/useApi.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useBarangay } from '../context/BarangayContext.jsx'
import { useIncidents } from '../context/IncidentsContext.jsx'
import { useShelters } from '../context/SheltersContext.jsx'
import { SEVERITY_COLORS, shelterStatus } from '../config/constants.js'
import { insideBarangay, fmtDistance, fmtDuration } from '../utils/geo.js'
import { placeLabel } from '../utils/format.js'

const SHELTER_COLORS = { green: '#1f9d55', orange: '#e8710a', red: '#d62839' }

function FlyTo({ target }) {
  const map = useMap()
  useEffect(() => {
    if (target) map.flyTo(target, 17)
  }, [target, map])
  return null
}

function ClickPicker({ active, onPick }) {
  useMapEvents({ click: (e) => active && onPick([e.latlng.lat, e.latlng.lng]) })
  return null
}

export default function MapPage() {
  const { can } = useAuth()
  const { barangay, label } = useBarangay()
  const { incidents, responders } = useIncidents()
  const { shelters } = useShelters()
  const { data: zones } = useApi('/api/hazard-zones')
  const [params] = useSearchParams()

  const [filters, setFilters] = useState({ zones: true, shelters: true, incidents: true, responders: true })
  const [userPos, setUserPos] = useState(null)
  const [flyTarget, setFlyTarget] = useState(null)
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)
  const [picking, setPicking] = useState(false)
  const [route, setRoute] = useState(null)
  const [routing, setRouting] = useState(false)
  const [routeError, setRouteError] = useState('')
  const [lastShelter, setLastShelter] = useState(null)

  const showResponders = can('viewResponders')
  const toggle = (key) => setFilters((f) => ({ ...f, [key]: !f[key] }))

  // Opened from a report or the incident list: fly to that incident.
  useEffect(() => {
    const ref = params.get('focus')
    const found = ref && incidents.find((i) => i.ref === ref)
    if (found) setFlyTarget([found.lat, found.lng])
  }, [params, incidents.length]) // eslint-disable-line react-hooks/exhaustive-deps

  const setLocation = (point) => {
    if (!insideBarangay(barangay, point[0], point[1])) {
      setIsError(true)
      setMessage(`That location is outside ${label}. Tap "Pick on map" and choose a spot inside it.`)
      return false
    }
    setUserPos(point)
    setRoute(null)
    setIsError(false)
    return true
  }

  // Real browser GPS (asks for permission).
  const locate = () => {
    if (!navigator.geolocation) {
      setIsError(true)
      return setMessage('Your browser does not support location. Use "Pick on map".')
    }
    setIsError(false)
    setMessage('Finding your location...')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = [pos.coords.latitude, pos.coords.longitude]
        if (setLocation(p)) {
          setFlyTarget(p)
          setMessage(`Location found (accuracy about ${Math.round(pos.coords.accuracy)} m).`)
        }
      },
      (err) => {
        setIsError(true)
        setMessage(err.code === 1 ? 'Location permission was denied. Allow it in your browser, or use "Pick on map".' : 'Could not get your location. Try again, or use "Pick on map".')
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const pickLocation = (p) => {
    if (setLocation(p)) {
      setPicking(false)
      setMessage('Location set from the map.')
    }
  }

  // Walking route along real paths and roads (from the routing service, through our server).
  const getRoute = async (shelter) => {
    if (!userPos) {
      setIsError(true)
      return setMessage('Set your location first, then choose an evacuation center.')
    }
    setLastShelter(shelter)
    setRouting(true)
    setRouteError('')
    try {
      const r = await api.get(`/api/route?from=${userPos[0]},${userPos[1]}&to=${shelter.lat},${shelter.lng}&mode=foot`)
      setRoute({ shelter, ...r })
      setFlyTarget(null)
    } catch (err) {
      setRoute(null)
      setRouteError(err.message)
    }
    setRouting(false)
  }

  return (
    <div className="map-layout">
      <div className="map-box">
        <BarangayMap>
          <FlyTo target={flyTarget} />
          <ClickPicker active={picking} onPick={pickLocation} />

          {filters.zones && (zones || []).map((z) => (
            <Circle key={z.id} center={z.center} radius={z.radius}
              pathOptions={{ color: SEVERITY_COLORS[z.severity], fillColor: SEVERITY_COLORS[z.severity], fillOpacity: 0.25 }}>
              <Popup><div className="pop"><h4>{z.name}</h4><p>Hazard: {z.type}</p><p>Severity: {z.severity}</p></div></Popup>
            </Circle>
          ))}

          {filters.shelters && shelters.map((s) => {
            const st = shelterStatus(s)
            return (
              <Marker key={s.id} position={[s.lat, s.lng]} icon={pin(SHELTER_COLORS[st.tone], 'S')}>
                <Popup>
                  <div className="pop">
                    <h4>{s.name}</h4>
                    <p>{s.address}</p>
                    <p>Status: <strong>{st.label}</strong></p>
                    <p>Available: {Math.max(0, s.capacity - s.occupancy)} of {s.capacity}</p>
                    <p>Occupancy: {st.pct}% ({s.occupancy} people)</p>
                    <button className="btn btn--sm" onClick={() => getRoute(s)}><Footprints size={16} /> Walking route here</button>
                  </div>
                </Popup>
              </Marker>
            )
          })}

          {filters.incidents && incidents.map((i) => (
            <Marker key={i.ref} position={[i.lat, i.lng]} icon={pin('#d62839', '!')}>
              <Popup>
                <div className="pop">
                  <h4>{i.type}</h4>
                  <p>{i.ref}</p>
                  <p>{placeLabel(i)}</p>
                  <p>Status: {i.status}</p>
                  <p>Urgency: {i.urgency}</p>
                </div>
              </Popup>
            </Marker>
          ))}

          {showResponders && filters.responders && responders.map((r) => (
            <Marker key={r.id} position={[r.lat, r.lng]} icon={pin('#0b2545', 'R')}>
              <Popup><div className="pop"><h4>{r.name}</h4><p>Unit: {r.unit}</p><p>{r.available ? 'Available' : 'Busy or off duty'}</p><p>{r.live ? 'Live GPS position' : 'Simulated position'}</p></div></Popup>
            </Marker>
          ))}

          {userPos && <Marker position={userPos} icon={pin('#1d467f', '', 'mk--user')} zIndexOffset={1000}><Popup>Your location</Popup></Marker>}
          {route && <Polyline positions={route.path} pathOptions={{ color: '#1d467f', weight: 5 }} />}
        </BarangayMap>
      </div>

      <aside className="map-side">
        <section className="card">
          <h3 className="side-title">My location</h3>
          <div className="btn-col">
            <button className="btn btn--sm" onClick={locate}><LocateFixed size={16} /> Use my GPS location</button>
            <button className={`btn btn--sm btn--ghost ${picking ? 'btn--active' : ''}`} onClick={() => setPicking((p) => !p)}>
              <MousePointerClick size={16} /> {picking ? 'Tap the map now...' : 'Pick on map'}
            </button>
          </div>
          {message && <p className={`note ${isError ? 'note--err' : ''}`}>{message}</p>}
        </section>

        <section className="card">
          <h3 className="side-title">Show on map</h3>
          <div className="filters">
            <label><input type="checkbox" checked={filters.zones} onChange={() => toggle('zones')} /> Hazard zones</label>
            <label><input type="checkbox" checked={filters.shelters} onChange={() => toggle('shelters')} /> Evacuation centers</label>
            <label><input type="checkbox" checked={filters.incidents} onChange={() => toggle('incidents')} /> Reported incidents</label>
            {showResponders && <label><input type="checkbox" checked={filters.responders} onChange={() => toggle('responders')} /> Responders</label>}
          </div>
        </section>

        {(route || routing || routeError) && (
          <section className="card route-box">
            <h3 className="side-title">Walking route</h3>
            {routing && <p className="note">Finding the route along real roads...</p>}
            {routeError && (
              <>
                <p className="note note--err">{routeError}</p>
                {lastShelter && <button className="btn btn--sm btn--ghost" onClick={() => getRoute(lastShelter)}>Try again</button>}
              </>
            )}
            {route && !routing && (
              <>
                <dl>
                  <dt>To</dt><dd>{route.shelter.name}</dd>
                  <dt>Distance</dt><dd>{fmtDistance(route.distance)}</dd>
                  <dt>Walking</dt><dd>about {fmtDuration(route.duration)}</dd>
                </dl>
                <button className="btn btn--sm btn--ghost" style={{ marginTop: 10 }} onClick={() => setRoute(null)}><X size={16} /> Clear route</button>
              </>
            )}
          </section>
        )}

        <section className="card">
          <h3 className="side-title">Legend</h3>
          <div className="legend" style={{ marginTop: 0 }}>
            <span><i className="dot dot--green" />Center: available</span>
            <span><i className="dot dot--orange" />Nearly full</span>
            <span><i className="dot dot--red" />Full / incident</span>
            {showResponders && <span><i className="dot dot--navy" />Responder</span>}
          </div>
          <p className="note">The shaded area is outside {label}. Hazard zones are colored by severity: red high, orange medium, yellow low.</p>
        </section>
      </aside>
    </div>
  )
}