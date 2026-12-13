import { useState } from 'react'
import FormField from '../common/FormField.jsx'
import LocationPicker from '../map/LocationPicker.jsx'

// Add or edit an evacuation center. Props: initial (when editing), onSubmit(data) (async), onCancel.
export default function ShelterForm({ initial, onSubmit, onCancel }) {
  const [name, setName] = useState(initial?.name || '')
  const [address, setAddress] = useState(initial?.address || '')
  const [capacity, setCapacity] = useState(String(initial?.capacity ?? 100))
  const [pos, setPos] = useState(initial ? [initial.lat, initial.lng] : null)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const found = {}
    if (name.trim().length < 3) found.name = 'Enter a name (at least 3 characters).'
    if (!(Number(capacity) >= 1)) found.capacity = 'Capacity must be at least 1.'
    if (!pos) found.pos = 'Tap the map to set the location.'
    setErrors(found)
    setServerError('')
    if (Object.keys(found).length) return
    setSaving(true)
    try {
      await onSubmit({ name: name.trim(), address: address.trim(), capacity: Number(capacity), lat: pos[0], lng: pos[1] })
    } catch (err) {
      setServerError(err.message)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <FormField label="Name" htmlFor="s-name" error={errors.name}>
        <input id="s-name" type="text" value={name} onChange={(e) => setName(e.target.value)} />
      </FormField>
      <FormField label="Address" htmlFor="s-address">
        <input id="s-address" type="text" value={address} onChange={(e) => setAddress(e.target.value)} />
      </FormField>
      <FormField label="Capacity (people)" htmlFor="s-cap" error={errors.capacity}>
        <input id="s-cap" type="number" min="1" value={capacity} onChange={(e) => setCapacity(e.target.value)} />
      </FormField>
      <FormField label="Location" error={errors.pos}>
        <LocationPicker value={pos} onChange={setPos} height={260} />
      </FormField>
      {serverError && <div className="form-error" role="alert">{serverError}</div>}
      <div className="modal__actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className="btn" disabled={saving}>{saving ? 'Saving...' : initial ? 'Save changes' : 'Add center'}</button>
      </div>
    </form>
  )
}