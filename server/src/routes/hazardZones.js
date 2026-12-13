import { Router } from 'express'
import { pool } from '../config/db.js'
import { authRequired, requirePerm } from '../middleware/auth.js'
import { insideBarangay, barangayLabel } from '../services/boundary.js'
import { asyncHandler, HttpError, text, toId, validCoords } from '../utils/http.js'

const router = Router()
router.use(authRequired)

// JOIN: hazard zones with the name of their hazard type
const SELECT = `SELECT z.zone_id AS id, z.name, ht.name AS type, z.severity,
                       z.center_latitude AS lat, z.center_longitude AS lng, z.radius_m AS radius
                FROM hazard_zones z JOIN hazard_types ht ON ht.hazard_type_id = z.hazard_type_id`

async function parseZone(b) {
  const [ht] = await pool.query('SELECT hazard_type_id FROM hazard_types WHERE name = ?', [b.type])
  if (!ht[0]) throw new HttpError(400, 'Choose a hazard type.')
  if (text(b.name).length < 3) throw new HttpError(400, 'Enter a name (at least 3 characters).')
  if (!['Low', 'Medium', 'High'].includes(b.severity)) throw new HttpError(400, 'Choose a severity: Low, Medium, or High.')
  const radius = Number(b.radius)
  if (!Number.isInteger(radius) || radius < 20 || radius > 2000) throw new HttpError(400, 'The radius must be a whole number between 20 and 2000 meters.')
  const lat = Number(b.lat)
  const lng = Number(b.lng)
  if (!validCoords(lat, lng)) throw new HttpError(400, 'Set the center of the zone on the map.')
  if (!insideBarangay(lat, lng)) throw new HttpError(400, `The center must be inside ${barangayLabel()}.`)
  return { hazardTypeId: ht[0].hazard_type_id, name: text(b.name), severity: b.severity, radius, lat, lng }
}

const shape = (z) => ({ id: z.id, name: z.name, type: z.type, severity: z.severity, center: [z.lat, z.lng], radius: z.radius })

// GET /api/hazard-zones -> 200
router.get('/', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(`${SELECT} ORDER BY z.zone_id`)
  res.json(rows.map(shape))
}))

// POST /api/hazard-zones -> 201
router.post('/', requirePerm('manageHazardZones'), asyncHandler(async (req, res) => {
  const z = await parseZone(req.body || {})
  const [r] = await pool.query(
    `INSERT INTO hazard_zones (name, hazard_type_id, severity, center_latitude, center_longitude, radius_m, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [z.name, z.hazardTypeId, z.severity, z.lat, z.lng, z.radius, req.user.id]
  )
  const [rows] = await pool.query(`${SELECT} WHERE z.zone_id = ?`, [r.insertId])
  res.status(201).json(shape(rows[0]))
}))

// PUT /api/hazard-zones/:id -> 200
router.put('/:id', requirePerm('manageHazardZones'), asyncHandler(async (req, res) => {
  const id = toId(req.params.id)
  const [found] = await pool.query('SELECT 1 FROM hazard_zones WHERE zone_id = ?', [id])
  if (!found.length) throw new HttpError(404, 'Hazard zone not found.')
  const z = await parseZone(req.body || {})
  await pool.query(
    `UPDATE hazard_zones SET name = ?, hazard_type_id = ?, severity = ?, center_latitude = ?, center_longitude = ?, radius_m = ?
     WHERE zone_id = ?`,
    [z.name, z.hazardTypeId, z.severity, z.lat, z.lng, z.radius, id]
  )
  const [rows] = await pool.query(`${SELECT} WHERE z.zone_id = ?`, [id])
  res.json(shape(rows[0]))
}))

// DELETE /api/hazard-zones/:id -> 204
router.delete('/:id', requirePerm('manageHazardZones'), asyncHandler(async (req, res) => {
  const [r] = await pool.query('DELETE FROM hazard_zones WHERE zone_id = ?', [toId(req.params.id)])
  if (!r.affectedRows) throw new HttpError(404, 'Hazard zone not found.')
  res.status(204).end()
}))

export default router