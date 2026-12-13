import { useState } from 'react'
import { Circle } from 'react-leaflet'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import BarangayMap from '../components/map/BarangayMap.jsx'
import HazardZoneForm from '../components/hazardzones/HazardZoneForm.jsx'
import ConfirmDialog from '../components/common/ConfirmDialog.jsx'
import Modal from '../components/common/Modal.jsx'
import { LoadingState, ErrorState, EmptyState } from '../components/common/States.jsx'
import { api } from '../api/client.js'
import { useApi } from '../hooks/useApi.js'
import { SEVERITY_COLORS } from '../config/constants.js'

// Officers and Admins mark the areas of the barangay that are dangerous (flood, landslide, ...).
export default function HazardZonesPage() {
  const { data: zones, loading, error, reload } = useApi('/api/hazard-zones')
  const [editing, setEditing] = useState(null) // a zone, or {} for a new one
  const [toDelete, setToDelete] = useState(null)

  const save = async (data) => {
    if (editing.id) await api.put(`/api/hazard-zones/${editing.id}`, data)
    else await api.post('/api/hazard-zones', data)
    setEditing(null)
    await reload()
  }

  if (loading) return <LoadingState text="Loading hazard zones..." />
  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <div className="stack">
      <section className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <p className="note" style={{ margin: 0 }}>Hazard zones appear as colored circles on the evacuation map for everyone.</p>
          <button className="btn" onClick={() => setEditing({})}><Plus size={18} /> Add hazard zone</button>
        </div>
      </section>

      <section className="card">
        <div className="pick-map" style={{ height: 320, cursor: 'grab' }}>
          <BarangayMap>
            {zones.map((z) => (
              <Circle key={z.id} center={z.center} radius={z.radius} pathOptions={{ color: SEVERITY_COLORS[z.severity], fillColor: SEVERITY_COLORS[z.severity], fillOpacity: 0.25 }} />
            ))}
          </BarangayMap>
        </div>
      </section>

      <section className="card">
        <h3 className="card__title">Hazard zones</h3>
        {zones.length === 0 ? (
          <EmptyState title="No hazard zones yet" text="Add the flood-prone, landslide-prone, or other dangerous areas of the barangay." />
        ) : (
          <div className="zone-list">
            {zones.map((z) => (
              <div className="item-row" key={z.id}>
                <div className="item-row__main">
                  <strong>{z.name}</strong>
                  <small>{z.type} · <span style={{ color: SEVERITY_COLORS[z.severity], fontWeight: 700 }}>{z.severity}</span> severity · radius {z.radius} m</small>
                </div>
                <div className="item-row__actions">
                  <button className="btn btn--sm btn--ghost" style={{ width: 'auto' }} onClick={() => setEditing(z)}><Pencil size={16} /> Edit</button>
                  <button className="btn btn--sm btn--danger-ghost" style={{ width: 'auto' }} onClick={() => setToDelete(z)}><Trash2 size={16} /> Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {editing && (
        <Modal title={editing.id ? 'Edit hazard zone' : 'Add hazard zone'} onClose={() => setEditing(null)}>
          <HazardZoneForm initial={editing.id ? editing : undefined} onSubmit={save} onCancel={() => setEditing(null)} />
        </Modal>
      )}
      {toDelete && (
        <ConfirmDialog
          title="Delete this hazard zone?"
          message={`${toDelete.name} will be removed from the map.`}
          onCancel={() => setToDelete(null)}
          onConfirm={async () => { await api.del(`/api/hazard-zones/${toDelete.id}`); setToDelete(null); await reload() }}
        />
      )}
    </div>
  )
}