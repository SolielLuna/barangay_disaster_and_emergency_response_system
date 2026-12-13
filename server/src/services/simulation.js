import { pool } from '../config/db.js'
import { pointAlongPath } from '../utils/geo.js'
import { isLive } from './liveLocation.js'

// SIMULATED responder movement along REAL road routes. Used only when a responder is NOT sharing
// live GPS (see liveLocation.js); a responder who is sharing GPS is skipped below.
// Each second, a responder with an active route advances along that route at the route's own
// average speed (distance / duration) times the speed setting. The position is saved in MySQL,
// so everyone sees the same movement. When the route ends, the incident becomes "On Scene".
let speed = 1
let busy = false

export const getSpeed = () => speed
export const setSpeed = (s) => { speed = s }

async function arriveAtIncident(incidentId) {
  const [res] = await pool.query(
    `UPDATE incidents
     SET current_status_id = (SELECT status_id FROM incident_statuses WHERE name = 'On Scene'), updated_at = ?
     WHERE incident_id = ?
       AND current_status_id = (SELECT status_id FROM incident_statuses WHERE name = 'En Route')`,
    [new Date(), incidentId]
  )
  if (res.affectedRows) {
    await pool.query(
      `INSERT INTO incident_status_history (incident_id, status_id, changed_by, changed_at)
       SELECT ?, status_id, NULL, ? FROM incident_statuses WHERE name = 'On Scene'`,
      [incidentId, new Date()]
    )
  }
}

async function tick() {
  if (busy) return
  busy = true
  try {
    const [routes] = await pool.query(
      `SELECT rt.responder_id AS rid, rt.incident_id AS iid, rt.purpose, rt.path_json AS pathJson,
              rt.distance_m AS distance, rt.duration_s AS duration, rt.progress_m AS progress,
              r.home_latitude AS homeLat, r.home_longitude AS homeLng
       FROM responder_routes rt JOIN responders r ON r.responder_id = rt.responder_id`
    )
    for (const rt of routes) {
      if (isLive(rt.rid)) continue // real GPS is coming in, do not move this responder
      const metersPerSecond = Math.max(2, rt.distance / Math.max(rt.duration, 1))
      const progress = rt.progress + metersPerSecond * speed
      const path = JSON.parse(rt.pathJson)

      if (progress >= rt.distance) {
        const end = path[path.length - 1]
        const spot = rt.purpose === 'RETURN' ? { lat: rt.homeLat, lng: rt.homeLng } : { lat: end[0], lng: end[1] }
        await pool.query(
          'UPDATE responders SET last_latitude = ?, last_longitude = ?, last_location_at = ? WHERE responder_id = ?',
          [spot.lat, spot.lng, new Date(), rt.rid]
        )
        await pool.query('DELETE FROM responder_routes WHERE responder_id = ?', [rt.rid])
        if (rt.purpose === 'RESPOND' && rt.iid) await arriveAtIncident(rt.iid)
      } else {
        const p = pointAlongPath(path, progress)
        await pool.query(
          'UPDATE responders SET last_latitude = ?, last_longitude = ?, last_location_at = ? WHERE responder_id = ?',
          [p.lat, p.lng, new Date(), rt.rid]
        )
        await pool.query('UPDATE responder_routes SET progress_m = ? WHERE responder_id = ?', [progress, rt.rid])
      }
    }
  } catch (err) {
    console.error('Simulation error:', err.message)
  } finally {
    busy = false
  }
}

export function startSimulation() {
  setInterval(tick, 1000)
}