import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, Map, TriangleAlert, ClipboardList, Radio, Megaphone, Users,
  Menu, X, BookOpen, LogOut, Home, Layers,
} from 'lucide-react'
import { NAV_ITEMS, ROLE_LABELS, INTRO_FLAG } from '../../config/constants.js'
import DashboardIntro from './DashboardIntro.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { useBarangay } from '../../context/BarangayContext.jsx'
import { useAlerts } from '../../context/AlertsContext.jsx'
import { useIncidents } from '../../context/IncidentsContext.jsx'
import { useShelters } from '../../context/SheltersContext.jsx'

const icons = { LayoutDashboard, Map, TriangleAlert, ClipboardList, Radio, Megaphone, Users, BookOpen, Home, Layers }

// Play the opening animation only right after a login (and not for people who prefer less motion).
const introWanted = () => {
  try {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false
    return sessionStorage.getItem(INTRO_FLAG) === '1'
  } catch { return false }
}

// The frame around every page: sidebar, top bar, and the red bar for server problems.
export default function Layout() {
  const [open, setOpen] = useState(false)
  const logoRef = useRef(null)
  const [intro, setIntro] = useState(() => (introWanted() ? 'run' : 'off')) // run -> reveal -> off
  useEffect(() => { try { sessionStorage.removeItem(INTRO_FLAG) } catch { /* ignore */ } }, [])
  const location = useLocation()
  const { user, can, logout } = useAuth()
  const { label } = useBarangay()
  const { alert, levelInfo, error: alertError } = useAlerts()
  const { error: incidentError } = useIncidents()
  const { error: shelterError } = useShelters()

  const apiError = incidentError || alertError || shelterError
  const level = levelInfo(alert.level)
  const menu = NAV_ITEMS.filter((n) => !n.perm || can(n.perm))
  const current = NAV_ITEMS.find((n) => n.to === location.pathname)
  const initials = user.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()

  return (
    <div className={`app${intro !== 'off' ? ' app--intro' : ''}${intro === 'reveal' ? ' app--reveal' : ''}`}>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}

      <aside className={`sidebar ${open ? 'sidebar--open' : ''}`}>
        <div className="brand">
          <img ref={logoRef} className="brand__logo" src="/images/bdrs-logo.svg" alt="Official seal of Barangay Cotcot" />
          <div>
            <strong>BDRS</strong>
            <span>{label}</span>
          </div>
          <button className="icon-btn sidebar__close" onClick={() => setOpen(false)} aria-label="Close menu">
            <X size={20} />
          </button>
        </div>

        <nav className="nav">
          {menu.map((item) => {
            const Icon = icons[item.icon]
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => `nav__link ${isActive ? 'nav__link--active' : ''}`}
                onClick={() => setOpen(false)}
              >
                <Icon size={19} />
                {item.label}
              </NavLink>
            )
          })}
        </nav>

        <div className="sidebar__foot">
          <div className="who">
            <strong>{user.name}</strong>
            <span className={`role role--${user.role}`}>{ROLE_LABELS[user.role]}</span>
          </div>
          <button className="btn btn--sm btn--ghost" onClick={logout}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu size={22} />
          </button>
          <h2 className="topbar__title">{current ? current.label : 'BDRS'}</h2>
          <span className="level-chip" style={{ background: level.color }}>Alert: {alert.level}</span>
          <div className="avatar" title={`${user.name} (${ROLE_LABELS[user.role]})`}>{initials}</div>
        </header>

        <main className="content">
          {apiError && <div className="api-error" role="alert">{apiError}</div>}
          <Outlet />
        </main>
      </div>

      {intro !== 'off' && (
        <DashboardIntro
          logoSrc="/images/bdrs-logo.svg"
          title="Barangay Disaster Rescue System"
          subtitle={label}
          targetRef={logoRef}
          onReveal={() => setIntro('reveal')}
          onDone={() => setIntro('off')}
        />
      )}
    </div>
  )
}