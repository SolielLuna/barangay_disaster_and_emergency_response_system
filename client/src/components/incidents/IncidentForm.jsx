import { useState } from 'react'
import { Send, X } from 'lucide-react'
import FormField from '../common/FormField.jsx'
import LocationPicker from '../map/LocationPicker.jsx'
import { HAZARD_TYPES, URGENCY_LEVELS } from '../../config/constants.js'
import { resizeImage } from '../../utils/image.js'

// Form to report a hazard (add) or change a report (edit).
// Props: initial (an incident when editing, otherwise nothing), submitLabel,
//        onSubmit(data) (async; may throw an Error with a message), onCancel.
export default function IncidentForm({ initial, submitLabel = 'Submit report', onSubmit, onCancel }) {
  const [type, setType] = useState(initial?.type || '')
  const [urgency, setUrgency] = useState(initial?.urgency || 'Medium')
  const [description, setDescription] = useState(initial?.description || '')
  const [place, setPlace] = useState(initial?.place || '')
  const [pos, setPos] = useState(initial ? [initial.lat, initial.lng] : null)
  const [photo, setPhoto] = useState(null) // a newly chosen photo
  const [removePhoto, setRemovePhoto] = useState(false)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [saving, setSaving] = useState(false)

  const shownPhoto = photo || (!removePhoto && initial?.photo) || null

  const onPhoto = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) return setErrors((x) => ({ ...x, photo: 'Please choose an image file.' }))
    try {
      setPhoto(await resizeImage(file))
      setRemovePhoto(false)
      setErrors((x) => ({ ...x, photo: undefined }))
    } catch {
      setErrors((x) => ({ ...x, photo: 'Could not read that image.' }))
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    const found = {}
    if (!type) found.type = 'Choose a hazard type.'
    if (!pos) found.pos = 'Set the location with GPS or by tapping the map.'
    if (description.trim().length < 10) found.description = 'Describe what happened (at least 10 characters).'
    setErrors(found)
    setServerError('')
    if (Object.keys(found).length) return

    setSaving(true)
    try {
      await onSubmit({
        type, urgency, description: description.trim(), lat: pos[0], lng: pos[1], place: place.trim(),
        ...(photo ? { photo } : {}),
        ...(removePhoto && !photo ? { removePhoto: true } : {}),
      })
    } catch (err) {
      setServerError(err.message)
      setSaving(false)
    }
  }

  return (
    <form className="form-layout" onSubmit={submit} noValidate>
      <section className="card">
        <h3 className="card__title">What is happening?</h3>

        <FormField label="Hazard type" error={errors.type}>
          <div className="chips">
            {HAZARD_TYPES.map((t) => (
              <button type="button" key={t} className={`chip ${type === t ? 'chip--on' : ''}`} onClick={() => setType(t)}>{t}</button>
            ))}
          </div>
        </FormField>

        <FormField label="Urgency">
          <div className="chips">
            {URGENCY_LEVELS.map((u) => (
              <button type="button" key={u} className={`chip chip--urg-${u} ${urgency === u ? 'chip--on' : ''}`} onClick={() => setUrgency(u)}>{u}</button>
            ))}
          </div>
        </FormField>

        <FormField label="Description" htmlFor="desc" error={errors.description}>
          <textarea id="desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What do you see? How many people are affected?" />
        </FormField>

        <FormField label="Photo (optional)" htmlFor="photo" error={errors.photo}>
          <input id="photo" type="file" accept="image/*" onChange={onPhoto} />
          {shownPhoto && (
            <div>
              <img src={shownPhoto} alt="Incident preview" className="photo-preview" />
              <div>
                <button type="button" className="btn btn--sm btn--ghost" style={{ width: 'auto', marginTop: 8 }} onClick={() => { setPhoto(null); setRemovePhoto(true) }}>
                  <X size={16} /> Remove photo
                </button>
              </div>
            </div>
          )}
        </FormField>
      </section>

      <section className="card">
        <h3 className="card__title">Where is it?</h3>
        <LocationPicker value={pos} onChange={setPos} />
        {errors.pos && <p className="note note--err">{errors.pos}</p>}

        <FormField label="Landmark or address (optional)" htmlFor="place">
          <input id="place" type="text" maxLength={150} value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Example: beside CTU Danao Campus" />
        </FormField>

        {serverError && <div className="form-error" role="alert">{serverError}</div>}
        <div className="row">
          <button type="submit" className="btn btn--danger" disabled={saving}>
            <Send size={18} /> {saving ? 'Saving...' : submitLabel}
          </button>
          {onCancel && <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={saving}>Cancel</button>}
        </div>
        <p className="note">In a life-threatening emergency, call 911 first. This system does not replace a phone call.</p>
      </section>
    </form>
  )
}