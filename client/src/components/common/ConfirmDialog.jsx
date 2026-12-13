import { useState } from 'react'

// "Are you sure?" window used before every delete.
// Props: title, message, confirmLabel, onConfirm (may be async), onCancel.
export default function ConfirmDialog({ title, message, confirmLabel = 'Delete', onConfirm, onCancel }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const confirm = async () => {
    setBusy(true)
    setError('')
    try {
      await onConfirm()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal">
        <h3>{title}</h3>
        <p>{message}</p>
        {error && <div className="form-error">{error}</div>}
        <div className="modal__actions">
          <button className="btn btn--ghost" onClick={onCancel} disabled={busy}>Cancel</button>
          <button className="btn btn--danger" onClick={confirm} disabled={busy}>{busy ? 'Working...' : confirmLabel}</button>
        </div>
      </div>
    </div>
  )
}