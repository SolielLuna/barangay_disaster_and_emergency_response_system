import { Link, useNavigate, useParams } from 'react-router-dom'
import IncidentForm from '../components/incidents/IncidentForm.jsx'
import { LoadingState, ErrorState } from '../components/common/States.jsx'
import { useApi } from '../hooks/useApi.js'
import { useIncidents } from '../context/IncidentsContext.jsx'

// Update: change a report. The report is loaded with GET /api/incidents/:ref.
export default function EditIncidentPage() {
  const { ref } = useParams()
  const navigate = useNavigate()
  const { updateIncident } = useIncidents()
  const { data: incident, loading, error, reload } = useApi(`/api/incidents/${ref}`)

  if (loading) return <LoadingState text="Loading report..." />
  if (error) {
    return (
      <>
        <ErrorState message={error} onRetry={reload} />
        <p style={{ textAlign: 'center' }}><Link to="/incidents">Back to incidents</Link></p>
      </>
    )
  }

  return (
    <div className="stack">
      <h2 style={{ color: 'var(--navy)' }}>Edit report <span className="mono">{incident.ref}</span></h2>
      <IncidentForm
        initial={incident}
        submitLabel="Save changes"
        onSubmit={async (data) => {
          await updateIncident(ref, data)
          navigate('/incidents')
        }}
        onCancel={() => navigate('/incidents')}
      />
    </div>
  )
}