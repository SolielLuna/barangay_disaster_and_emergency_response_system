import { Trash2 } from 'lucide-react'
import { useAlerts } from '../../context/AlertsContext.jsx'
import { formatDate } from '../../utils/time.js'

// One announcement. Props: broadcast, onDelete (only given to people allowed to delete).
export default function BroadcastItem({ broadcast, onDelete }) {
  const { levelInfo } = useAlerts()
  const color = levelInfo(broadcast.level).color
  return (
    <li style={{ borderLeftColor: color }}>
      <div className="news__head">
        <strong>{broadcast.title}</strong>
        <span className="news__level" style={{ color }}>{broadcast.level}</span>
      </div>
      <p>{broadcast.message}</p>
      <div className="bc-meta">
        {formatDate(broadcast.createdAt)} · {broadcast.author}
        {onDelete && (
          <button className="bc-del" onClick={() => onDelete(broadcast)}>
            <Trash2 size={13} style={{ verticalAlign: 'text-bottom' }} /> Delete
          </button>
        )}
      </div>
    </li>
  )
}