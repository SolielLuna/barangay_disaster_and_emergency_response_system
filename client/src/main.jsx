import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './styles/base.css'
import './styles/features.css'
import './styles/responsive.css'
import './styles/app-glass.css'
import App from './App.jsx'
import { BarangayProvider } from './context/BarangayContext.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { AlertsProvider } from './context/AlertsContext.jsx'
import { IncidentsProvider } from './context/IncidentsContext.jsx'
import { SheltersProvider } from './context/SheltersContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <BarangayProvider>
        <AuthProvider>
          <AlertsProvider>
            <IncidentsProvider>
              <SheltersProvider>
                <App />
              </SheltersProvider>
            </IncidentsProvider>
          </AlertsProvider>
        </AuthProvider>
      </BarangayProvider>
    </BrowserRouter>
  </StrictMode>
)