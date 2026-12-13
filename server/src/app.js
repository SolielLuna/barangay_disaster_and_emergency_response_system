import express from 'express'
import cors from 'cors'
import { pool } from './config/db.js'
import { UPLOAD_DIR } from './utils/http.js'
import { notFound, errorHandler } from './middleware/errors.js'
import authRoutes from './routes/auth.js'
import userRoutes from './routes/users.js'
import permissionRoutes from './routes/permissions.js'
import barangayRoutes from './routes/barangay.js'
import incidentRoutes from './routes/incidents.js'
import responderRoutes from './routes/responders.js'
import shelterRoutes from './routes/shelters.js'
import hazardZoneRoutes from './routes/hazardZones.js'
import alertRoutes from './routes/alerts.js'

const app = express()

app.use(cors({ origin: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()) }))
app.use(express.json({ limit: '6mb' })) // reports can include a photo
app.use('/uploads', express.static(UPLOAD_DIR))

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1')
    res.json({ ok: true })
  } catch {
    res.status(500).json({ ok: false })
  }
})

app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/permissions', permissionRoutes)
app.use('/api', barangayRoutes) // /barangay, /route
app.use('/api/incidents', incidentRoutes)
app.use('/api', responderRoutes) // /responders, /simulation
app.use('/api/shelters', shelterRoutes)
app.use('/api/hazard-zones', hazardZoneRoutes)
app.use('/api', alertRoutes) // /alert, /alert-levels, /broadcasts

app.use(notFound)
app.use(errorHandler)

export default app