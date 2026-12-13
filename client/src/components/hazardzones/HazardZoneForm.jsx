import { useState } from 'react'
import FormField from '../common/FormField.jsx'
import LocationPicker from '../map/LocationPicker.jsx'
import { HAZARD_TYPES, SEVERITIES } from '../../config/constants.js'

// Add or edit a hazard zone (a colored circle on the map).
// Props: initial (when editing), onSubmit(data) (async), onCancel.
export default function HazardZoneForm({ initial, onSubmit, onCancel }) {
  const [name, setName] = useState(initial?.name || '')
  const [type, setType] = useState(initial?.type || 'Flood')
  const [severity, setSeverity] = useState(initial?.severity || 'Medium')
  const [radius, setRadius] = useState(String(initial?.radius ?? 150))
  const [pos, setPos] = useState(initial ? initial.center : null)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const found = {}
    if (name.trim().length < 3) found.name = 'Enter a name (at least 3 characters).'
    const r = Number(radius)
    if (!Number.isInteger(r) || r < 20 || r > 2000) found.radius = 'Enter a whole number from 20 to 2000 meters.'
    if (!pos) found.pos = 'Tap the map to set the center of the zone.'
    setErrors(found)
    setServerError('')
    if (Object.keys(found).length) return
    setSaving(true)
    try {
      await onSubmit({ name: name.trim(), type, severity, radius: r, lat: pos[0], lng: pos[1] })
    } catch (err) {
      setServerError(err.message)
      setSaving(false)
    }
  }

  return (
    <form className="zone-form" onSubmit={submit} noValidate>
      <div className="zone-form__fields">
      <FormField label="Name" htmlFor="z-name" error={errors.name}>
        <input id="z-name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Example: Sabang coastal flood-prone area" />
      </FormField>
      <FormField label="Hazard type" htmlFor="z-type">
        <select id="z-type" value={type} onChange={(e) => setType(e.target.value)}>
          {HAZARD_TYPES.map((t) => <option key={t}>{t}</option>)}
        </select>
      </FormField>
      <FormField label="Severity" htmlFor="z-sev">
        <select id="z-sev" value={severity} onChange={(e) => setSeverity(e.target.value)}>
          {SEVERITIES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </FormField>
      <FormField label="Radius (meters)" htmlFor="z-radius" error={errors.radius}>
        <input id="z-radius" type="number" min="20" max="2000" value={radius} onChange={(e) => setRadius(e.target.value)} />
      </FormField>
      </div>
      <div className="zone-form__map">
      <FormField label="Center of the zone" error={errors.pos}>
        <LocationPicker value={pos} onChange={setPos} height={260} />
      </FormField>
      </div>
      {serverError && <div className="form-error" role="alert">{serverError}</div>}
      <div className="modal__actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className="btn" disabled={saving}>{saving ? 'Saving...' : initial ? 'Save changes' : 'Add zone'}</button>
      </div>
    </form>
  )
}