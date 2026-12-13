import { Pencil, Trash2 } from 'lucide-react'
import { shelterStatus } from '../../config/constants.js'

// One evacuation center with its capacity bar.
// Props: shelter, canManage, onOccupancy(number), onEdit(), onDelete().
export default function ShelterCard({ shelter: s, canManage, onOccupancy, onEdit, onDelete }) {
  const st = shelterStatus(s)
  return (
    <section className="card shelter-card">
      <div className="shelters__row">
        <h4>{s.name}</h4>
        <span className={`badge badge--${st.tone}`}>{st.label}</span>
      </div>
      <small>{s.address}</small>
      <div className="bar"><div className={`bar__fill bar__fill--${st.tone}`} style={{ width: `${st.pct}%` }} /></div>
      <small>{s.occupancy} of {s.capacity} occupied ({st.pct}%) · {s.capacity - s.occupancy} spaces left</small>

      {canManage && (
        <>
          <div className="stepper">
            {[-10, -1, 1, 10].map((d) => (
              <button key={d} type="button" onClick={() => onOccupancy(s.occupancy + d)}>{d > 0 ? `+${d}` : d}</button>
            ))}
            <input
              key={s.occupancy}
              type="number"
              min="0"
              max={s.capacity}
              defaultValue={s.occupancy}
              aria-label={`Occupancy of ${s.name}`}
              onBlur={(e) => Number(e.target.value) !== s.occupancy && onOccupancy(Number(e.target.value))}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            />
          </div>
          <div className="row">
            <button className="btn btn--sm btn--ghost" style={{ width: 'auto' }} onClick={onEdit}><Pencil size={16} /> Edit</button>
            <button className="btn btn--sm btn--danger-ghost" style={{ width: 'auto' }} onClick={onDelete}><Trash2 size={16} /> Delete</button>
          </div>
        </>
      )}
    </section>
  )
}