import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './design-system.css'
import './fonts.css'
import './index.css'
import App from './App.jsx'
import { applySavedTheme } from './useTheme.js'

// Manual theme override (README: Theming). Without it, the OS setting decides.
// index.html applies it before first paint; this keeps dev/HMR and any later change consistent.
applySavedTheme()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
