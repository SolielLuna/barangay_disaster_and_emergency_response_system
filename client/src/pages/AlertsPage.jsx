import { useState, useEffect } from 'react'
import { Megaphone, Send } from 'lucide-react'
import AlertBanner from '../components/alerts/AlertBanner.jsx'
import BroadcastItem from '../components/alerts/BroadcastItem.jsx'
import ConfirmDialog from '../components/common/ConfirmDialog.jsx'
import FormField from '../components/common/FormField.jsx'
import { LoadingState, EmptyState } from '../components/common/States.jsx'
import { useAlerts } from '../context/AlertsContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'

export default function AlertsPage() {
  const { can } = useAuth()
  const { alert, levels, levelInfo, broadcasts, loaded, setAlertLevel, publishBroadcast, deleteBroadcast } = useAlerts()
  const canUpdate = can('updateAlerts')
  const canPublish = can('publishBroadcast')
  const canDelete = can('manageBroadcasts')

  const [pickLevel, setPickLevel] = useState(alert.level)
  const [note, setNote] = useState(alert.note)
  const [alsoPost, setAlsoPost] = useState(true)
  const [levelMsg, setLevelMsg] = useState({ text: '', error: false })
  const [form, setForm] = useState({ title: '', message: '', level: alert.level })
  const [bcMsg, setBcMsg] = useState({ text: '', error: false })
  const [toDelete, setToDelete] = useState(null)
  const [confirmLevel, setConfirmLevel] = useState(false)

  // When the saved alert loads or changes, show it in the forms.
  useEffect(() => {
    setPickLevel(alert.level)
    setNote(alert.note)
    setForm((f) => ({ ...f, level: alert.level }))
  }, [alert.issuedAt]) // eslint-disable-line react-hooks/exhaustive-deps

  const changed = pickLevel !== alert.level

  const saveLevel = async () => {
    setConfirmLevel(false)
    try {
      await setAlertLevel({ level: pickLevel, note: note.trim() })
      if (changed && alsoPost && canPublish) {
        const info = levelInfo(pickLevel)
        await publishBroadcast({
          title: `Alert level changed to ${pickLevel}`,
          message: note.trim() ? `${note.trim()} ${info.action}` : info.action,
          level: pickLevel,
        })
      }
      setLevelMsg({ text: 'Alert level updated.', error: false })
    } catch (err) {
      setLevelMsg({ text: err.message, error: true })
    }
  }

  const updateLevel = () => {
    if (!changed && note.trim() === alert.note) return setLevelMsg({ text: 'Nothing has changed yet.', error: true })
    if (changed && (pickLevel === 'ORANGE' || pickLevel === 'RED')) return setConfirmLevel(true)
    saveLevel()
  }

  const publish = async (e) => {
    e.preventDefault()
    if (form.title.trim().length < 3) return setBcMsg({ text: 'Enter a title (at least 3 characters).', error: true })
    if (form.message.trim().length < 10) return setBcMsg({ text: 'Write a message (at least 10 characters).', error: true })
    try {
      await publishBroadcast({ title: form.title.trim(), message: form.message.trim(), level: form.level })
      setForm({ title: '', message: '', level: alert.level })
      setBcMsg({ text: 'Broadcast published.', error: false })
    } catch (err) {
      setBcMsg({ text: err.message, error: true })
    }
  }

  return (
    <div className="stack">
      <AlertBanner />

      {(canUpdate || canPublish) && (
        <div className="grid-2">
          {canUpdate && (
            <section className="card">
              <h3 className="card__title">Set alert level</h3>
              <div className="level-pick">
                {levels.map((l) => (
                  <button key={l.code} type="button" className={`lvl ${pickLevel === l.code ? 'lvl--on' : ''}`}
                    style={{ borderLeftColor: l.color }} onClick={() => setPickLevel(l.code)} aria-pressed={pickLevel === l.code}>
                    <strong>{l.code}</strong>
                    <small>{l.title}</small>
                  </button>
                ))}
              </div>
              <FormField label="Note shown with the alert" htmlFor="alert-note">
                <textarea id="alert-note" value={note} onChange={(e) => setNote(e.target.value)} style={{ minHeight: 80 }} />
              </FormField>
              {canPublish && (
                <label className="check-row">
                  <input type="checkbox" checked={alsoPost} onChange={(e) => setAlsoPost(e.target.checked)} />
                  Also publish a broadcast when the level changes
                </label>
              )}
              <button className="btn" onClick={updateLevel}><Megaphone size={18} /> Update alert level</button>
              {levelMsg.text && <p className={`note ${levelMsg.error ? 'note--err' : ''}`}>{levelMsg.text}</p>}
            </section>
          )}

          {canPublish && (
            <section className="card">
              <h3 className="card__title">New broadcast</h3>
              <form onSubmit={publish} noValidate>
                <FormField label="Title" htmlFor="bc-title">
                  <input id="bc-title" type="text" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
                </FormField>
                <FormField label="Message" htmlFor="bc-msg">
                  <textarea id="bc-msg" value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} />
                </FormField>
                <FormField label="Alert level" htmlFor="bc-level">
                  <select id="bc-level" value={form.level} onChange={(e) => setForm((f) => ({ ...f, level: e.target.value }))}>
                    {levels.map((l) => <option key={l.code} value={l.code}>{l.code}: {l.title}</option>)}
                  </select>
                </FormField>
                <button className="btn" type="submit"><Send size={18} /> Publish broadcast</button>
                {bcMsg.text && <p className={`note ${bcMsg.error ? 'note--err' : ''}`}>{bcMsg.text}</p>}
              </form>
            </section>
          )}
        </div>
      )}

      <section className="card">
        <h3 className="card__title">Emergency announcements</h3>
        {!loaded ? <LoadingState /> : broadcasts.length === 0 ? (
          <EmptyState title="No announcements yet" text="Announcements from the barangay will appear here." />
        ) : (
          <ul className="news">
            {broadcasts.map((b) => <BroadcastItem key={b.id} broadcast={b} onDelete={canDelete ? setToDelete : undefined} />)}
          </ul>
        )}
      </section>

      <section className="card">
        <h3 className="card__title">What the alert levels mean</h3>
        <ul className="news">
          {levels.map((l) => (
            <li key={l.code} style={{ borderLeftColor: l.color }}>
              <strong style={{ color: l.color }}>{l.code}</strong> · {l.title}
              <p>{l.action}</p>
            </li>
          ))}
        </ul>
      </section>

      {confirmLevel && (
        <ConfirmDialog
          title={`Change the alert to ${pickLevel}?`}
          message="Every resident and responder will see the new alert level right away."
          confirmLabel="Change alert level"
          onCancel={() => setConfirmLevel(false)}
          onConfirm={saveLevel}
        />
      )}
      {toDelete && (
        <ConfirmDialog
          title="Delete this broadcast?"
          message={`"${toDelete.title}" will be removed for everyone.`}
          onCancel={() => setToDelete(null)}
          onConfirm={async () => { await deleteBroadcast(toDelete.id); setToDelete(null) }}
        />
      )}
    </div>
  )
}