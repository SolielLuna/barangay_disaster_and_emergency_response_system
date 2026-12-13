import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Lock, LogIn, Mail, User, UserPlus } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { useBarangay } from '../context/BarangayContext.jsx'
import RescuerCharacter from '../components/auth/RescuerCharacter.jsx'
import DisasterBackdrop from '../components/auth/DisasterBackdrop.jsx'
import '../styles/auth-glass.css'

// ---- Intro story (rescuer brings the form) ----------------------------------
// [milliseconds from page load, phase]
//   in -> walks in, talk -> "Hold on!...", out -> walks off, back -> returns pulling the form, done -> "Here's your form!"
const TIMELINE = [
  [60, 'in'],
  [2500, 'talk'],
  [5200, 'out'],
  [7000, 'back'],
  [9700, 'done'],
]

//

const CHAR_POSITION = { start: 'at-left', in: 'at-mid', talk: 'at-mid', out: 'at-right', back: 'at-home', done: 'at-home' }

function useRescueIntro(play) {
  // People who prefer reduced motion (and the Sign Up page) get the final scene right away.
  const [skipAll] = useState(
    () => !play || (typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
  )
  const [phase, setPhase] = useState(skipAll ? 'done' : 'start')
  const [skipped, setSkipped] = useState(false)
  const timers = useRef([])

  useEffect(() => {
    if (skipAll) return undefined
    timers.current = TIMELINE.map(([ms, p]) => setTimeout(() => setPhase(p), ms))
    return () => timers.current.forEach(clearTimeout)
  }, [skipAll])

  const skip = () => {
    timers.current.forEach(clearTimeout)
    setSkipped(true)
    setPhase('done')
  }
  return { phase, skipped, skip }
}

// ---- One input with an icon (and an eye button for passwords) ---------------
function GlassField({ id, label, icon: Icon, error, type = 'text', ...rest }) {
  const [show, setShow] = useState(false)
  const isPassword = type === 'password'
  return (
    <div className={`ag-field${error ? ' ag-field--bad' : ''}`}>
      <label htmlFor={id} className="ag-sr">{label}</label>
      <div className="ag-input">
        <Icon size={16} className="ag-icon" aria-hidden="true" />
        <input id={id} type={isPassword && show ? 'text' : type} placeholder={label} aria-invalid={!!error} {...rest} />
        {isPassword && (
          <button
            type="button"
            className="ag-eye"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? 'Hide password' : 'Show password'}
          >
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </div>
      {error && <span className="ag-err" role="alert">{error}</span>}
    </div>
  )
}

// Login and Sign Up live in ONE card, so switching between them can animate (the panels swap sides).
// Both /login and /register show this page.
export default function AuthPage() {
  const { user, login, register } = useAuth()
  const { label } = useBarangay()
  const location = useLocation()
  const navigate = useNavigate()
  const pathMode = location.pathname === '/register' ? 'register' : 'login'
  const [mode, setMode] = useState(pathMode)
  useEffect(() => setMode(pathMode), [pathMode]) // browser back/forward, or redirect after sign up

  // Login form
  const registered = location.state?.registered
  const [email, setEmail] = useState(location.state?.email || '')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [success, setSuccess] = useState(false)
  // While true, the page stays here so the success message can be seen before the redirect.
  const holding = useRef(false)

  // Sign Up form (residents create their own account; the server always makes it a Resident account)
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [regBusy, setRegBusy] = useState(false)

  const { phase, skipped, skip } = useRescueIntro(pathMode === 'login')

  if (user && !holding.current) return <Navigate to={location.state?.from || '/'} replace />

  const switchTo = (next) => {
    setMode(next)
    navigate(next === 'register' ? '/register' : '/login', { replace: true })
  }

  const submitLogin = async (e) => {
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

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const submitRegister = async (e) => {
    e.preventDefault()
    const found = {}
    if (form.name.trim().length < 3) found.name = 'Enter your full name (at least 3 characters).'
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) found.email = 'Enter a valid email address.'
    if (form.password.length < 6) found.password = 'The password must be at least 6 characters.'
    if (form.confirm !== form.password) found.confirm = 'The passwords do not match.'
    setErrors(found)
    setServerError('')
    if (Object.keys(found).length) return

    setRegBusy(true)
    const r = await register(form.name.trim(), form.email.trim(), form.password)
    if (!r.ok) {
      setServerError(r.error)
      setRegBusy(false)
      return
    }
    // Account created: go back to Sign in (not the dashboard).
    setRegBusy(false)
    setForm({ name: '', email: '', password: '', confirm: '' })
    navigate('/login', { replace: true, state: { registered: true, email: form.email.trim() } })
  }

  const walking = phase === 'in' || phase === 'out' || phase === 'back'
  const waving = phase === 'talk' || phase === 'done'
  const cardIn = phase === 'back' || phase === 'done'
  const isLogin = mode === 'login'

  return (
    <div className="login-wrap">
      <DisasterBackdrop />

      <div className={`rescue-scene rescue-scene--wide${skipped ? ' rs-instant' : ''}`}>
        <div className={`rescuer ${CHAR_POSITION[phase]}`} aria-hidden="true">
          <div className={`rs-bubble${phase === 'talk' ? ' show' : ''}`}>
            Hold on! Let me grab the login form for you! 👋
          </div>
          <div className={`rs-bubble${phase === 'done' ? ' show' : ''}`}>Here’s your form! 👉</div>
          <RescuerCharacter walking={walking} waving={waving} facingLeft={phase === 'back'} />
        </div>

        <div className={`ag-card ag-card--${mode} rescue-card ${cardIn ? 'card-in' : 'card-away'}`}>
          {/* Welcome panel: slides from side to side */}
          <aside className="ag-welcome">
            <div className="ag-brand">
              <img src="/images/bdrs-logo.svg" alt="Official seal of Barangay Sabang" />
              <div>
                <strong>Barangay Disaster Rescue System</strong>
                <span>{label}</span>
              </div>
            </div>
            <div className={`ag-wtext${!isLogin ? ' is-active' : ''}`}>
              <h2>HELLO, RESIDENT!</h2>
              <p>Create an account to report hazards, find evacuation centers and receive emergency alerts.</p>
            </div>
            <div className={`ag-wtext${isLogin ? ' is-active' : ''}`}>
              <h2>WELCOME BACK!</h2>
              <p>Sign in to report incidents, track responders and stay safe with your barangay.</p>
            </div>
          </aside>

          <div className="ag-forms">
            {/* LOGIN */}
            <form className={`ag-form${isLogin ? ' is-active' : ''}`} onSubmit={submitLogin} noValidate>
              <h3>Login</h3>
              <GlassField id="email" label="Email" icon={Mail} type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
              <GlassField id="pw" label="Password" icon={Lock} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={error} />
              {registered && !success && <div className="ag-ok" role="status">Account created! Please sign in.</div>}
              {success && <div className="ag-ok" role="status">Signed in! Redirecting...</div>}
              <button className="ag-btn" type="submit" disabled={busy || success}>
                <LogIn size={18} /> {busy ? 'Signing in...' : 'Login'}
              </button>
              <p className="ag-switch">
                Don’t have an account? <button type="button" className="ag-link" onClick={() => switchTo('register')}>Sign Up</button>
              </p>
            </form>

            {/* SIGN UP */}
            <form className={`ag-form${!isLogin ? ' is-active' : ''}`} onSubmit={submitRegister} noValidate>
              <h3>Sign Up</h3>
              <GlassField id="reg-name" label="Full name" icon={User} autoComplete="name" value={form.name} onChange={set('name')} error={errors.name} />
              <GlassField id="reg-email" label="Email" icon={Mail} type="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} />
              <GlassField id="reg-password" label="Password (at least 6 characters)" icon={Lock} type="password" autoComplete="new-password" value={form.password} onChange={set('password')} error={errors.password} />
              <GlassField id="reg-confirm" label="Confirm password" icon={Lock} type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
              {serverError && <div className="ag-bad" role="alert">{serverError}</div>}
              <button className="ag-btn" type="submit" disabled={regBusy}>
                <UserPlus size={18} /> {regBusy ? 'Creating account...' : 'Sign Up'}
              </button>
              <p className="ag-switch">
                Already have an account? <button type="button" className="ag-link" onClick={() => switchTo('login')}>Login</button>
              </p>
            </form>
          </div>
        </div>
      </div>

      {phase !== 'done' && (
        <button type="button" className="rs-skip" onClick={skip}>Skip intro</button>
      )}
    </div>
  )
}