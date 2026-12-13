import { HttpError } from '../utils/http.js'

// Real road routes from OpenStreetMap routing services, so paths follow roads, highways, and
// streets instead of straight lines. Several free services are tried in order.
const HEADERS = { 'User-Agent': 'BDRS/2.0 (student project)' }

const coords = (a, b) => `${a.lng},${a.lat};${b.lng},${b.lat}`
const PROVIDERS = {
  foot: [
    (a, b) => `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${coords(a, b)}?overview=full&geometries=geojson`,
    (a, b) => `https://router.project-osrm.org/route/v1/driving/${coords(a, b)}?overview=full&geometries=geojson`,
  ],
  car: [
    (a, b) => `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coords(a, b)}?overview=full&geometries=geojson`,
    (a, b) => `https://router.project-osrm.org/route/v1/driving/${coords(a, b)}?overview=full&geometries=geojson`,
  ],
}

const cache = new Map() // routes are reused for an hour
const HOUR = 60 * 60 * 1000

// Returns { path: [[lat, lng], ...], distance (meters), duration (seconds) }.
export async function getRoute(from, to, mode = 'car') {
  const key = `${mode}:${from.lat.toFixed(4)},${from.lng.toFixed(4)}>${to.lat.toFixed(4)},${to.lng.toFixed(4)}`
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < HOUR) return hit.route

  for (const build of PROVIDERS[mode] || PROVIDERS.car) {
    try {
      const res = await fetch(build(from, to), { headers: HEADERS, signal: AbortSignal.timeout(8000) })
      if (!res.ok) continue
      const data = await res.json()
      const r = data.routes?.[0]
      if (data.code !== 'Ok' || !r?.geometry?.coordinates?.length) continue
      const route = {
        path: r.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
        distance: Math.round(r.distance),
        duration: Math.max(1, Math.round(r.duration)),
      }
      cache.set(key, { at: Date.now(), route })
      return route
    } catch {
      // try the next service
    }
  }
  throw new HttpError(503, 'Could not get a road route right now. Check the internet connection and try again.')
}