import { useState } from 'react'
import { Link } from 'react-router-dom'
import IncidentCard from '../components/incidents/IncidentCard.jsx'
import IncidentFilters from '../components/incidents/IncidentFilters.jsx'
import ConfirmDialog from '../components/common/ConfirmDialog.jsx'
import { LoadingState, EmptyState } from '../components/common/States.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useIncidents } from '../context/IncidentsContext.jsx'

// Read, search, edit, and delete reports. The server only sends the reports this role may see.
export default function IncidentsPage() {
  const { user, can } = useAuth()
  const { incidents, loaded, deleteIncident } = useIncidents()
  const [filters, setFilters] = useState({ search: '', status: 'All', type: 'All', owner: 'All' })
  const [openRef, setOpenRef] = useState(null)
  const [toDelete, setToDelete] = useState(null)

  const q = filters.search.trim().toLowerCase()
  const shown = incidents.filter(
    (i) =>
      (filters.status === 'All' || i.status === filters.status) &&
      (filters.type === 'All' || i.type === filters.type) &&
      (filters.owner === 'All' || i.reportedBy === user.id) &&
      (!q || `${i.ref} ${i.place} ${i.description}`.toLowerCase().includes(q))
  )

  const mine = (i) => i.reportedBy === user.id
  const canEdit = (i) =>
    (can('editAnyIncident') && i.status !== 'Resolved') || (mine(i) && can('editOwnReport') && i.status === 'Reported')
  const canDelete = (i) => can('deleteAnyIncident') || (mine(i) && can('deleteOwnReport') && i.status === 'Reported')

  return (
    <div className="stack">
      <section className="card">
        <IncidentFilters filters={filters} onChange={setFilters} showOwner={can('viewAllIncidents')} />

        <div className="inc-list">
          {!loaded && <LoadingState text="Loading incidents..." />}
          {loaded && incidents.length === 0 && (
            <EmptyState title="No incidents yet" text="Reports will appear here.">
              {can('submitReport') && <Link to="/report" className="btn btn--sm" style={{ width: 'auto' }}>Report a hazard</Link>}
            </EmptyState>
          )}
          {loaded && incidents.length > 0 && shown.length === 0 && (
            <EmptyState title="Nothing found" text="No incidents match these filters. Try clearing the search." />
          )}
          {shown.map((i) => (
            <IncidentCard
              key={i.ref}
              incident={i}
              isMine={mine(i)}
              expanded={openRef === i.ref}
              onToggle={() => setOpenRef(openRef === i.ref ? null : i.ref)}
              canEdit={canEdit(i)}
              canDelete={canDelete(i)}
              onDelete={setToDelete}
            />
          ))}
        </div>
      </section>

      {toDelete && (
        <ConfirmDialog
          title="Delete this report?"
          message={`${toDelete.type} report ${toDelete.ref} will be permanently removed. This cannot be undone.`}
          onCancel={() => setToDelete(null)}
          onConfirm={async () => {
            await deleteIncident(toDelete.ref)
            setToDelete(null)
          }}
        />
      )}
    </div>
  )
}