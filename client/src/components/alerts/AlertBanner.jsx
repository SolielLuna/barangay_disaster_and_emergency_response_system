import { useAlerts } from '../../context/AlertsContext.jsx'
import { formatDate } from '../../utils/time.js'

// The large "current alert level" banner (dashboard and Alerts page).
export default function AlertBanner() {
  const { alert, levelInfo } = useAlerts()
  const level = levelInfo(alert.level)
  return (
    <section
      className={`alert-hero ${alert.level === 'RED' ? 'alert-hero--red' : ''}`}
      style={{ background: level.color }}
      role="status"
    >
      <div>
        <p className="alert-hero__small">Current alert level</p>
        <h1>{alert.level}: {level.title}</h1>
        {alert.note && <p>{alert.note}</p>}
        <p className="alert-hero__action">{level.action}</p>
      </div>
      <div className="alert-hero__meta">
        <span>Issued {formatDate(alert.issuedAt)}</span>
        <span>{alert.issuedBy}</span>
      </div>
    </section>
  )
}