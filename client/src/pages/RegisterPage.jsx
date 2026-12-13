import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { UserPlus } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { useBarangay } from '../context/BarangayContext.jsx'
import FormField from '../components/common/FormField.jsx'
import PasswordInput from '../components/common/PasswordInput.jsx'

// Residents create their own account here. The server always makes it a Resident account.
export default function RegisterPage() {
  const { user, register } = useAuth()
  const { label } = useBarangay()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to="/" replace />

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    const found = {}
    if (form.name.trim().length < 3) found.name = 'Enter your full name (at least 3 characters).'
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) found.email = 'Enter a valid email address.'
    if (form.password.length < 6) found.password = 'The password must be at least 6 characters.'
    if (form.confirm !== form.password) found.confirm = 'The passwords do not match.'
    setErrors(found)
    setServerError('')
    if (Object.keys(found).length) return

    setBusy(true)
    const r = await register(form.name.trim(), form.email.trim(), form.password)
    if (!r.ok) {
      setServerError(r.error)
      setBusy(false)
      return
    }
    // Account created: go back to Sign in (not the dashboard).
    navigate('/login', { replace: true, state: { registered: true, email: form.email.trim() } })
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

        <h2 style={{ color: 'var(--navy)', fontSize: 20 }}>Create a resident account</h2>

        <form onSubmit={submit} className="stack" style={{ gap: 14 }} noValidate>
          <FormField label="Full name" htmlFor="reg-name" error={errors.name}>
            <input id="reg-name" type="text" autoComplete="name" value={form.name} onChange={set('name')} />
          </FormField>
          <FormField label="Email" htmlFor="reg-email" error={errors.email}>
            <input id="reg-email" type="email" autoComplete="email" value={form.email} onChange={set('email')} />
          </FormField>
          <FormField label="Password" htmlFor="reg-password" error={errors.password} hint="At least 6 characters.">
            <PasswordInput id="reg-password" autoComplete="new-password" value={form.password} onChange={set('password')} />
          </FormField>
          <FormField label="Confirm password" htmlFor="reg-confirm" error={errors.confirm}>
            <PasswordInput id="reg-confirm" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
          </FormField>
          {serverError && <div className="form-error" role="alert">{serverError}</div>}
          <button className="btn" type="submit" disabled={busy}><UserPlus size={18} /> {busy ? 'Creating account...' : 'Create account'}</button>
        </form>

        <p className="note" style={{ margin: 0, textAlign: 'center' }}>
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  )
}