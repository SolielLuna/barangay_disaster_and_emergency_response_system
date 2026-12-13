import { Routes, Route } from 'react-router-dom'
import Layout from './components/layout/Layout.jsx'
import { RequireAuth, RequirePermission } from './components/layout/Guards.jsx'
import LoginPage from './pages/LoginPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import MapPage from './pages/MapPage.jsx'
import ReportPage from './pages/ReportPage.jsx'
import EditIncidentPage from './pages/EditIncidentPage.jsx'
import IncidentsPage from './pages/IncidentsPage.jsx'
import TrackingPage from './pages/TrackingPage.jsx'
import SheltersPage from './pages/SheltersPage.jsx'
import HazardZonesPage from './pages/HazardZonesPage.jsx'
import AlertsPage from './pages/AlertsPage.jsx'
import InstructionsPage from './pages/InstructionsPage.jsx'
import UsersPage from './pages/UsersPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'

// Wraps a page so only roles with the permission can open it.
const Guard = ({ perm, children }) => <RequirePermission perm={perm}>{children}</RequirePermission>

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/map" element={<Guard perm="useMap"><MapPage /></Guard>} />
          <Route path="/report" element={<Guard perm="submitReport"><ReportPage /></Guard>} />
          <Route path="/incidents" element={<IncidentsPage />} />
          <Route path="/incidents/:ref/edit" element={<EditIncidentPage />} />
          <Route path="/tracking" element={<TrackingPage />} />
          <Route path="/shelters" element={<Guard perm="monitorShelters"><SheltersPage /></Guard>} />
          <Route path="/hazard-zones" element={<Guard perm="manageHazardZones"><HazardZonesPage /></Guard>} />
          <Route path="/alerts" element={<Guard perm="viewAlerts"><AlertsPage /></Guard>} />
          <Route path="/instructions" element={<Guard perm="viewInstructions"><InstructionsPage /></Guard>} />
          <Route path="/users" element={<Guard perm="manageUsers"><UsersPage /></Guard>} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}