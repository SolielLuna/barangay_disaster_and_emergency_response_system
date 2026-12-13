import { useEffect, useState } from 'react'
import { Marker, useMap, useMapEvents } from 'react-leaflet'
import { LocateFixed } from 'lucide-react'
import BarangayMap from './BarangayMap.jsx'
import { pin } from './markers.js'
import { useBarangay } from '../../context/BarangayContext.jsx'
import { insideBarangay } from '../../utils/geo.js'

function ClickHandler({ onPick }) {
  useMapEvents({ click: (e) => onPick([e.latlng.lat, e.latlng.lng]) })
  return null
}

function FlyTo({ target }) {
  const map = useMap()
  useEffect(() => {
    if (target) map.flyTo(target, 17)
  }, [target, map])
  return null
}

// Choose a spot with the device GPS (real browser feature) or by tapping the map.
// A spot outside the barangay is refused. Props: value ([lat, lng] or null), onChange(point).
export default function LocationPicker({ value, onChange, height = 300 }) {
  const { barangay, label } = useBarangay()
  const [message, setMessage] = useState('')
  const [flyTarget, setFlyTarget] = useState(null)

  const choose = (point) => {
    if (!insideBarangay(barangay, point[0], point[1])) {
      setMessage(`That spot is outside ${label}. Choose a place inside the barangay.`)
      return false
    }
    setMessage('')
    onChange(point)
    return true
  }

  const useGps = () => {
    if (!navigator.geolocation) {
      setMessage('Your browser does not support location. Tap the map instead.')
      return
    }
    setMessage('Finding your location...')
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const point = [p.coords.latitude, p.coords.longitude]
        if (choose(point)) {
          setFlyTarget(point)
          setMessage(`Location found (accuracy about ${Math.round(p.coords.accuracy)} m).`)
        } else {
          setMessage(`Your GPS location is outside ${label}. Tap the map to choose a spot inside it.`)
        }
      },
      (err) => setMessage(err.code === 1 ? 'Location permission was denied. Allow it in your browser, or tap the map.' : 'Could not get your location. Tap the map instead.'),
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  return (
    <div>
      <div className="coord-row">
        <button type="button" className="btn btn--sm" style={{ width: 'auto' }} onClick={useGps}>
          <LocateFixed size={16} /> Use my GPS location
        </button>
        <span className="map-hint">or tap the map to place the pin</span>
      </div>
      <div className="pick-map" style={{ height }}>
        <BarangayMap>
          <ClickHandler onPick={choose} />
          <FlyTo target={flyTarget} />
          {value && <Marker position={value} icon={pin('#d62839', '!')} />}
        </BarangayMap>
      </div>
      {message && <p className="note">{message}</p>}
      {value && <p className="map-hint">Pin at {value[0].toFixed(5)}, {value[1].toFixed(5)}</p>}
    </div>
  )
}