import { Link } from 'react-router-dom'
import { ChevronDown, ChevronUp, MapPin, Radio, Pencil, Trash2 } from 'lucide-react'
import { StatusBadge, UrgencyBadge } from '../common/Badges.jsx'
import { placeLabel } from '../../utils/format.js'
import { timeAgo, formatDate } from '../../utils/time.js'

// One incident in the list. It can open to show details.
// Props: incident, isMine, expanded, onToggle, canEdit, canDelete, onDelete.
export default function IncidentCard({ incident: i, isMine, expanded, onToggle, canEdit, canDelete, onDelete }) {
  return (
    <article className="inc">
      <button className="inc__head" onClick={onToggle} aria-expanded={expanded}>
        <div className="inc__main">
          <strong>
            {i.type} <span className="mono">{i.ref}</span> {isMine && <span className="mine-tag">Mine</span>}
          </strong>
          <small>{placeLabel(i)} · {timeAgo(i.createdAt)}</small>
        </div>
        <UrgencyBadge urgency={i.urgency} />
        <StatusBadge status={i.status} />
        {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>

      {expanded && (
        <div className="inc__body">
          <dl>
            <dt>Description</dt><dd>{i.description}</dd>
            <dt>Reported</dt><dd>{formatDate(i.createdAt)}</dd>
            <dt>Location</dt><dd>{placeLabel(i)} ({i.lat.toFixed(4)}, {i.lng.toFixed(4)})</dd>
          </dl>
          {i.photo && <img src={i.photo} alt="Incident" className="photo-preview" />}
          <div className="row">
            <Link to={`/map?focus=${i.ref}`} className="btn btn--sm" style={{ width: 'auto' }}><MapPin size={16} /> View on map</Link>
            <Link to={`/tracking?ref=${i.ref}`} className="btn btn--sm btn--ghost" style={{ width: 'auto' }}><Radio size={16} /> Track status</Link>
            {canEdit && (
              <Link to={`/incidents/${i.ref}/edit`} className="btn btn--sm btn--ghost" style={{ width: 'auto' }}><Pencil size={16} /> Edit</Link>
            )}
            {canDelete && (
              <button className="btn btn--sm btn--danger-ghost" style={{ width: 'auto' }} onClick={() => onDelete(i)}><Trash2 size={16} /> Delete</button>
            )}
          </div>
        </div>
      )}
    </article>
  )
}