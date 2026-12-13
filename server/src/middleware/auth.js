import jwt from 'jsonwebtoken'
import { pool } from '../config/db.js'

// Permissions live in the database (roles, permissions, role_permissions).
// They are read once and kept in memory.
let cache = new Map()

export async function loadPermissions() {
  const [rows] = await pool.query(
    `SELECT r.role_name, p.permission_key
     FROM role_permissions rp
     JOIN roles r ON r.role_id = rp.role_id
     JOIN permissions p ON p.permission_id = rp.permission_id`
  )
  const map = new Map()
  for (const row of rows) {
    if (!map.has(row.role_name)) map.set(row.role_name, new Set())
    map.get(row.role_name).add(row.permission_key)
  }
  cache = map
}

export const can = (role, key) => !!cache.get(role)?.has(key)

const secret = () => process.env.JWT_SECRET || 'dev-secret-change-me'
export const signToken = (userId) => jwt.sign({ uid: userId }, secret(), { expiresIn: '8h' })

export async function getUser(id) {
  const [rows] = await pool.query(
    `SELECT u.user_id AS id, u.full_name AS name, u.email, r.role_name AS role, rs.responder_id AS responderId
     FROM users u
     JOIN roles r ON r.role_id = u.role_id
     LEFT JOIN responders rs ON rs.user_id = u.user_id
     WHERE u.user_id = ?`,
    [id]
  )
  if (!rows[0]) return null
  return { ...rows[0], permissions: [...(cache.get(rows[0].role) || [])] }
}

// Checks the login token on every request and loads the current user from the database,
// so a changed role or a deleted account takes effect immediately.
export async function authRequired(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return res.status(401).json({ error: 'Please sign in.' })
  try {
    const { uid } = jwt.verify(token, secret())
    const user = await getUser(uid)
    if (!user) return res.status(401).json({ error: 'This account no longer exists.' })
    req.user = user
    next()
  } catch {
    res.status(401).json({ error: 'Your session expired. Please sign in again.' })
  }
}

export const requirePerm = (key) => (req, res, next) =>
  can(req.user.role, key) ? next() : res.status(403).json({ error: 'Your role is not allowed to do that.' })