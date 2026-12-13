import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { useAuth } from './AuthContext.jsx'

// The alert level, its definitions, and the broadcasts. Refreshed every 5 seconds.
const POLL_MS = 5000
const AlertsContext = createContext(null)

const FALLBACK = { title: '', action: '', color: '#64748b' }

export function AlertsProvider({ children }) {
  const { user } = useAuth()
  const [alert, setAlert] = useState({ level: 'GREEN', note: '', issuedAt: new Date().toISOString(), issuedBy: '' })
  const [levels, setLevels] = useState([])
  const [broadcasts, setBroadcasts] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    try {
      const [a, b, l] = await Promise.all([api.get('/api/alert'), api.get('/api/broadcasts'), api.get('/api/alert-levels')])
      setAlert(a)
      setBroadcasts(b)
      setLevels(l)
      setError('')
      setLoaded(true)
    } catch (err) {
      setError(err.message)
    }
  }, [])

  const userId = user?.id
  useEffect(() => {
    if (!userId) return undefined
    refresh()
    const timer = setInterval(refresh, POLL_MS)
    return () => clearInterval(timer)
  }, [userId, refresh])

  // Title, action, and color for an alert level code.
  const levelInfo = (code) => levels.find((l) => l.code === code) || { code, ...FALLBACK }

  // These throw on a server error so the page can show the message.
  const setAlertLevel = async ({ level, note }) => {
    await api.post('/api/alert', { level, note })
    await refresh()
  }
  const publishBroadcast = async ({ title, message, level }) => {
    await api.post('/api/broadcasts', { title, message, level })
    await refresh()
  }
  const deleteBroadcast = async (id) => {
    await api.del(`/api/broadcasts/${id}`)
    await refresh()
  }

  return (
    <AlertsContext.Provider value={{ alert, levels, levelInfo, broadcasts, loaded, error, setAlertLevel, publishBroadcast, deleteBroadcast }}>
      {children}
    </AlertsContext.Provider>
  )
}

export function useAlerts() {
  const ctx = useContext(AlertsContext)
  if (!ctx) throw new Error('useAlerts must be used inside AlertsProvider')
  return ctx
}