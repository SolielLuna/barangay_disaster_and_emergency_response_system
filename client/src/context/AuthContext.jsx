import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, getToken, setToken, setUnauthorizedHandler } from '../api/client.js'
import { INTRO_FLAG } from '../config/constants.js'

// Sign-in is checked by the server. The server also sends the list of permissions of the
// signed-in user, so menus and buttons match what the server will actually allow.
const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(!!getToken())
  const [accounts, setAccounts] = useState([])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setToken(null)
      setUser(null)
    })
  }, [])

  // On page load, check whether the saved token is still valid.
  useEffect(() => {
    if (!getToken()) return
    api.get('/api/auth/me')
      .then(setUser)
      .catch(() => setToken(null))
      .finally(() => setLoading(false))
  }, [])

  const can = useCallback((key) => !!user?.permissions?.includes(key), [user])

  const loadAccounts = useCallback(async () => {
    try {
      setAccounts(await api.get('/api/users'))
    } catch { /* the Users page shows its own errors */ }
  }, [])

  const canManageUsers = !!user?.permissions?.includes('manageUsers')
  useEffect(() => {
    if (canManageUsers) loadAccounts()
    else setAccounts([])
  }, [canManageUsers, loadAccounts])

  const login = async (email, password) => {
    try {
      const data = await api.post('/api/auth/login', { email, password })
      setToken(data.token)
      setUser(data.user)
      try { sessionStorage.setItem(INTRO_FLAG, '1') } catch { /* private mode: no intro, no problem */ }
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err.message }
    }
  }

  // Creates a Resident account. It does NOT sign in: the person must sign in afterwards.
  const register = async (name, email, password) => {
    try {
      await api.post('/api/auth/register', { name, email, password })
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err.message }
    }
  }

  const logout = () => {
    setToken(null)
    setUser(null)
  }

  const run = async (fn) => {
    try {
      await fn()
      await loadAccounts()
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err.message }
    }
  }

  const addAccount = (form) => run(() => api.post('/api/users', form))
  const updateAccount = (id, patch) => run(() => api.patch(`/api/users/${id}`, patch))
  const removeAccount = (id) => run(() => api.del(`/api/users/${id}`))

  return (
    <AuthContext.Provider value={{ user, loading, can, accounts, login, register, logout, addAccount, updateAccount, removeAccount }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}