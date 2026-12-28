import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import PwaUpdatePrompt from './PwaUpdatePrompt'
import DesktopUpdater from './DesktopUpdater'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <PwaUpdatePrompt />
    <DesktopUpdater />
  </StrictMode>,
)
