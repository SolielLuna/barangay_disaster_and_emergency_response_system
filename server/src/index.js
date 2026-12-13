import './config/db.js' // loads the .env file first
import app from './app.js'
import { loadPermissions } from './middleware/auth.js'
import { loadBarangay } from './services/boundary.js'
import { startSimulation } from './services/simulation.js'

const port = Number(process.env.PORT || 4000)

try {
  await loadPermissions()
  await loadBarangay()
} catch (err) {
  console.error('Could not start:', err.message)
  console.error('Check that MySQL is running, database/schema.sql was run, and server/.env is correct.')
  process.exit(1)
}

startSimulation()
app.listen(port, () => console.log(`BDRS server running at http://localhost:${port}`))