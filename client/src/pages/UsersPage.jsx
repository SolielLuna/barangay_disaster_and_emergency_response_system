import { useState } from 'react'
import { Check, Minus, Trash2, UserPlus } from 'lucide-react'
import ConfirmDialog from '../components/common/ConfirmDialog.jsx'
import FormField from '../components/common/FormField.jsx'
import { LoadingState } from '../components/common/States.jsx'
import { useApi } from '../hooks/useApi.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useIncidents } from '../context/IncidentsContext.jsx'
import { ROLES, ROLE_LABELS } from '../config/constants.js'

// Admin only: accounts, roles, and the table of what each role can do (read from the database).
export default function UsersPage() {
  const { user, accounts, addAccount, updateAccount, removeAccount } = useAuth()
  const { responders } = useIncidents()
  const { data: permissions, loading } = useApi('/api/permissions')
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'RESIDENT' })
  const [msg, setMsg] = useState({ text: '', error: false })
  const [toDelete, setToDelete] = useState(null)

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const adminCount = accounts.filter((a) => a.role === 'ADMIN').length

  const change = async (id, patch) => {
    const r = await updateAccount(id, patch)
    setMsg(r.ok ? { text: 'Saved.', error: false } : { text: r.error, error: true })
  }

  const add = async (e) => {
    e.preventDefault()
    const r = await addAccount(form)
    if (r.ok) {
      setForm({ name: '', email: '', password: '', role: 'RESIDENT' })
      setMsg({ text: 'Account added.', error: false })
    } else {
      setMsg({ text: r.error, error: true })
    }
  }

  return (
    <div className="stack">
      {msg.text && <p className={`note ${msg.error ? 'note--err' : ''}`} style={{ margin: 0 }} role="status">{msg.text}</p>}

      <section className="card">
        <h3 className="card__title">User accounts</h3>
        <div className="table-wrap">
          <table className="table u-table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Responder profile</th><th></th></tr></thead>
            <tbody>
              {accounts.map((a) => {
                const isSelf = a.id === user.id
                const lastAdmin = a.role === 'ADMIN' && adminCount === 1
                return (
                  <tr key={a.id}>
                    <td>{a.name}{isSelf && <small>You</small>}</td>
                    <td>{a.email}</td>
                    <td>
                      <select value={a.role} disabled={isSelf || lastAdmin} onChange={(e) => change(a.id, { role: e.target.value })} aria-label={`Role for ${a.name}`}>
                        {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                      </select>
                    </td>
                    <td>
                      {a.role === 'RESPONDER' ? (
                        <select value={a.responderId ?? ''} onChange={(e) => change(a.id, { responderId: e.target.value ? Number(e.target.value) : null })} aria-label={`Responder profile for ${a.name}`}>
                          <option value="">Not linked</option>
                          {responders.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                        </select>
                      ) : '—'}
                    </td>
                    <td>
                      <button className="link-btn" disabled={isSelf || lastAdmin} onClick={() => setToDelete(a)}>
                        <Trash2 size={15} style={{ verticalAlign: 'text-bottom' }} /> Delete
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h3 className="card__title">Add an account</h3>
        <form className="add-form" onSubmit={add} noValidate>
          <input type="text" placeholder="Full name" value={form.name} onChange={set('name')} aria-label="Full name" />
          <input type="email" placeholder="Email" value={form.email} onChange={set('email')} aria-label="Email" />
          <input type="password" placeholder="Password (6+ characters)" value={form.password} onChange={set('password')} aria-label="Password" />
          <select value={form.role} onChange={set('role')} aria-label="Role">
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </select>
          <button className="btn" type="submit"><UserPlus size={18} /> Add</button>
        </form>
      </section>

      <section className="card">
        <h3 className="card__title">What each role can do</h3>
        {loading ? <LoadingState /> : (
          <div className="table-wrap">
            <table className="table matrix">
              <thead><tr><th>Permission</th>{ROLES.map((r) => <th key={r}>{ROLE_LABELS[r]}</th>)}</tr></thead>
              <tbody>
                {(permissions || []).map((p) => (
                  <tr key={p.key}>
                    <td>{p.label}</td>
                    {ROLES.map((r) => (
                      <td key={r}>
                        {p.roles.includes(r) ? <Check size={18} className="yes" aria-label="Allowed" /> : <Minus size={18} className="no" aria-label="Not allowed" />}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {toDelete && (
        <ConfirmDialog
          title="Delete this account?"
          message={`The account of ${toDelete.name} (${toDelete.email}) will be removed.`}
          onCancel={() => setToDelete(null)}
          onConfirm={async () => {
            const r = await removeAccount(toDelete.id)
            if (!r.ok) throw new Error(r.error)
            setToDelete(null)
          }}
        />
      )}
    </div>
  )
}