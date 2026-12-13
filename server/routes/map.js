import { Router } from 'express'
import { pool } from '../db.js'
import { authRequired, requirePerm } from '../auth.js'
import { asyncHandler, HttpError } from '../util.js'

const router = Router()

const SHELTER_SELECT = `SELECT center_id AS id, name, address, capacity, occupancy, latitude AS lat, longitude AS lng
                        FROM evacuation_centers`

// BR-24: capacity at least 1, occupancy between 0 and capacity.
function clean(s) {
  const capacity = Math.max(1, Math.round(Number(s.capacity) || 1))
  const occupancy = Math.min(Math.max(0, Math.round(Number(s.occupancy) || 0)), capacity)
  return { ...s, capacity, occupancy }
}

const validCoords = (lat, lng) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180

router.get('/shelters', authRequired, asyncHandler(async (req, res) => {
  const [rows] = await pool.query(`${SHELTER_SELECT} ORDER BY center_id`)
  res.json(rows)
}))

// BR-26: only Admins change evacuation centers
router.post('/shelters', authRequired, requirePerm('manageShelters'), asyncHandler(async (req, res) => {
  const { name, address, capacity, lat, lng } = req.body || {}
  if (!name?.trim()) throw new HttpError(400, 'Enter a name.')
  if (!(Number(capacity) >= 1)) throw new HttpError(400, 'Capacity must be at least 1.')
  if (!validCoords(Number(lat), Number(lng))) throw new HttpError(400, 'Enter valid latitude and longitude numbers.')
  const s = clean({ capacity, occupancy: 0 })
  const [r] = await pool.query(
    `INSERT INTO evacuation_centers (name, address, latitude, longitude, capacity, occupancy, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [name.trim(), String(address || '').trim() || 'Address not set', Number(lat), Number(lng), s.capacity, s.occupancy, new Date()]
  )
  res.status(201).json({ id: r.insertId })
}))

router.put('/shelters/:id', authRequired, requirePerm('manageShelters'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id)
  const [rows] = await pool.query(`${SHELTER_SELECT} WHERE center_id = ?`, [id])
  if (!rows[0]) throw new HttpError(404, 'Evacuation center not found.')
  const b = req.body || {}
  const merged = clean({
    name: b.name !== undefined ? String(b.name).trim() : rows[0].name,
    address: b.address !== undefined ? String(b.address).trim() : rows[0].address,
    capacity: b.capacity !== undefined ? b.capacity : rows[0].capacity,
    occupancy: b.occupancy !== undefined ? b.occupancy : rows[0].occupancy,
  })
  if (!merged.name) throw new HttpError(400, 'The name cannot be empty.')
  await pool.query(
    'UPDATE evacuation_centers SET name = ?, address = ?, capacity = ?, occupancy = ?, updated_at = ? WHERE center_id = ?',
    [merged.name, merged.address || 'Address not set', merged.capacity, merged.occupancy, new Date(), id]
  )
  res.json({ ok: true })
}))

router.delete('/shelters/:id', authRequired, requirePerm('manageShelters'), asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM evacuation_centers WHERE center_id = ?', [Number(req.params.id)])
  res.json({ ok: true })
}))

router.get('/hazard-zones', authRequired, asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT z.zone_id AS id, z.name, ht.name AS type, z.severity,
            z.center_latitude AS lat, z.center_longitude AS lng, z.radius_m AS radius
     FROM hazard_zones z JOIN hazard_types ht ON ht.hazard_type_id = z.hazard_type_id
     ORDER BY z.zone_id`
  )
  res.json(rows.map((z) => ({ id: z.id, name: z.name, type: z.type, severity: z.severity, center: [z.lat, z.lng], radius: z.radius })))
}))

export default router
