import { createContext, useContext, useEffect, useState } from 'react'
import { api } from '../api/client.js'

// The barangay this system serves (name, center, limits, boundary). Loaded once from the server.
const BarangayContext = createContext(null)

export function BarangayProvider({ children }) {
  const [barangay, setBarangay] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/api/barangay').then(setBarangay).catch((err) => setError(err.message))
  }, [])

  const label = barangay ? `Brgy. ${barangay.name}, ${barangay.municipality}` : 'Loading...'
  return <BarangayContext.Provider value={{ barangay, label, error }}>{children}</BarangayContext.Provider>
}

export function useBarangay() {
  const ctx = useContext(BarangayContext)
  if (!ctx) throw new Error('useBarangay must be used inside BarangayProvider')
  return ctx
}