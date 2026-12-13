import { HAZARD_TYPES, STATUSES } from '../../config/constants.js'

// Search box and drop-downs. Props: filters, onChange(newFilters), showOwner.
export default function IncidentFilters({ filters, onChange, showOwner }) {
  const set = (key) => (e) => onChange({ ...filters, [key]: e.target.value })
  return (
    <div className="filter-bar">
      <input type="text" placeholder="Search reference, place, or description" value={filters.search} onChange={set('search')} aria-label="Search incidents" />
      <select value={filters.status} onChange={set('status')} aria-label="Filter by status">
        <option value="All">All statuses</option>
        {STATUSES.map((s) => <option key={s}>{s}</option>)}
      </select>
      <select value={filters.type} onChange={set('type')} aria-label="Filter by type">
        <option value="All">All hazard types</option>
        {HAZARD_TYPES.map((t) => <option key={t}>{t}</option>)}
      </select>
      {showOwner && (
        <select value={filters.owner} onChange={set('owner')} aria-label="Filter by reporter">
          <option value="All">All reports</option>
          <option value="Mine">Reported by me</option>
        </select>
      )}
    </div>
  )
}