import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import { isDesktopApp } from './lib/platform'
import { isPublishedBuild } from './update/buildInfo'
import { initWebUpdates } from './update/webUpdate'

if (isDesktopApp) document.documentElement.classList.add('desktop-app')

// Su iPhone :active (la reazione alla pressione) funziona solo se c'è un ascoltatore touchstart.
document.addEventListener('touchstart', () => undefined, { passive: true })

// Web app pubblicata: service worker per l'uso offline e per gli aggiornamenti automatici.
if (!isDesktopApp && isPublishedBuild) initWebUpdates()

// Chiede al browser di non cancellare i dati locali (importante per l'uso offline).
void navigator.storage?.persist?.()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
