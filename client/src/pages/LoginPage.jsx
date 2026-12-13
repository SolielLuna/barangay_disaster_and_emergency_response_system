import { useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { LogIn } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { useBarangay } from '../context/BarangayContext.jsx'
import FormField from '../components/common/FormField.jsx'
import PasswordInput from '../components/common/PasswordInput.jsx'

// Demo accounts for the presentation (the password is the same for all).
const DEMO_ACCOUNTS = [
  { role: 'Resident', email: 'resident@cotcot.demo' },
  { role: 'Responder', email: 'responder@cotcot.demo' },
  { role: 'Officer', email: 'officer@cotcot.demo' },
  { role: 'Admin', email: 'admin@cotcot.demo' },
]

export default function LoginPage() {
  const { user, login } = useAuth()
  const { label } = useBarangay()
  const location = useLocation()
  const registered = location.state?.registered
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [success, setSuccess] = useState(false)
  // While true, the page stays here so the success message can be seen before the redirect.
  const holding = useRef(false)

  if (user && !holding.current) return <Navigate to={location.state?.from || '/'} replace />

  const submit = async (e) => {
    e.preventDefault()
    if (!email.trim() || !password) return setError('Enter your email and password.')
    setError('')
    setBusy(true)
    holding.current = true
    const r = await login(email, password)
    if (!r.ok) {
      holding.current = false
      setError(r.error)
      setBusy(false)
      return
    }
    setBusy(false)
    setSuccess(true)
    setTimeout(() => {
      holding.current = false
      setSuccess(false) // re-renders, and the redirect to the dashboard happens now
    }, 1500)
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="login-brand">
          <img className="login-seal" src="/images/bdrs-logo.svg" alt="Official seal of Barangay Cotcot" />
          <div>
            <strong>Barangay Disaster Rescue System</strong>
            <span>{label}</span>
          </div>
        </div>

        <form onSubmit={submit} className="stack" style={{ gap: 14 }} noValidate>
          <FormField label="Email" htmlFor="email">
            <input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
          </FormField>
          <FormField label="Password" htmlFor="pw" error={error}>
            <PasswordInput id="pw" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </FormField>
          {registered && !success && <div className="form-success" role="status">Account created! Please sign in.</div>}
          {success && <div className="form-success" role="status">Signed in! Redirecting...</div>}
          <button className="btn" type="submit" disabled={busy || success}>
            <LogIn size={18} /> {busy ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="note" style={{ margin: 0, textAlign: 'center' }}>
          New resident? <Link to="/register"><u>Create an account</u></Link>
        </p>
      </div>
    </div>
  )
}