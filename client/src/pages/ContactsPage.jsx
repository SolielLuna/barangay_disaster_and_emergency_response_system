import { useState } from 'react'
import { PhoneCall, Copy, Phone, Users, ShieldAlert, Flame, HeartPulse, Plus, Pencil, Trash2 } from 'lucide-react'
import ContactForm from '../components/contacts/ContactForm.jsx'
import ConfirmDialog from '../components/common/ConfirmDialog.jsx'
import Modal from '../components/common/Modal.jsx'
import { LoadingState, ErrorState, EmptyState } from '../components/common/States.jsx'
import { api } from '../api/client.js'
import { useApi } from '../hooks/useApi.js'
import { useAuth } from '../context/AuthContext.jsx'
import { isDialable } from '../utils/format.js'

const icons = { Phone, Users, ShieldAlert, Flame, HeartPulse }

export default function ContactsPage() {
  const { can } = useAuth()
  const canManage = can('manageContacts')
  const { data: groups, loading, error, reload } = useApi('/api/contacts')
  const [search, setSearch] = useState('')
  const [copied, setCopied] = useState('')
  const [editing, setEditing] = useState(null) // a contact, or {} for a new one
  const [toDelete, setToDelete] = useState(null)

  const copy = async (phone) => {
    try {
      await navigator.clipboard.writeText(phone)
      setCopied(phone)
      setTimeout(() => setCopied(''), 1500)
    } catch { setCopied('') }
  }

  const save = async (data) => {
    if (editing.id) await api.put(`/api/contacts/${editing.id}`, data)
    else await api.post('/api/contacts', data)
    setEditing(null)
    await reload()
  }

  if (loading) return <LoadingState text="Loading contacts..." />
  if (error) return <ErrorState message={error} onRetry={reload} />

  const q = search.trim().toLowerCase()
  const shown = groups
    .map((g) => ({ ...g, items: g.items.filter((c) => !q || `${c.name} ${c.role}`.toLowerCase().includes(q)) }))
    .filter((g) => g.items.length > 0 || (canManage && !q))
  const total = groups.reduce((n, g) => n + g.items.length, 0)

  return (
    <div className="stack">
      <section className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <input type="text" placeholder="Search contacts" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search contacts" style={{ maxWidth: 360, font: 'inherit', padding: '10px 12px', border: '1px solid var(--line)', borderRadius: 8 }} />
          {canManage && <button className="btn" onClick={() => setEditing({})}><Plus size={18} /> Add contact</button>}
        </div>
        {canManage && <p className="note">Entries that say "Not yet added" need the real number. Use Edit to fill them in.</p>}
      </section>

      {total === 0 || shown.length === 0 ? (
        <div className="card"><EmptyState title="Nothing found" text="No contacts match your search." /></div>
      ) : shown.map((g) => {
        const Icon = icons[g.icon] || Phone
        return (
          <section className="card contact-group" key={g.id}>
            <h3><Icon size={20} /> {g.title}</h3>
            <div className="contact-grid">
              {g.items.map((c) => (
                <article key={c.id} className={`contact ${c.hotline ? 'contact--hotline' : ''}`}>
                  <h4>{c.name}</h4>
                  <small>{c.role}</small>
                  <div className="num">{isDialable(c.phone) ? c.phone : <span style={{ fontSize: 14, color: 'var(--muted)' }}>Number not added yet</span>}</div>
                  <div className="row">
                    {isDialable(c.phone) && (
                      <>
                        <a className="btn btn--sm" style={{ width: 'auto' }} href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}><PhoneCall size={16} /> Call</a>
                        <button className="btn btn--sm btn--ghost" style={{ width: 'auto' }} onClick={() => copy(c.phone)}><Copy size={16} /> {copied === c.phone ? 'Copied' : 'Copy'}</button>
                      </>
                    )}
                    {canManage && (
                      <>
                        <button className="btn btn--sm btn--ghost" style={{ width: 'auto' }} onClick={() => setEditing(c)}><Pencil size={16} /> Edit</button>
                        <button className="btn btn--sm btn--danger-ghost" style={{ width: 'auto' }} onClick={() => setToDelete(c)}><Trash2 size={16} /> Delete</button>
                      </>
                    )}
                  </div>
                </article>
              ))}
              {g.items.length === 0 && <p className="note">No contacts in this category yet.</p>}
            </div>
          </section>
        )
      })}

      {editing && (
        <Modal title={editing.id ? 'Edit contact' : 'Add contact'} onClose={() => setEditing(null)}>
          <ContactForm initial={editing.id ? editing : undefined} categories={groups.map((g) => ({ id: g.id, title: g.title }))} onSubmit={save} onCancel={() => setEditing(null)} />
        </Modal>
      )}
      {toDelete && (
        <ConfirmDialog
          title="Delete this contact?"
          message={`${toDelete.name} will be removed from the directory.`}
          onCancel={() => setToDelete(null)}
          onConfirm={async () => { await api.del(`/api/contacts/${toDelete.id}`); setToDelete(null); await reload() }}
        />
      )}
    </div>
  )
}