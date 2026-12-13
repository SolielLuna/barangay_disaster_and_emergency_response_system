import { Router } from 'express'
import { pool } from '../config/db.js'
import { authRequired, requirePerm } from '../middleware/auth.js'
import { asyncHandler } from '../utils/http.js'

const router = Router()

// GET /api/permissions -> the table "what each role can do" (shown on the Users page)
router.get('/', authRequired, requirePerm('manageUsers'), asyncHandler(async (req, res) => {
  const [perms] = await pool.query('SELECT permission_id AS id, permission_key AS `key`, label FROM permissions ORDER BY permission_id')
  const [links] = await pool.query(
    `SELECT rp.permission_id AS pid, r.role_name AS role FROM role_permissions rp JOIN roles r ON r.role_id = rp.role_id`
  )
  res.json(perms.map((p) => ({ key: p.key, label: p.label, roles: links.filter((l) => l.pid === p.id).map((l) => l.role) })))
}))

export default router