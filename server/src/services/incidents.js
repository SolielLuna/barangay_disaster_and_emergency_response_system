import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { pool } from '../config/db.js'
import { can } from '../middleware/auth.js'
import { insideBarangay, barangayLabel } from './boundary.js'
import { HttpError, UPLOAD_DIR, text, validCoords } from '../utils/http.js'

// The main query: incidents JOINed with their hazard type and current status.
export const BASE_SELECT = `
  SELECT i.incident_id AS id, i.reference_no AS ref, i.reported_by AS reportedBy, ht.name AS type,
         i.description, i.urgency, i.latitude AS lat, i.longitude AS lng, i.location_note AS place,
         i.photo_path AS photoPath, st.name AS status, i.assigned_responder_id AS responderId,
         i.responder_confirmed_at AS confirmedAt,
         (SELECT COUNT(*) FROM responder_routes rt WHERE rt.incident_id = i.incident_id AND rt.purpose = 'RESPOND') AS tripActive,
         i.created_at AS createdAt
  FROM incidents i
  JOIN hazard_types ht ON ht.hazard_type_id = i.hazard_type_id
  JOIN incident_statuses st ON st.status_id = i.current_status_id`

// Which incidents this user may see.
export function visibility(user) {
  if (can(user.role, 'viewAllIncidents')) return { sql: '', params: [] }
  if (can(user.role, 'viewAssignedIncidents')) return { sql: ' WHERE i.assigned_responder_id = ?', params: [user.responderId ?? -1] }
  return { sql: ' WHERE i.reported_by = ?', params: [user.id] }
}

export function mayView(user, row) {
  if (can(user.role, 'viewAllIncidents')) return true
  if (can(user.role, 'viewAssignedIncidents') && user.responderId && row.responderId === user.responderId) return true
  return row.reportedBy === user.id
}

// Turns database rows into the shape the React app uses (adds the status history).
export async function toIncidents(rows, req) {
  if (!rows.length) return []
  const [hist] = await pool.query(
    `SELECT h.incident_id AS incidentId, s.name AS status, h.changed_at AS at, u.full_name AS byName
     FROM incident_status_history h
     JOIN incident_statuses s ON s.status_id = h.status_id
     LEFT JOIN users u ON u.user_id = h.changed_by
     WHERE h.incident_id IN (?) ORDER BY h.changed_at, h.history_id`,
    [rows.map((r) => r.id)]
  )
  const origin = `${req.protocol}://${req.get('host')}`
  return rows.map((r) => ({
    ref: r.ref,
    type: r.type,
    urgency: r.urgency,
    status: r.status,
    place: r.place || '',
    description: r.description,
    lat: r.lat,
    lng: r.lng,
    photo: r.photoPath ? `${origin}/${r.photoPath}` : null,
    reportedBy: r.reportedBy,
    responderId: r.responderId,
    confirmedAt: r.confirmedAt,
    tripActive: r.tripActive > 0, // true while the responder is still traveling to the scene
    createdAt: r.createdAt,
    history: hist.filter((h) => h.incidentId === r.id).map((h) => ({ status: h.status, at: h.at, by: h.byName })),
  }))
}

export async function findRow(ref) {
  const [rows] = await pool.query(`${BASE_SELECT} WHERE i.reference_no = ?`, [ref])
  return rows[0] || null
}

// Photos are saved as files; the database keeps only the path.
export function savePhoto(dataUrl) {
  const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(dataUrl || '')
  if (!m) throw new HttpError(400, 'The photo must be a JPEG, PNG, or WebP image.')
  const buf = Buffer.from(m[2], 'base64')
  if (buf.length > 3 * 1024 * 1024) throw new HttpError(400, 'The photo is too large (3 MB maximum).')
  fs.mkdirSync(UPLOAD_DIR, { recursive: true })
  const name = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buf)
  return `uploads/${name}`
}

export function removePhotoFile(relPath) {
  if (!relPath) return
  const file = path.join(UPLOAD_DIR, path.basename(relPath))
  fs.rm(file, { force: true }, () => {})
}

// Checks the data of a new or edited report. Throws a 400 with a clear message.
export async function parseIncidentInput(body) {
  const { type, urgency = 'Medium', description, lat, lng, place } = body || {}
  const [ht] = await pool.query('SELECT hazard_type_id FROM hazard_types WHERE name = ?', [type])
  if (!ht[0]) throw new HttpError(400, 'Choose a hazard type.')
  if (!['Low', 'Medium', 'High', 'Critical'].includes(urgency)) throw new HttpError(400, 'Choose an urgency level.')
  if (text(description).length < 10) throw new HttpError(400, 'Describe what happened (at least 10 characters).')
  if (text(description).length > 2000) throw new HttpError(400, 'The description is too long (2000 characters maximum).')
  const la = Number(lat)
  const lo = Number(lng)
  if (!validCoords(la, lo)) throw new HttpError(400, 'Set the location with GPS or by tapping the map.')
  if (!insideBarangay(la, lo)) throw new HttpError(400, `That location is outside ${barangayLabel()}. Choose a spot inside the barangay.`)
  return {
    hazardTypeId: ht[0].hazard_type_id,
    urgency,
    description: text(description),
    lat: la,
    lng: lo,
    place: text(place).slice(0, 150) || null,
  }
}

const statusIds = new Map()
export async function getStatusId(name, conn = pool) {
  if (!statusIds.has(name)) {
    const [rows] = await conn.query('SELECT status_id FROM incident_statuses WHERE name = ?', [name])
    statusIds.set(name, rows[0].status_id)
  }
  return statusIds.get(name)
}

export async function setStatus(conn, incidentId, to, userId) {
  const statusId = await getStatusId(to, conn)
  const now = new Date()
  await conn.query('UPDATE incidents SET current_status_id = ?, updated_at = ? WHERE incident_id = ?', [statusId, now, incidentId])
  await conn.query(
    'INSERT INTO incident_status_history (incident_id, status_id, changed_by, changed_at) VALUES (?, ?, ?, ?)',
    [incidentId, statusId, userId, now]
  )
}