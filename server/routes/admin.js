import { Router } from 'express'
import { pool } from '../db.js'
import { authRequired, requirePerm, loadPermissions } from '../auth.js'
import { asyncHandler } from '../util.js'
import { seedDemoData } from '../seedData.js'

const router = Router()

// Admin only: wipe the tables and restore the original demo data.
router.post('/reset-demo', authRequired, requirePerm('resetDemoData'), asyncHandler(async (req, res) => {
  await seedDemoData(pool)
  await loadPermissions()
  res.json({ ok: true })
}))

export default router
