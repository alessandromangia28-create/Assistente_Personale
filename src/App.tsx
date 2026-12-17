import { useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import { PrefsProvider } from './prefs'
import { LoginScreen } from './auth/LoginScreen'
import { GoogleCallback } from './auth/GoogleCallback'
import { ReauthBanner } from './auth/ReauthBanner'
import { AppShell } from './ui/AppShell'
import { Home } from './sections/home/Home'
import { Settings } from './sections/settings/Settings'
import { SectionPlaceholder } from './sections/placeholder/SectionPlaceholder'
import { SECTIONS } from './sections/registry'
import { UpdateGate } from './update/UpdateGate'

/**
 * Con una sottocartella (GitHub Pages) il router scrive la Home come "/Assistente_Personale" senza "/" finale,
 * ma l'uso offline (service worker) copre solo gli indirizzi dentro "/Assistente_Personale/". Aggiungo la "/".
 */
function TrailingSlashForBase() {
  const location = useLocation()
  useEffect(() => {
    const base = import.meta.env.BASE_URL
    if (base !== '/' && window.location.pathname + '/' === base) {
      window.history.replaceState(window.history.state, '', base + window.location.search + window.location.hash)
    }
  }, [location])
  return null
}

function Gate() {
  const { status } = useAuth()
  if (status === 'signed-out') return <LoginScreen />
  return (
    <AppShell>
      <ReauthBanner />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/impostazioni" element={<Settings />} />
        {SECTIONS.filter((s) => s.id !== 'home' && s.id !== 'settings').map((s) => (
          <Route key={s.id} path={`${s.path}/*`} element={<SectionPlaceholder section={s} />} />
        ))}
        <Route path="*" element={<Home />} />
      </Routes>
    </AppShell>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <PrefsProvider>
        <UpdateGate>
        <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || undefined}>
          <TrailingSlashForBase />
          <Routes>
            <Route path="/auth/callback" element={<GoogleCallback />} />
            <Route path="*" element={<Gate />} />
          </Routes>
        </BrowserRouter>
        </UpdateGate>
      </PrefsProvider>
    </AuthProvider>
  )
}
