import { Router } from 'express'
import { pool } from '../config/db.js'
import { authRequired, requirePerm } from '../middleware/auth.js'
import { insideBarangay, barangayLabel } from '../services/boundary.js'
import { asyncHandler, HttpError, text, toId, validCoords } from '../utils/http.js'

const router = Router()
router.use(authRequired)

const SELECT = `SELECT center_id AS id, name, address, capacity, occupancy, latitude AS lat, longitude AS lng
                FROM evacuation_centers`

// Capacity is at least 1; occupancy is between 0 and the capacity.
function checkNumbers(capacity, occupancy) {
  if (!Number.isInteger(capacity) || capacity < 1) throw new HttpError(400, 'Capacity must be a whole number of at least 1.')
  if (!Number.isInteger(occupancy) || occupancy < 0) throw new HttpError(400, 'Occupancy cannot be negative.')
  if (occupancy > capacity) throw new HttpError(400, 'Occupancy cannot be more than the capacity.')
}

function checkPlace(lat, lng) {
  if (!validCoords(lat, lng)) throw new HttpError(400, 'Set the location of the evacuation center on the map.')
  if (!insideBarangay(lat, lng)) throw new HttpError(400, `The location must be inside ${barangayLabel()}.`)
}

// GET /api/shelters -> 200
router.get('/', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(`${SELECT} ORDER BY center_id`)
  res.json(rows)
}))

// GET /api/shelters/:id -> 200, or 404
router.get('/:id', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(`${SELECT} WHERE center_id = ?`, [toId(req.params.id)])
  if (!rows[0]) throw new HttpError(404, 'Evacuation center not found.')
  res.json(rows[0])
}))

// POST /api/shelters -> 201
router.post('/', requirePerm('manageShelters'), asyncHandler(async (req, res) => {
  const b = req.body || {}
  if (text(b.name).length < 3) throw new HttpError(400, 'Enter a name (at least 3 characters).')
  const capacity = Number(b.capacity)
  const occupancy = b.occupancy === undefined ? 0 : Number(b.occupancy)
  checkNumbers(capacity, occupancy)
  const lat = Number(b.lat)
  const lng = Number(b.lng)
  checkPlace(lat, lng)
  const [r] = await pool.query(
    `INSERT INTO evacuation_centers (name, address, latitude, longitude, capacity, occupancy, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [text(b.name), text(b.address) || 'Address not set', lat, lng, capacity, occupancy, new Date()]
  )
  const [rows] = await pool.query(`${SELECT} WHERE center_id = ?`, [r.insertId])
  res.status(201).json(rows[0])
}))

// PUT /api/shelters/:id -> 200 (send only the fields that change)
router.put('/:id', requirePerm('manageShelters'), asyncHandler(async (req, res) => {
  const id = toId(req.params.id)
  const [rows] = await pool.query(`${SELECT} WHERE center_id = ?`, [id])
  if (!rows[0]) throw new HttpError(404, 'Evacuation center not found.')
  const b = req.body || {}
  const next = {
    name: b.name !== undefined ? text(b.name) : rows[0].name,
    address: b.address !== undefined ? text(b.address) : rows[0].address,
    capacity: b.capacity !== undefined ? Number(b.capacity) : rows[0].capacity,
    occupancy: b.occupancy !== undefined ? Number(b.occupancy) : rows[0].occupancy,
    lat: b.lat !== undefined ? Number(b.lat) : rows[0].lat,
    lng: b.lng !== undefined ? Number(b.lng) : rows[0].lng,
  }
  if (next.name.length < 3) throw new HttpError(400, 'Enter a name (at least 3 characters).')
  checkNumbers(next.capacity, next.occupancy)
  checkPlace(next.lat, next.lng)
  await pool.query(
    `UPDATE evacuation_centers SET name = ?, address = ?, capacity = ?, occupancy = ?, latitude = ?, longitude = ?, updated_at = ?
     WHERE center_id = ?`,
    [next.name, next.address || 'Address not set', next.capacity, next.occupancy, next.lat, next.lng, new Date(), id]
  )
  const [after] = await pool.query(`${SELECT} WHERE center_id = ?`, [id])
  res.json(after[0])
}))

// DELETE /api/shelters/:id -> 204
router.delete('/:id', requirePerm('manageShelters'), asyncHandler(async (req, res) => {
  const [r] = await pool.query('DELETE FROM evacuation_centers WHERE center_id = ?', [toId(req.params.id)])
  if (!r.affectedRows) throw new HttpError(404, 'Evacuation center not found.')
  res.status(204).end()
}))

export default router