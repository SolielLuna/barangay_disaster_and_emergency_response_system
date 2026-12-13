// Fixed choices used by forms, filters, and menus.
export const HAZARD_TYPES = ['Flood', 'Fire', 'Landslide', 'Earthquake', 'Road Accident', 'Other']
export const URGENCY_LEVELS = ['Low', 'Medium', 'High', 'Critical']
export const STATUSES = ['Reported', 'Verified', 'Assigned', 'En Route', 'On Scene', 'Resolved']
export const SEVERITIES = ['Low', 'Medium', 'High']
export const SEVERITY_COLORS = { High: '#d62839', Medium: '#e8710a', Low: '#e0a800' }
export const ROLES = ['ADMIN', 'OFFICER', 'RESPONDER', 'RESIDENT']
export const ROLE_LABELS = { ADMIN: 'Admin', OFFICER: 'Officer', RESPONDER: 'Responder', RESIDENT: 'Resident' }
export const SIM_SPEEDS = [1, 5, 10]

// Sidebar menu. `perm` is the permission needed to see the item (null = everyone).
export const NAV_ITEMS = [
  { to: '/',              label: 'Dashboard',              icon: 'LayoutDashboard', perm: null },
  { to: '/map',           label: 'Evacuation Map',         icon: 'Map',             perm: 'useMap' },
  { to: '/report',        label: 'Report Hazard',          icon: 'TriangleAlert',   perm: 'submitReport' },
  { to: '/incidents',     label: 'Incidents',              icon: 'ClipboardList',   perm: null },
  { to: '/tracking',      label: 'Live Tracking',          icon: 'Radio',           perm: null },
  { to: '/shelters',      label: 'Evacuation Centers',     icon: 'Home',            perm: 'monitorShelters' },
  { to: '/hazard-zones',  label: 'Hazard Zones',           icon: 'Layers',          perm: 'manageHazardZones' },
  { to: '/alerts',        label: 'Alerts',                 icon: 'Megaphone',       perm: 'viewAlerts' },
  { to: '/instructions',  label: 'Emergency Instructions', icon: 'BookOpen',        perm: 'viewInstructions' },
  { to: '/users',         label: 'Users',                  icon: 'Users',           perm: 'manageUsers' },
]

// Status of an evacuation center, calculated from occupancy and capacity.
export function shelterStatus(s) {
  const pct = Math.round((s.occupancy / s.capacity) * 100)
  if (pct >= 100) return { label: 'Full', tone: 'red', pct: 100 }
  if (pct >= 80) return { label: 'Nearly Full', tone: 'orange', pct }
  return { label: 'Available', tone: 'green', pct }
}

// Set at login, read once by the dashboard to play its opening animation.
export const INTRO_FLAG = 'bdrs-dashboard-intro'