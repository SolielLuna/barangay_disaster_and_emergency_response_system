// Distance in meters between two [lat, lng] points.
export function distanceMeters(a, b) {
  const R = 6371000
  const rad = (d) => (d * Math.PI) / 180
  const dLat = rad(b[0] - a[0])
  const dLng = rad(b[1] - a[1])
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

// How far is left to travel along a road path, from the point nearest to `pos`.
export function remainingMeters(path, pos) {
  if (!path?.length) return 0
  let nearest = 0
  let best = Infinity
  path.forEach((p, i) => {
    const d = distanceMeters(p, pos)
    if (d < best) { best = d; nearest = i }
  })
  let total = best
  for (let i = nearest; i < path.length - 1; i++) total += distanceMeters(path[i], path[i + 1])
  return total
}

function inRing(ring, lat, lng) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

const polygonsOf = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates)

// Is the point inside the barangay? Uses the boundary polygon, or the rectangle if there is none yet.
export function insideBarangay(barangay, lat, lng) {
  if (!barangay) return true
  if (barangay.boundary) {
    return polygonsOf(barangay.boundary).some((p) => inRing(p[0], lat, lng) && !p.slice(1).some((h) => inRing(h, lat, lng)))
  }
  const [[s, w], [n, e]] = barangay.bounds
  return lat >= s && lat <= n && lng >= w && lng <= e
}

// Outer rings of the boundary as [lat, lng] lists (for drawing).
export function boundaryRings(barangay) {
  if (!barangay?.boundary) return []
  return polygonsOf(barangay.boundary).map((p) => p[0].map(([lng, lat]) => [lat, lng]))
}

// [[south, west], [north, east]] of the boundary, or the rectangle limits.
export function barangayBounds(barangay) {
  const rings = boundaryRings(barangay)
  if (!rings.length) return barangay.bounds
  let s = 90, w = 180, n = -90, e = -180
  rings.flat().forEach(([lat, lng]) => {
    s = Math.min(s, lat); n = Math.max(n, lat)
    w = Math.min(w, lng); e = Math.max(e, lng)
  })
  return [[s, w], [n, e]]
}

export const fmtDistance = (m) => (m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${Math.round(m)} m`)
export const fmtDuration = (s) => {
  const m = Math.max(1, Math.round(s / 60))
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr ${m % 60} min`
}