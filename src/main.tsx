import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import { isDesktopApp } from './lib/platform'

if (isDesktopApp) document.documentElement.classList.add('desktop-app')

// Chiede al browser di non cancellare i dati locali (importante per l'uso offline).
void navigator.storage?.persist?.()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
