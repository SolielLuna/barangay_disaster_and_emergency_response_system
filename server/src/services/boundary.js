import { pool } from '../config/db.js'
import { geometryBounds, pointInGeometry } from '../utils/geo.js'

// The barangay's jurisdiction. The map and every report must stay inside it.
// The boundary polygon is downloaded once from OpenStreetMap (Nominatim) and saved in the
// database. Until it is saved, a simple rectangle (min/max latitude and longitude) is used.
let row = null
let geometry = null

async function downloadBoundary() {
  const query = `${row.name}, ${row.municipality}, ${row.province}`
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&polygon_geojson=1&limit=5&countrycodes=ph&q=${encodeURIComponent(query)}`
  const res = await fetch(url, {
    headers: { 'User-Agent': 'BDRS/2.0 (student project)' },
    signal: AbortSignal.timeout(15000),
  })
  if (!res.ok) return
  const results = await res.json()
  const hit = results.find(
    (d) =>
      d.category === 'boundary' &&
      d.geojson && ['Polygon', 'MultiPolygon'].includes(d.geojson.type) &&
      new RegExp(row.name, 'i').test(d.display_name) &&
      new RegExp(row.municipality, 'i').test(d.display_name)
  )
  if (!hit) return
  // sanity check: the polygon must be near the barangay center we expect
  const b = geometryBounds(hit.geojson)
  const near = row.center_latitude > b.minLat - 0.02 && row.center_latitude < b.maxLat + 0.02 &&
               row.center_longitude > b.minLng - 0.02 && row.center_longitude < b.maxLng + 0.02
  if (!near) return
  geometry = hit.geojson
  await pool.query('UPDATE barangay SET boundary_geojson = ? WHERE barangay_id = ?', [JSON.stringify(geometry), row.barangay_id])
  console.log(`Saved the boundary of Brgy. ${row.name} from OpenStreetMap.`)
}

export async function loadBarangay() {
  const [rows] = await pool.query('SELECT * FROM barangay ORDER BY barangay_id LIMIT 1')
  if (!rows[0]) throw new Error('The barangay table is empty. Run database/schema.sql first.')
  row = rows[0]
  geometry = row.boundary_geojson ? JSON.parse(row.boundary_geojson) : null
  if (!geometry) {
    // done in the background so the server starts even without internet
    downloadBoundary().catch((err) => console.warn('Could not download the barangay boundary:', err.message))
  }
}

export const getBarangay = () => ({
  name: row.name,
  municipality: row.municipality,
  province: row.province,
  center: [row.center_latitude, row.center_longitude],
  bounds: [[row.min_latitude, row.min_longitude], [row.max_latitude, row.max_longitude]],
  boundary: geometry,
})

export function insideBarangay(lat, lng) {
  if (geometry) return pointInGeometry(geometry, lat, lng)
  return lat >= row.min_latitude && lat <= row.max_latitude && lng >= row.min_longitude && lng <= row.max_longitude
}

export const barangayLabel = () => `Brgy. ${row.name}`