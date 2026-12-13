import { Router } from 'express'
import { pool } from '../config/db.js'
import { signToken, authRequired, getUser } from '../middleware/auth.js'
import { hashPassword, verifyPassword } from '../services/passwords.js'
import { asyncHandler, HttpError, text } from '../utils/http.js'

const router = Router()

// POST /api/auth/login  { email, password }  ->  200 { token, user }
router.post('/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body || {}
  if (!email || !password) throw new HttpError(400, 'Enter your email and password.')
  const [rows] = await pool.query('SELECT user_id, password_hash FROM users WHERE email = ?', [String(email).trim()])
  const row = rows[0]
  if (!row || !verifyPassword(String(password), row.password_hash)) throw new HttpError(401, 'Wrong email or password.')
  res.json({ token: signToken(row.user_id), user: await getUser(row.user_id) })
}))

// Slows down automatic sign-ups: at most 10 new accounts per device per hour.
const signups = new Map()
function limitSignups(req) {
  const now = Date.now()
  const recent = (signups.get(req.ip) || []).filter((t) => now - t < 60 * 60 * 1000)
  if (recent.length >= 10) throw new HttpError(429, 'Too many new accounts from this device. Please try again later.')
  recent.push(now)
  signups.set(req.ip, recent)
}

// POST /api/auth/register  { name, email, password }  ->  201 { token, user }
// Anyone can register, and the new account is ALWAYS a Resident. The role is never taken from
// the request. Officers, Responders, and Admins are created or promoted by an Admin (Users page).
router.post('/register', asyncHandler(async (req, res) => {
  limitSignups(req)
  const { name, email, password } = req.body || {}
  if (text(name).length < 3) throw new HttpError(400, 'Enter your full name (at least 3 characters).')
  if (!/^\S+@\S+\.\S+$/.test(text(email))) throw new HttpError(400, 'Enter a valid email address.')
  if (typeof password !== 'string' || password.length < 6) throw new HttpError(400, 'The password must be at least 6 characters.')
  const [dup] = await pool.query('SELECT 1 FROM users WHERE email = ?', [text(email)])
  if (dup.length) throw new HttpError(409, 'That email is already registered. Try signing in.')
  const [role] = await pool.query("SELECT role_id FROM roles WHERE role_name = 'RESIDENT'")
  const [result] = await pool.query(
    'INSERT INTO users (role_id, full_name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
    [role[0].role_id, text(name).slice(0, 100), text(email).slice(0, 120), hashPassword(password), new Date()]
  )
  res.status(201).json({ token: signToken(result.insertId), user: await getUser(result.insertId) })
}))

// GET /api/auth/me  ->  the signed-in user, with their permissions
router.get('/me', authRequired, (req, res) => res.json(req.user))

export default router