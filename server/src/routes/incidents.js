import { Router } from 'express'
import { pool } from '../config/db.js'
import { authRequired, requirePerm, can } from '../middleware/auth.js'
import { getRoute } from '../services/routing.js'
import {
  BASE_SELECT, visibility, mayView, toIncidents, findRow, savePhoto, removePhotoFile,
  parseIncidentInput, getStatusId, setStatus,
} from '../services/incidents.js'
import { asyncHandler, HttpError } from '../utils/http.js'

const router = Router()
router.use(authRequired)

// ---------- READ ----------

// GET /api/incidents -> 200 (only the incidents this role may see)
router.get('/', asyncHandler(async (req, res) => {
  const v = visibility(req.user)
  const [rows] = await pool.query(`${BASE_SELECT}${v.sql} ORDER BY i.created_at DESC, i.incident_id DESC`, v.params)
  res.json(await toIncidents(rows, req))
}))

// GET /api/incidents/:ref -> 200, or 404
router.get('/:ref', asyncHandler(async (req, res) => {
  const row = await findRow(req.params.ref)
  if (!row || !mayView(req.user, row)) throw new HttpError(404, 'Incident not found.')
  res.json((await toIncidents([row], req))[0])
}))

// GET /api/incidents/:ref/route -> the road route the responder is following (or null)
router.get('/:ref/route', asyncHandler(async (req, res) => {
  const row = await findRow(req.params.ref)
  if (!row || !mayView(req.user, row)) throw new HttpError(404, 'Incident not found.')
  const [rows] = await pool.query(
    `SELECT path_json AS pathJson, distance_m AS distance, duration_s AS duration
     FROM responder_routes WHERE incident_id = ? AND purpose = 'RESPOND'`,
    [row.id]
  )
  res.json(rows[0] ? { path: JSON.parse(rows[0].pathJson), distance: rows[0].distance, duration: rows[0].duration } : null)
}))

// ---------- CREATE ----------

// POST /api/incidents -> 201, or 400 with a message
router.post('/', requirePerm('submitReport'), asyncHandler(async (req, res) => {
  const f = await parseIncidentInput(req.body)
  const photoPath = req.body.photo ? savePhoto(req.body.photo) : null
  const now = new Date()
  const reportedId = await getStatusId('Reported')

  const conn = await pool.getConnection()
  let ref
  try {
    await conn.beginTransaction()
    const [r] = await conn.query(
      `INSERT INTO incidents (reported_by, hazard_type_id, description, urgency, latitude, longitude,
         location_note, photo_path, current_status_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, f.hazardTypeId, f.description, f.urgency, f.lat, f.lng, f.place, photoPath, reportedId, now, now]
    )
    ref = `BDRS-${now.getFullYear()}-${String(r.insertId).padStart(4, '0')}`
    await conn.query('UPDATE incidents SET reference_no = ? WHERE incident_id = ?', [ref, r.insertId])
    await conn.query(
      'INSERT INTO incident_status_history (incident_id, status_id, changed_by, changed_at) VALUES (?, ?, ?, ?)',
      [r.insertId, reportedId, req.user.id, now]
    )
    await conn.commit()
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    conn.release()
  }
  res.status(201).json((await toIncidents([await findRow(ref)], req))[0])
}))

// ---------- UPDATE ----------

// PUT /api/incidents/:ref -> 200. A resident may edit their own report while it is still
// "Reported". An Officer or Admin may edit any report that is not yet Resolved.
router.put('/:ref', asyncHandler(async (req, res) => {
  const row = await findRow(req.params.ref)
  if (!row || !mayView(req.user, row)) throw new HttpError(404, 'Incident not found.')
  const mine = row.reportedBy === req.user.id
  const allowed =
    (can(req.user.role, 'editAnyIncident') && row.status !== 'Resolved') ||
    (mine && can(req.user.role, 'editOwnReport') && row.status === 'Reported')
  if (!allowed) throw new HttpError(403, 'This report can no longer be edited.')

  const f = await parseIncidentInput(req.body)
  let photoPath = row.photoPath
  if (req.body.photo) {
    photoPath = savePhoto(req.body.photo)
    removePhotoFile(row.photoPath)
  } else if (req.body.removePhoto) {
    removePhotoFile(row.photoPath)
    photoPath = null
  }
  await pool.query(
    `UPDATE incidents SET hazard_type_id = ?, description = ?, urgency = ?, latitude = ?, longitude = ?,
       location_note = ?, photo_path = ?, updated_at = ? WHERE incident_id = ?`,
    [f.hazardTypeId, f.description, f.urgency, f.lat, f.lng, f.place, photoPath, new Date(), row.id]
  )
  res.json((await toIncidents([await findRow(req.params.ref)], req))[0])
}))

// ---------- DELETE ----------

// DELETE /api/incidents/:ref -> 204. Admins delete any report. A resident may delete their own
// report while it is still "Reported".
router.delete('/:ref', asyncHandler(async (req, res) => {
  const row = await findRow(req.params.ref)
  if (!row || !mayView(req.user, row)) throw new HttpError(404, 'Incident not found.')
  const mine = row.reportedBy === req.user.id
  const allowed =
    can(req.user.role, 'deleteAnyIncident') ||
    (mine && can(req.user.role, 'deleteOwnReport') && row.status === 'Reported')
  if (!allowed) throw new HttpError(403, 'This report can no longer be deleted.')

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    if (row.responderId && row.status !== 'Resolved') {
      await conn.query('UPDATE responders SET is_available = 1 WHERE responder_id = ?', [row.responderId])
    }
    await conn.query('DELETE FROM responder_routes WHERE incident_id = ?', [row.id])
    await conn.query('DELETE FROM incidents WHERE incident_id = ?', [row.id])
    await conn.commit()
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    conn.release()
  }
  removePhotoFile(row.photoPath)
  res.status(204).end()
}))

// ---------- STATUS STEPS: Reported > Verified > Assigned > En Route > On Scene > Resolved ----------

async function lockIncident(conn, ref) {
  const [rows] = await conn.query(
    `SELECT i.incident_id AS id, i.assigned_responder_id AS responderId, i.responder_confirmed_at AS confirmedAt,
            i.latitude AS lat, i.longitude AS lng, st.name AS status
     FROM incidents i JOIN incident_statuses st ON st.status_id = i.current_status_id
     WHERE i.reference_no = ? FOR UPDATE`,
    [ref]
  )
  if (!rows[0]) throw new HttpError(404, 'Incident not found.')
  return rows[0]
}

// A Responder may only act on their own assigned incident.
function assertMayAct(user, inc) {
  if (can(user.role, 'viewAllIncidents')) return
  if (user.responderId && user.responderId === inc.responderId) return
  throw new HttpError(403, 'This incident is not assigned to you.')
}

// Accepting or declining is the assigned responder's own decision, so staff cannot do it for them.
function assertAssignedResponder(user, inc) {
  if (user.responderId && user.responderId === inc.responderId) return
  throw new HttpError(403, 'Only the responder assigned to this incident can do this.')
}

// Runs a status step inside one database transaction.
function step(path, perm, handler) {
  router.post(path, requirePerm(perm), asyncHandler(async (req, res) => {
    const conn = await pool.getConnection()
    try {
      await conn.beginTransaction()
      await handler(conn, req, await lockIncident(conn, req.params.ref))
      await conn.commit()
    } catch (err) {
      await conn.rollback()
      throw err
    } finally {
      conn.release()
    }
    res.json({ ok: true })
  }))
}

step('/:ref/verify', 'verifyIncident', async (conn, req, inc) => {
  if (inc.status !== 'Reported') throw new HttpError(409, 'Only a Reported incident can be verified.')
  await setStatus(conn, inc.id, 'Verified', req.user.id)
})

step('/:ref/assign', 'assignResponder', async (conn, req, inc) => {
  if (inc.status !== 'Verified') throw new HttpError(409, 'Only a Verified incident can be assigned.')
  const responderId = Number(req.body?.responderId)
  const [rs] = await conn.query('SELECT responder_id, is_available FROM responders WHERE responder_id = ? FOR UPDATE', [responderId])
  if (!rs[0]) throw new HttpError(400, 'Choose a responder.')
  if (!rs[0].is_available) throw new HttpError(409, 'That responder is not available.')
  await conn.query('UPDATE incidents SET assigned_responder_id = ?, responder_confirmed_at = NULL WHERE incident_id = ?', [responderId, inc.id])
  await conn.query('UPDATE responders SET is_available = 0 WHERE responder_id = ?', [responderId])
  await conn.query('DELETE FROM responder_routes WHERE responder_id = ?', [responderId]) // stop any trip back to base
  await setStatus(conn, inc.id, 'Assigned', req.user.id)
})

// The assigned responder accepts the assignment (this is the confirmation the officer sees).
step('/:ref/accept', 'updateResponseStatus', async (conn, req, inc) => {
  assertAssignedResponder(req.user, inc)
  if (inc.status !== 'Assigned') throw new HttpError(409, 'Only an Assigned incident can be accepted.')
  if (inc.confirmedAt) throw new HttpError(409, 'You already accepted this assignment.')
  await conn.query('UPDATE incidents SET responder_confirmed_at = ?, updated_at = ? WHERE incident_id = ?', [new Date(), new Date(), inc.id])
})

// The assigned responder cannot take the job: the incident goes back to Verified so an officer
// can assign someone else.
step('/:ref/decline', 'updateResponseStatus', async (conn, req, inc) => {
  assertAssignedResponder(req.user, inc)
  if (inc.status !== 'Assigned' || inc.confirmedAt) throw new HttpError(409, 'Only an assignment you have not accepted yet can be declined.')
  await conn.query('UPDATE incidents SET assigned_responder_id = NULL, responder_confirmed_at = NULL WHERE incident_id = ?', [inc.id])
  await conn.query('UPDATE responders SET is_available = 1 WHERE responder_id = ?', [inc.responderId])
  await setStatus(conn, inc.id, 'Verified', req.user.id)
})

// Dispatch: ask the routing service for the real road route, then start the trip.
router.post('/:ref/dispatch', requirePerm('updateResponseStatus'), asyncHandler(async (req, res) => {
  const row = await findRow(req.params.ref)
  if (!row || !mayView(req.user, row)) throw new HttpError(404, 'Incident not found.')
  assertMayAct(req.user, row)
  if (row.status !== 'Assigned') throw new HttpError(409, 'Only an Assigned incident can be dispatched.')
  if (!row.confirmedAt) throw new HttpError(409, 'Accept the assignment first.')

  const [rs] = await pool.query('SELECT last_latitude AS lat, last_longitude AS lng FROM responders WHERE responder_id = ?', [row.responderId])
  const route = await getRoute({ lat: rs[0].lat, lng: rs[0].lng }, { lat: row.lat, lng: row.lng }, 'car') // 503 if unreachable

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const inc = await lockIncident(conn, req.params.ref)
    if (inc.status !== 'Assigned') throw new HttpError(409, 'Only an Assigned incident can be dispatched.')
    await setStatus(conn, inc.id, 'En Route', req.user.id)
    await conn.query(
      `REPLACE INTO responder_routes (responder_id, incident_id, purpose, path_json, distance_m, duration_s, progress_m, created_at)
       VALUES (?, ?, 'RESPOND', ?, ?, ?, 0, ?)`,
      [row.responderId, inc.id, JSON.stringify(route.path), route.distance, route.duration, new Date()]
    )
    await conn.commit()
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    conn.release()
  }
  res.json({ ok: true })
}))

// Normally automatic (the responder arrives). This lets staff confirm arrival by hand.
step('/:ref/on-scene', 'updateResponseStatus', async (conn, req, inc) => {
  assertMayAct(req.user, inc)
  if (inc.status !== 'En Route') throw new HttpError(409, 'Only an En Route incident can be marked On Scene.')
  await conn.query('DELETE FROM responder_routes WHERE responder_id = ?', [inc.responderId])
  await conn.query(
    'UPDATE responders SET last_latitude = ?, last_longitude = ?, last_location_at = ? WHERE responder_id = ?',
    [inc.lat, inc.lng, new Date(), inc.responderId]
  )
  await setStatus(conn, inc.id, 'On Scene', req.user.id)
})

// Resolve: the responder becomes available and drives back to base along real roads.
router.post('/:ref/resolve', requirePerm('updateResponseStatus'), asyncHandler(async (req, res) => {
  const row = await findRow(req.params.ref)
  if (!row || !mayView(req.user, row)) throw new HttpError(404, 'Incident not found.')
  assertMayAct(req.user, row)
  if (row.status !== 'On Scene') throw new HttpError(409, 'Only an On Scene incident can be resolved.')

  const [rs] = await pool.query(
    'SELECT home_latitude AS hLat, home_longitude AS hLng, last_latitude AS lat, last_longitude AS lng FROM responders WHERE responder_id = ?',
    [row.responderId]
  )
  let back = null
  try {
    back = await getRoute({ lat: rs[0].lat, lng: rs[0].lng }, { lat: rs[0].hLat, lng: rs[0].hLng }, 'car')
  } catch {
    back = null // no internet: the responder is placed back at base instead
  }

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const inc = await lockIncident(conn, req.params.ref)
    if (inc.status !== 'On Scene') throw new HttpError(409, 'Only an On Scene incident can be resolved.')
    await setStatus(conn, inc.id, 'Resolved', req.user.id)
    await conn.query('UPDATE responders SET is_available = 1 WHERE responder_id = ?', [row.responderId])
    if (back) {
      await conn.query(
        `REPLACE INTO responder_routes (responder_id, incident_id, purpose, path_json, distance_m, duration_s, progress_m, created_at)
         VALUES (?, NULL, 'RETURN', ?, ?, ?, 0, ?)`,
        [row.responderId, JSON.stringify(back.path), back.distance, back.duration, new Date()]
      )
    } else {
      await conn.query(
        'UPDATE responders SET last_latitude = home_latitude, last_longitude = home_longitude WHERE responder_id = ?',
        [row.responderId]
      )
    }
    await conn.commit()
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    conn.release()
  }
  res.json({ ok: true })
}))

export default router