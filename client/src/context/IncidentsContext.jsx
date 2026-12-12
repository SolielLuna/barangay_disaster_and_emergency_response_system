import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { useAuth } from './AuthContext.jsx'

// Incidents and responders come from the server (MySQL). The server also runs the SIMULATED
// responder movement along real road routes; this file asks for fresh data every 2 seconds.
const POLL_MS = 2000
const IncidentsContext = createContext(null)

export function IncidentsProvider({ children }) {
  const { user } = useAuth()
  const [incidents, setIncidents] = useState([])
  const [responders, setResponders] = useState([])
  const [speed, setSpeed] = useState(1)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    try {
      const [i, r, s] = await Promise.all([api.get('/api/incidents'), api.get('/api/responders'), api.get('/api/simulation')])
      setIncidents(i)
      setResponders(r)
      setSpeed(s.speed)
      setError('')
      setLoaded(true)
    } catch (err) {
      setError(err.message)
    }
  }, [])

  const userId = user?.id
  useEffect(() => {
    if (!userId) {
      setIncidents([])
      setResponders([])
      setLoaded(false)
      return undefined
    }
    refresh()
    const timer = setInterval(refresh, POLL_MS)
    return () => clearInterval(timer)
  }, [userId, refresh])

  // Runs a status action, then reloads. Problems show in the red bar at the top of the page.
  const act = async (fn) => {
    try {
      await fn()
      setError('')
    } catch (err) {
      setError(err.message)
    }
    await refresh()
  }

  // Create, edit, and delete throw on a server error so the form or dialog can show the message.
  const addIncident = async (data) => {
    const created = await api.post('/api/incidents', data)
    await refresh()
    return created
  }
  const updateIncident = async (ref, data) => {
    const updated = await api.put(`/api/incidents/${ref}`, data)
    await refresh()
    return updated
  }
  const deleteIncident = async (ref) => {
    await api.del(`/api/incidents/${ref}`)
    await refresh()
  }

  const verifyIncident = (ref) => act(() => api.post(`/api/incidents/${ref}/verify`))
  const assignResponder = (ref, responderId) => act(() => api.post(`/api/incidents/${ref}/assign`, { responderId }))
  // The assigned responder makes these four confirmations, in this order.
  const acceptAssignment = (ref) => act(() => api.post(`/api/incidents/${ref}/accept`))
  const declineAssignment = (ref) => act(() => api.post(`/api/incidents/${ref}/decline`))
  const startEnRoute = (ref) => act(() => api.post(`/api/incidents/${ref}/dispatch`))
  const confirmArrival = (ref) => act(() => api.post(`/api/incidents/${ref}/on-scene`))
  const confirmResolved = (ref) => act(() => api.post(`/api/incidents/${ref}/resolve`))
  const setAvailability = (id, available) => act(() => api.patch(`/api/responders/${id}/availability`, { available }))
  const changeSpeed = (s) => act(() => api.put('/api/simulation', { speed: s }))

  return (
    <IncidentsContext.Provider
      value={{
        incidents, responders, speed, loaded, error, setSpeed: changeSpeed,
        addIncident, updateIncident, deleteIncident,
        verifyIncident, assignResponder, acceptAssignment, declineAssignment, startEnRoute, confirmArrival, confirmResolved, setAvailability,
      }}
    >
      {children}
    </IncidentsContext.Provider>
  )
}

export function useIncidents() {
  const ctx = useContext(IncidentsContext)
  if (!ctx) throw new Error('useIncidents must be used inside IncidentsProvider')
  return ctx
}