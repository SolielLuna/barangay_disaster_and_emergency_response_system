import { useState } from 'react'
import FormField from '../common/FormField.jsx'

// Add or edit an emergency contact.
// Props: initial (when editing), categories ([{id, title}]), onSubmit(data) (async), onCancel.
export default function ContactForm({ initial, categories, onSubmit, onCancel }) {
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? categories[0]?.id)
  const [name, setName] = useState(initial?.name || '')
  const [role, setRole] = useState(initial?.role === '-' ? '' : initial?.role || '')
  const [phone, setPhone] = useState(initial?.phone && /\d/.test(initial.phone) ? initial.phone : '')
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const found = {}
    if (name.trim().length < 3) found.name = 'Enter a name (at least 3 characters).'
    if (!phone.trim()) found.phone = 'Enter a phone number.'
    setErrors(found)
    setServerError('')
    if (Object.keys(found).length) return
    setSaving(true)
    try {
      await onSubmit({ categoryId: Number(categoryId), name: name.trim(), role: role.trim(), phone: phone.trim() })
    } catch (err) {
      setServerError(err.message)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <FormField label="Category" htmlFor="c-cat">
        <select id="c-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </FormField>
      <FormField label="Name" htmlFor="c-name" error={errors.name}>
        <input id="c-name" type="text" value={name} onChange={(e) => setName(e.target.value)} />
      </FormField>
      <FormField label="What they handle" htmlFor="c-role">
        <input id="c-role" type="text" value={role} onChange={(e) => setRole(e.target.value)} />
      </FormField>
      <FormField label="Phone number" htmlFor="c-phone" error={errors.phone}>
        <input id="c-phone" type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Example: 0917 000 0000" />
      </FormField>
      {serverError && <div className="form-error" role="alert">{serverError}</div>}
      <div className="modal__actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className="btn" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
      </div>
    </form>
  )
}