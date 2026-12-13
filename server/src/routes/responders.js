import { Router } from 'express'
import { pool } from '../config/db.js'
import { authRequired, requirePerm, can } from '../middleware/auth.js'
import { visibility } from '../services/incidents.js'
import { getSpeed, setSpeed } from '../services/simulation.js'
import { asyncHandler, HttpError, toId } from '../utils/http.js'

const router = Router()
router.use(authRequired)

// GET /api/responders -> 200. Staff see every responder; others only see the responders
// working on the incidents they are allowed to see.
router.get('/responders', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT r.responder_id AS id, r.name, r.unit_type AS unit, r.is_available AS available,
            r.last_latitude AS lat, r.last_longitude AS lng,
            r.home_latitude AS homeLat, r.home_longitude AS homeLng,
            (SELECT i.reference_no FROM incidents i JOIN incident_statuses s ON s.status_id = i.current_status_id
             WHERE i.assigned_responder_id = r.responder_id AND s.name <> 'Resolved' LIMIT 1) AS incidentRef
     FROM responders r ORDER BY r.responder_id`
  )
  let list = rows.map((r) => ({ ...r, available: !!r.available }))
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

// GET and PUT /api/simulation -> how fast simulated responders travel (1x is real time)
router.get('/simulation', (req, res) => res.json({ speed: getSpeed() }))

router.put('/simulation', requirePerm('updateResponseStatus'), (req, res) => {
  const speed = Number(req.body?.speed)
  if (![1, 5, 10].includes(speed)) throw new HttpError(400, 'Speed must be 1, 5, or 10.')
  setSpeed(speed)
  res.json({ speed })
})

export default router