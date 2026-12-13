import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { useAuth } from './AuthContext.jsx'

// Evacuation centers from the server (MySQL), refreshed every 8 seconds.
const POLL_MS = 8000
const SheltersContext = createContext(null)

export function SheltersProvider({ children }) {
  const { user } = useAuth()
  const [shelters, setShelters] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    try {
      setShelters(await api.get('/api/shelters'))
      setError('')
      setLoaded(true)
    } catch (err) {
      setError(err.message)
    }
  }, [])

  const userId = user?.id
  useEffect(() => {
    if (!userId) {
      setShelters([])
      setLoaded(false)
      return undefined
    }
    refresh()
    const timer = setInterval(refresh, POLL_MS)
    return () => clearInterval(timer)
  }, [userId, refresh])

  // These throw on a server error so the form can show the message.
  const addShelter = async (data) => {
    await api.post('/api/shelters', data)
    await refresh()
  }
  const updateShelter = async (id, patch) => {
    await api.put(`/api/shelters/${id}`, patch)
    await refresh()
  }
  const removeShelter = async (id) => {
    await api.del(`/api/shelters/${id}`)
    await refresh()
  }

  return (
    <SheltersContext.Provider value={{ shelters, loaded, error, addShelter, updateShelter, removeShelter }}>
      {children}
    </SheltersContext.Provider>
  )
}

export function useShelters() {
  const ctx = useContext(SheltersContext)
  if (!ctx) throw new Error('useShelters must be used inside SheltersProvider')
  return ctx
}