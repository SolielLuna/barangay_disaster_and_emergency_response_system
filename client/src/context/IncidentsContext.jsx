import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { api } from '../api/client.js'
import { useAuth } from './AuthContext.jsx'

// Incidents and responders come from the server (MySQL). The server also runs the SIMULATED
// responder movement along real road routes, for responders who are not sharing GPS. A responder who
// turns on "Share live location" sends real GPS from the device instead. This file asks for fresh data every 2 seconds.
const POLL_MS = 2000
const IncidentsContext = createContext(null)

export function IncidentsProvider({ children }) {
  const { user } = useAuth()
  const [incidents, setIncidents] = useState([])
  const [responders, setResponders] = useState([])
  const [speed, setSpeed] = useState(1)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')

  // LIVE GPS (responders only): while sharing is on, the browser's position is sent to the server every 3 seconds.
  const responderId = user?.responderId
  const [sharing, setSharingState] = useState(false)
  const [gps, setGps] = useState({ accuracy: null, sentAt: null, error: '' })
  const lastFix = useRef(null)
  const shareKey = responderId ? `bdrs.share.${responderId}` : null

  useEffect(() => {
    let on = false
    try { on = !!shareKey && localStorage.getItem(shareKey) === '1' } catch { /* ignore */ }
    setSharingState(on)
  }, [shareKey])

  const setSharing = (on) => {
    setSharingState(on)
    try { if (shareKey) localStorage.setItem(shareKey, on ? '1' : '0') } catch { /* ignore */ }
    if (!on && responderId) api.del(`/api/responders/${responderId}/location`).catch(() => {})
    if (!on) setGps({ accuracy: null, sentAt: null, error: '' })
  }

  const sendFix = useCallback(async (fix) => {
    await api.put(`/api/responders/${responderId}/location`, fix)
  }, [responderId])

  useEffect(() => {
    if (!sharing || !responderId) return undefined
    if (!navigator.geolocation || !window.isSecureContext) {
      setGps({ accuracy: null, sentAt: null, error: 'Live GPS needs a secure page (HTTPS or localhost) and a device with location.' })
      return undefined
    }
    lastFix.current = null
    const watch = navigator.geolocation.watchPosition(
      (pos) => { lastFix.current = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy } },
      (err) => setGps((g) => ({ ...g, error: err.code === 1 ? 'Location permission was denied. Allow it in the browser.' : 'Could not read the device location.' })),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 }
    )
    // Send the latest fix every 3 seconds, even when the responder is standing still.
    const timer = setInterval(async () => {
      const fix = lastFix.current
      if (!fix) return
      try {
        await sendFix(fix)
        setGps({ accuracy: Math.round(fix.accuracy), sentAt: Date.now(), error: '' })
      } catch (err) {
        setGps((g) => ({ ...g, error: err.message }))
      }
    }, 3000)
    return () => {
      navigator.geolocation.clearWatch(watch)
      clearInterval(timer)
    }
  }, [sharing, responderId, sendFix])

  // One fresh position right before the trip starts, so the road route begins where the responder really is.
  const shareNow = () => new Promise((resolve) => {
    if (!sharing || !responderId || !navigator.geolocation) return resolve()
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try { await sendFix({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }) } catch { /* the trip still starts */ }
        resolve()
      },
      () => resolve(),
      { enableHighAccuracy: true, timeout: 8000 }
    )
  })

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
  const startEnRoute = (ref) => act(async () => { await shareNow(); await api.post(`/api/incidents/${ref}/dispatch`) })
  const confirmArrival = (ref) => act(() => api.post(`/api/incidents/${ref}/on-scene`))
  const confirmResolved = (ref) => act(() => api.post(`/api/incidents/${ref}/resolve`))
  const setAvailability = (id, available) => act(() => api.patch(`/api/responders/${id}/availability`, { available }))
  const changeSpeed = (s) => act(() => api.put('/api/simulation', { speed: s }))

  return (
    <IncidentsContext.Provider
      value={{
        incidents, responders, speed, loaded, error, setSpeed: changeSpeed, sharing, setSharing, gps,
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