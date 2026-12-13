import { useEffect } from 'react'
import { MapContainer, TileLayer, Polygon, Rectangle, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useBarangay } from '../../context/BarangayContext.jsx'
import { LoadingState, ErrorState } from '../common/States.jsx'
import { barangayBounds, boundaryRings } from '../../utils/geo.js'

const WORLD = [[-85, -179], [-85, 179], [85, 179], [85, -179]]

function FitToBarangay({ bounds }) {
  const map = useMap()
  useEffect(() => {
    map.fitBounds(bounds)
  }, [map]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

// An OpenStreetMap map that cannot leave the barangay: the view is locked to its limits,
// the boundary is outlined, and everything outside it is shaded. Children are the markers.
export default function BarangayMap({ children }) {
  const { barangay, error } = useBarangay()
  if (error) return <ErrorState message={error} />
  if (!barangay) return <LoadingState text="Loading map..." />

  const bounds = barangayBounds(barangay)
  const limits = L.latLngBounds(bounds).pad(0.15)
  const rings = boundaryRings(barangay)

  return (
    <MapContainer
      center={barangay.center}
      zoom={15}
      minZoom={13}
      maxBounds={limits}
      maxBoundsViscosity={1}
      scrollWheelZoom
      style={{ height: '100%', width: '100%' }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {rings.length > 0 ? (
        <>
          <Polygon positions={[WORLD, ...rings]} pathOptions={{ stroke: false, fillColor: '#0b2545', fillOpacity: 0.35, interactive: false }} />
          <Polygon positions={rings} pathOptions={{ color: '#0b2545', weight: 3, fill: false, interactive: false }} />
        </>
      ) : (
        <Rectangle bounds={bounds} pathOptions={{ color: '#0b2545', weight: 2, dashArray: '6 6', fill: false, interactive: false }} />
      )}
      <FitToBarangay bounds={bounds} />
      {children}
    </MapContainer>
  )
}