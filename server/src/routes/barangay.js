import { Router } from 'express'
import { getBarangay } from '../services/boundary.js'
import { authRequired } from '../middleware/auth.js'
import { getRoute } from '../services/routing.js'
import { asyncHandler, HttpError, validCoords } from '../utils/http.js'

const router = Router()

// GET /api/barangay -> the barangay name, center, limits, and boundary (public, the login page uses it)
router.get('/barangay', (req, res) => res.json(getBarangay()))

// GET /api/route?from=lat,lng&to=lat,lng&mode=foot|car -> a route that follows real roads
router.get('/route', authRequired, asyncHandler(async (req, res) => {
  const parse = (v) => {
    const [lat, lng] = String(v || '').split(',').map(Number)
    return { lat, lng }
  }
  const from = parse(req.query.from)
  const to = parse(req.query.to)
  if (!validCoords(from.lat, from.lng) || !validCoords(to.lat, to.lng)) throw new HttpError(400, 'Send from and to as "lat,lng".')
  const mode = req.query.mode === 'foot' ? 'foot' : 'car'
  res.json(await getRoute(from, to, mode))
}))

export default router