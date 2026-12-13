// Distance in meters between two {lat, lng} points.
export function distanceMeters(a, b) {
  const R = 6371000
  const rad = (d) => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

// The point `meters` along a path of [lat, lng] pairs.
export function pointAlongPath(path, meters) {
  let left = meters
  for (let i = 1; i < path.length; i++) {
    const a = { lat: path[i - 1][0], lng: path[i - 1][1] }
    const b = { lat: path[i][0], lng: path[i][1] }
    const seg = distanceMeters(a, b)
    if (left <= seg) {
      const f = seg === 0 ? 0 : left / seg
      return { lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f }
    }
    left -= seg
  }
  const last = path[path.length - 1]
  return { lat: last[0], lng: last[1] }
}

// How many meters along the path the point nearest to `pos` ({ lat, lng }) is.
export function progressAlongPath(path, pos) {
  let nearest = 0
  let best = Infinity
  path.forEach((p, i) => {
    const d = distanceMeters({ lat: p[0], lng: p[1] }, pos)
    if (d < best) { best = d; nearest = i }
  })
  let meters = 0
  for (let i = 1; i <= nearest; i++) {
    meters += distanceMeters({ lat: path[i - 1][0], lng: path[i - 1][1] }, { lat: path[i][0], lng: path[i][1] })
  }
  return meters
}

// Is the point inside a ring of [lng, lat] pairs (GeoJSON order)?
function inRing(ring, lat, lng) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

// Is the point inside a GeoJSON Polygon or MultiPolygon?
export function pointInGeometry(geometry, lat, lng) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  return polygons.some((p) => inRing(p[0], lat, lng) && !p.slice(1).some((hole) => inRing(hole, lat, lng)))
}

export function geometryBounds(geometry) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180
  for (const p of polygons) {
    for (const [lng, lat] of p[0]) {
      minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat)
      minLng = Math.min(minLng, lng); maxLng = Math.max(maxLng, lng)
    }
  }
  return { minLat, maxLat, minLng, maxLng }
}