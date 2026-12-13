import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CircleCheck } from 'lucide-react'
import IncidentForm from '../components/incidents/IncidentForm.jsx'
import { StatusBadge } from '../components/common/Badges.jsx'
import { useIncidents } from '../context/IncidentsContext.jsx'

// Create: report a new hazard.
export default function ReportPage() {
  const { addIncident } = useIncidents()
  const [created, setCreated] = useState(null)
  const [formKey, setFormKey] = useState(0)

  if (created) {
    return (
      <div className="card success">
        <CircleCheck size={48} />
        <h1>Report submitted</h1>
        <p>Your reference number</p>
        <div className="ref-big">{created.ref}</div>
        <p>Status: <StatusBadge status={created.status} /></p>
        <p className="note">Save this number to follow your report. Barangay officers will review it.</p>
        <div className="row">
          <Link to={`/tracking?ref=${created.ref}`} className="btn">Track this report</Link>
          <Link to={`/map?focus=${created.ref}`} className="btn btn--ghost">View on map</Link>
          <button className="btn btn--ghost" onClick={() => { setCreated(null); setFormKey((k) => k + 1) }}>Report another</button>
        </div>
      </div>
    )
  }

  return <IncidentForm key={formKey} onSubmit={async (data) => setCreated(await addIncident(data))} />
}