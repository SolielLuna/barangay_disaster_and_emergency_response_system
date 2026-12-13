import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { pool } from '../db.js'
import { authRequired, requirePerm, getUser } from '../auth.js'
import { asyncHandler, HttpError } from '../util.js'

const router = Router()
router.use(authRequired, requirePerm('manageUsers')) // Admin only

async function adminCount() {
  const [rows] = await pool.query(
    `SELECT COUNT(*) AS n FROM users u JOIN roles r ON r.role_id = u.role_id WHERE r.role_name = 'ADMIN'`
  )
  return rows[0].n
}

router.get('/', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT u.user_id AS id, u.full_name AS name, u.email, r.role_name AS role, rs.responder_id AS responderId
     FROM users u
     JOIN roles r ON r.role_id = u.role_id
     LEFT JOIN responders rs ON rs.user_id = u.user_id
     ORDER BY u.user_id`
  )
  res.json(rows)
}))

router.post('/', asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body || {}
  if (!name?.trim() || !email?.trim() || !password) throw new HttpError(400, 'Fill in name, email, and password.')
  if (!email.includes('@')) throw new HttpError(400, 'Enter a valid email address.')
  const [roleRows] = await pool.query('SELECT role_id FROM roles WHERE role_name = ?', [role])
  if (!roleRows[0]) throw new HttpError(400, 'Choose a role.')
  const [dup] = await pool.query('SELECT 1 FROM users WHERE email = ?', [email.trim()])
  if (dup.length) throw new HttpError(409, 'That email is already used.')
  const hash = await bcrypt.hash(password, 10)
  const [result] = await pool.query(
    'INSERT INTO users (role_id, full_name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
    [roleRows[0].role_id, name.trim(), email.trim(), hash, new Date()]
  )
  res.status(201).json({ id: result.insertId })
}))

router.patch('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id)
  const target = await getUser(id)
  if (!target) throw new HttpError(404, 'User not found.')
  const { role, responderId } = req.body || {}

  if (role !== undefined) {
    if (id === req.user.id) throw new HttpError(400, 'You cannot change your own role.')
    const [roleRows] = await pool.query('SELECT role_id FROM roles WHERE role_name = ?', [role])
    if (!roleRows[0]) throw new HttpError(400, 'Choose a role.')
    if (target.role === 'ADMIN' && role !== 'ADMIN' && (await adminCount()) <= 1) {
      throw new HttpError(400, 'The last Admin cannot be changed.')
    }
    await pool.query('UPDATE users SET role_id = ? WHERE user_id = ?', [roleRows[0].role_id, id])
  }

  if (responderId !== undefined) {
    await pool.query('UPDATE responders SET user_id = NULL WHERE user_id = ?', [id])
    if (responderId !== null) {
      const [rs] = await pool.query('SELECT responder_id FROM responders WHERE responder_id = ?', [responderId])
      if (!rs[0]) throw new HttpError(400, 'That responder profile does not exist.')
      await pool.query('UPDATE responders SET user_id = ? WHERE responder_id = ?', [id, responderId])
    }
  }
  res.json({ ok: true })
}))

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id)
  if (id === req.user.id) throw new HttpError(400, 'You cannot delete your own account.')
  const target = await getUser(id)
  if (!target) throw new HttpError(404, 'User not found.')
  if (target.role === 'ADMIN' && (await adminCount()) <= 1) throw new HttpError(400, 'The last Admin cannot be removed.')
  try {
    await pool.query('DELETE FROM users WHERE user_id = ?', [id])
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      throw new HttpError(409, 'This user has reports or records in the system and cannot be deleted.')
    }
    throw err
  }
  res.json({ ok: true })
}))

export default router
