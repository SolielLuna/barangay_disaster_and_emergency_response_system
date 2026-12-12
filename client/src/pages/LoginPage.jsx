import { useState } from 'react'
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
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={location.state?.from || '/'} replace />

  const submit = async (e) => {
    e.preventDefault()
    if (!email.trim() || !password) return setError('Enter your email and password.')
    setBusy(true)
    const r = await login(email, password)
    if (!r.ok) {
      setError(r.error)
      setBusy(false)
    }
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="login-brand">
          <img className="login-seal" src="/images/image.jpg" alt="Official seal of Barangay Cotcot" />
          <div>
            <strong>BDRS</strong>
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
          <button className="btn" type="submit" disabled={busy}><LogIn size={18} /> {busy ? 'Signing in...' : 'Sign in'}</button>
        </form>

        <p className="note" style={{ margin: 0, textAlign: 'center' }}>
          New resident? <Link to="/register">Create an account</Link>
        </p>

  
      </div>
    </div>
  )
}