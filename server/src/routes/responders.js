import { Router } from 'express'
import { pool } from '../config/db.js'
import { authRequired, requirePerm, can } from '../middleware/auth.js'
import { visibility } from '../services/incidents.js'
import { getSpeed, setSpeed } from '../services/simulation.js'
import { isLive, markLive, stopLive } from '../services/liveLocation.js'
import { distanceMeters, progressAlongPath } from '../utils/geo.js'
import { asyncHandler, HttpError, toId } from '../utils/http.js'

const router = Router()
router.use(authRequired)

// GET /api/responders -> 200. Staff see every responder; others only see the responders
// working on the incidents they are allowed to see.
router.get('/responders', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT r.responder_id AS id, r.name, r.unit_type AS unit, r.is_available AS available,
            r.last_latitude AS lat, r.last_longitude AS lng,
            r.home_latitude AS homeLat, r.home_longitude AS homeLng, r.last_location_at AS updatedAt,
            (SELECT i.reference_no FROM incidents i JOIN incident_statuses s ON s.status_id = i.current_status_id
             WHERE i.assigned_responder_id = r.responder_id AND s.name <> 'Resolved' LIMIT 1) AS incidentRef
     FROM responders r ORDER BY r.responder_id`
  )
  let list = rows.map((r) => ({ ...r, available: !!r.available, live: isLive(r.id) }))
  if (!can(req.user.role, 'viewAllIncidents')) {
    const v = visibility(req.user)
    const [mine] = await pool.query(`SELECT DISTINCT i.assigned_responder_id AS rid FROM incidents i${v.sql}`, v.params)
    const allowed = new Set(mine.map((m) => m.rid).filter((x) => x != null))
    if (req.user.responderId) allowed.add(req.user.responderId)
    list = list.filter((r) => allowed.has(r.id))
  }
  res.json(list)
}))

// PATCH /api/responders/:id/availability -> 200 (available / off duty, only when not on a job)
router.patch('/responders/:id/availability', requirePerm('updateAvailability'), asyncHandler(async (req, res) => {
  const id = toId(req.params.id)
  if (req.user.role !== 'ADMIN' && req.user.responderId !== id) throw new HttpError(403, 'You can only change your own availability.')
  if (typeof req.body?.available !== 'boolean') throw new HttpError(400, 'Send available as true or false.')
  const [busy] = await pool.query(
    `SELECT 1 FROM incidents i JOIN incident_statuses s ON s.status_id = i.current_status_id
     WHERE i.assigned_responder_id = ? AND s.name <> 'Resolved' LIMIT 1`,
    [id]
  )
  if (busy.length) throw new HttpError(409, 'Finish the current incident first.')
  const [result] = await pool.query('UPDATE responders SET is_available = ? WHERE responder_id = ?', [req.body.available ? 1 : 0, id])
  if (!result.affectedRows) throw new HttpError(404, 'Responder not found.')
  res.json({ ok: true })
}))

// PUT /api/responders/:id/location -> 200. LIVE GPS: the responder's device sends its position.
// Only the responder themselves (or an Admin) can send it.
router.put('/responders/:id/location', requirePerm('updateResponseStatus'), asyncHandler(async (req, res) => {
  const id = toId(req.params.id)
  if (!id) throw new HttpError(404, 'Responder not found.')
  if (req.user.role !== 'ADMIN' && req.user.responderId !== id) throw new HttpError(403, 'You can only share your own location.')
  const lat = Number(req.body?.lat)
  const lng = Number(req.body?.lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw new HttpError(400, 'Send lat and lng as numbers.')
  }
  const accuracy = Number(req.body?.accuracy)
  if (Number.isFinite(accuracy) && accuracy > 300) return res.json({ ok: true, ignored: 'GPS accuracy is too low.' })

  const [done] = await pool.query(
    'UPDATE responders SET last_latitude = ?, last_longitude = ?, last_location_at = ? WHERE responder_id = ?',
    [lat, lng, new Date(), id]
  )
  if (!done.affectedRows) throw new HttpError(404, 'Responder not found.')
  markLive(id)

  // Keep the route in step with the real position, and finish it when the responder gets there.
  const pos = { lat, lng }
  const [routes] = await pool.query(
    `SELECT rt.purpose, rt.path_json AS pathJson, i.latitude AS iLat, i.longitude AS iLng,
            r.home_latitude AS hLat, r.home_longitude AS hLng
     FROM responder_routes rt
     JOIN responders r ON r.responder_id = rt.responder_id
     LEFT JOIN incidents i ON i.incident_id = rt.incident_id
     WHERE rt.responder_id = ?`,
    [id]
  )
  for (const rt of routes) {
    const goal = rt.purpose === 'RETURN' ? { lat: rt.hLat, lng: rt.hLng } : { lat: rt.iLat, lng: rt.iLng }
    if (distanceMeters(pos, goal) <= 50) {
      // Arrived (within 50 m). The responder then confirms arrival on the Tracking page.
      await pool.query('DELETE FROM responder_routes WHERE responder_id = ?', [id])
    } else {
      await pool.query('UPDATE responder_routes SET progress_m = ? WHERE responder_id = ?', [progressAlongPath(JSON.parse(rt.pathJson), pos), id])
    }
  }
  res.json({ ok: true })
}))

// DELETE /api/responders/:id/location -> 200. The responder stops sharing; the simulation takes over.
router.delete('/responders/:id/location', requirePerm('updateResponseStatus'), asyncHandler(async (req, res) => {
  const id = toId(req.params.id)
  if (!id) throw new HttpError(404, 'Responder not found.')
  if (req.user.role !== 'ADMIN' && req.user.responderId !== id) throw new HttpError(403, 'You can only stop your own sharing.')
  stopLive(id)
  res.json({ ok: true })
}))

// GET and PUT /api/simulation -> how fast SIMULATED responders travel (1x is real time). Not used for responders sharing live GPS.
router.get('/simulation', (req, res) => res.json({ speed: getSpeed() }))

router.put('/simulation', requirePerm('updateResponseStatus'), (req, res) => {
  const speed = Number(req.body?.speed)
  if (![1, 5, 10].includes(speed)) throw new HttpError(400, 'Speed must be 1, 5, or 10.')
  setSpeed(speed)
  res.json({ speed })
})

export default router