// Small colored labels. Both receive their value as a prop.
export function StatusBadge({ status }) {
  return <span className={`status status--${status.replace(' ', '').toLowerCase()}`}>{status}</span>
}

export function UrgencyBadge({ urgency }) {
  return <span className={`urg urg--${urgency}`}>{urgency}</span>
}