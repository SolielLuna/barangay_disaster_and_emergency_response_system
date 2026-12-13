import { useState } from 'react'
import { Plus } from 'lucide-react'
import ShelterCard from '../components/shelters/ShelterCard.jsx'
import ShelterForm from '../components/shelters/ShelterForm.jsx'
import ConfirmDialog from '../components/common/ConfirmDialog.jsx'
import Modal from '../components/common/Modal.jsx'
import { LoadingState, EmptyState } from '../components/common/States.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useShelters } from '../context/SheltersContext.jsx'
import { shelterStatus } from '../config/constants.js'

export default function SheltersPage() {
  const { can } = useAuth()
  const canManage = can('manageShelters')
  const { shelters, loaded, addShelter, updateShelter, removeShelter } = useShelters()
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState(null) // a shelter, or {} for a new one
  const [toDelete, setToDelete] = useState(null)
  const [error, setError] = useState('')

  const totalCap = shelters.reduce((n, s) => n + s.capacity, 0)
  const totalOcc = shelters.reduce((n, s) => n + s.occupancy, 0)
  const crowded = shelters.filter((s) => shelterStatus(s).label !== 'Available').length
  const q = search.trim().toLowerCase()
  const shown = shelters.filter((s) => !q || `${s.name} ${s.address}`.toLowerCase().includes(q))

  const changeOccupancy = async (s, occupancy) => {
    try {
      await updateShelter(s.id, { occupancy: Math.min(Math.max(0, occupancy), s.capacity) })
      setError('')
    } catch (err) { setError(err.message) }
  }

  const save = async (data) => {
    if (editing.id) await updateShelter(editing.id, data)
    else await addShelter(data)
    setEditing(null)
  }

  if (!loaded) return <LoadingState text="Loading evacuation centers..." />

  return (
    <div className="stack">
      {!canManage && <p className="note" style={{ margin: 0 }}>You can monitor evacuation centers. Only Admins can edit them.</p>}
      {error && <div className="form-error" role="alert">{error}</div>}

      <div className="sum-grid">
        <div className="card"><div className="stat__value">{shelters.length}</div><div className="stat__label">Evacuation centers</div></div>
        <div className="card"><div className="stat__value">{totalOcc} / {totalCap}</div><div className="stat__label">People sheltered / total capacity</div></div>
        <div className="card"><div className="stat__value">{Math.max(0, totalCap - totalOcc)}</div><div className="stat__label">Spaces still available</div></div>
        <div className="card"><div className="stat__value">{crowded}</div><div className="stat__label">Nearly full or full</div></div>
      </div>

      <section className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <input type="text" placeholder="Search evacuation centers" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search evacuation centers" style={{ maxWidth: 360, font: 'inherit', padding: '10px 12px', border: '1px solid var(--line)', borderRadius: 8 }} />
          {canManage && <button className="btn" onClick={() => setEditing({})}><Plus size={18} /> Add evacuation center</button>}
        </div>
        {canManage && <p className="note">Tap Edit and then the map to correct a center's exact position.</p>}
      </section>

      {shelters.length === 0 ? (
        <div className="card"><EmptyState title="No evacuation centers yet" text={canManage ? 'Add the first one with the button above.' : undefined} /></div>
      ) : shown.length === 0 ? (
        <div className="card"><EmptyState title="Nothing found" text="No evacuation center matches your search." /></div>
      ) : (
        <div className="shelter-grid">
          {shown.map((s) => (
            <ShelterCard key={s.id} shelter={s} canManage={canManage} onOccupancy={(n) => changeOccupancy(s, n)} onEdit={() => setEditing(s)} onDelete={() => setToDelete(s)} />
          ))}
        </div>
      )}

      {editing && (
        <Modal title={editing.id ? 'Edit evacuation center' : 'Add evacuation center'} onClose={() => setEditing(null)}>
          <ShelterForm initial={editing.id ? editing : undefined} onSubmit={save} onCancel={() => setEditing(null)} />
        </Modal>
      )}
      {toDelete && (
        <ConfirmDialog
          title="Delete this evacuation center?"
          message={`${toDelete.name} will disappear from the map and the lists.`}
          onCancel={() => setToDelete(null)}
          onConfirm={async () => { await removeShelter(toDelete.id); setToDelete(null) }}
        />
      )}
    </div>
  )
}