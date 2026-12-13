import { Navigate, Outlet, useLocation, Link } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { ROLE_LABELS } from '../../config/constants.js'

// Sends signed-out visitors to the login page.
export function RequireAuth() {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <p style={{ padding: 24 }}>Loading...</p>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}

// Shows a message instead of the page when the role lacks the permission.
export function RequirePermission({ perm, children }) {
  const { user, can } = useAuth()
  if (!can(perm)) {
    return (
      <div className="card empty">
        <Lock size={36} />
        <h1>Access denied</h1>
        <p>Your role ({ROLE_LABELS[user.role]}) cannot open this page.</p>
        <Link to="/" className="btn">Back to dashboard</Link>
      </div>
    )
  }
  return children
}