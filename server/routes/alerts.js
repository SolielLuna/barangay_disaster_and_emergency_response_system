import { Router } from 'express'
import { pool } from '../db.js'
import { authRequired, requirePerm } from '../auth.js'
import { asyncHandler, HttpError, ROLE_LABELS } from '../util.js'

const router = Router()

const levelId = async (code) => {
  const [rows] = await pool.query('SELECT level_id FROM alert_levels WHERE code = ?', [code])
  if (!rows[0]) throw new HttpError(400, 'Choose an alert level.')
  return rows[0].level_id
}

const byline = (name, role) => `${name} (${ROLE_LABELS[role] || role})`

// BR-27: the current alert is the newest row in alert_updates.
router.get('/alert', authRequired, asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT al.code AS level, au.note, au.issued_at AS issuedAt, u.full_name AS name, r.role_name AS role
     FROM alert_updates au
     JOIN alert_levels al ON al.level_id = au.level_id
     JOIN users u ON u.user_id = au.issued_by
     JOIN roles r ON r.role_id = u.role_id
     ORDER BY au.issued_at DESC, au.alert_id DESC LIMIT 1`
  )
  if (!rows[0]) return res.json({ level: 'GREEN', note: '', issuedAt: new Date().toISOString(), issuedBy: 'No alert issued yet' })
  const a = rows[0]
  res.json({ level: a.level, note: a.note || '', issuedAt: a.issuedAt, issuedBy: byline(a.name, a.role) })
}))

// BR-28: Officers and Admins change the level
router.post('/alert', authRequired, requirePerm('updateAlerts'), asyncHandler(async (req, res) => {
  const { level, note } = req.body || {}
  const id = await levelId(level)
  await pool.query('INSERT INTO alert_updates (level_id, note, issued_by, issued_at) VALUES (?, ?, ?, ?)',
    [id, String(note || '').trim().slice(0, 255) || null, req.user.id, new Date()])
  res.status(201).json({ ok: true })
}))

const BROADCAST_SELECT = `
  SELECT b.broadcast_id AS id, al.code AS level, b.title, b.message, b.created_at AS createdAt,
         u.full_name AS name, r.role_name AS role
  FROM broadcasts b
  JOIN alert_levels al ON al.level_id = b.level_id
  JOIN users u ON u.user_id = b.author_id
  JOIN roles r ON r.role_id = u.role_id`

const toBroadcast = (b) => ({ id: b.id, level: b.level, title: b.title, message: b.message, createdAt: b.createdAt, author: byline(b.name, b.role) })

router.get('/broadcasts', authRequired, asyncHandler(async (req, res) => {
  const [rows] = await pool.query(`${BROADCAST_SELECT} ORDER BY b.created_at DESC, b.broadcast_id DESC`)
  res.json(rows.map(toBroadcast))
}))

// BR-29: title 3+ characters, message 10+ characters
router.post('/broadcasts', authRequired, requirePerm('publishBroadcast'), asyncHandler(async (req, res) => {
  const { title, message, level } = req.body || {}
  if (typeof title !== 'string' || title.trim().length < 3) throw new HttpError(400, 'Enter a title (at least 3 characters).')
  if (typeof message !== 'string' || message.trim().length < 10) throw new HttpError(400, 'Write a message (at least 10 characters).')
  const id = await levelId(level)
  const [r] = await pool.query(
    'INSERT INTO broadcasts (level_id, title, message, author_id, created_at) VALUES (?, ?, ?, ?, ?)',
    [id, title.trim().slice(0, 120), message.trim(), req.user.id, new Date()]
  )
  const [rows] = await pool.query(`${BROADCAST_SELECT} WHERE b.broadcast_id = ?`, [r.insertId])
  res.status(201).json(toBroadcast(rows[0]))
}))

// BR-30: only Admins delete broadcasts
router.delete('/broadcasts/:id', authRequired, requirePerm('manageBroadcasts'), asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM broadcasts WHERE broadcast_id = ?', [Number(req.params.id)])
  res.json({ ok: true })
}))

export default router
