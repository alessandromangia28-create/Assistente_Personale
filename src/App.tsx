import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import { PrefsProvider, useT } from './prefs'
import { LoginScreen } from './auth/LoginScreen'
import { DesktopBridge } from './auth/DesktopBridge'
import { PasskeyPrompt } from './auth/PasskeyPrompt'
import { AppShell } from './ui/AppShell'
import { Home } from './sections/home/Home'
import { Settings } from './sections/settings/Settings'
import { SectionPlaceholder } from './sections/placeholder/SectionPlaceholder'
import { SECTIONS } from './sections/registry'

function Gate() {
  const { status } = useAuth()
  const t = useT()
  if (status === 'loading') return <div className="splash">{t('common.loading')}</div>
  if (status === 'signed-out') return <LoginScreen />
  return (
    <AppShell>
      <PasskeyPrompt />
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
        <BrowserRouter>
          <Routes>
            <Route path="/auth/desktop" element={<DesktopBridge />} />
            <Route path="*" element={<Gate />} />
          </Routes>
        </BrowserRouter>
      </PrefsProvider>
    </AuthProvider>
  )
}
