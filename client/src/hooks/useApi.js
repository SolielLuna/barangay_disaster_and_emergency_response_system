import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client.js'

// Loads data from the server with useEffect and tracks loading and error states.
// Returns { data, loading, error, reload }.
export function useApi(path) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      setData(await api.get(path))
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [path])

  useEffect(() => { load() }, [load])

  return { data, loading, error, reload: load }
}