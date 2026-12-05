import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './design-system.css'
import './index.css'
import App from './App.jsx'

// Manual theme override (README: Theming). Without it, the OS setting decides.
const saved = localStorage.getItem('theme')
if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
