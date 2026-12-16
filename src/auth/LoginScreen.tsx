import { useState } from 'react'
import { isCloudEnabled } from '../lib/env'
import { usePrefs } from '../prefs'
import { useAuth } from './AuthProvider'
import { startGoogleLogin } from '../google/auth'
import { Icon } from '../ui/icons'
import { GoogleLogo } from '../ui/GoogleLogo'
import { LANGS } from '../i18n'

export function LoginScreen() {
  const { t, lang, setLang } = usePrefs()
  const { startLocalMode } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const signIn = async () => {
    setBusy(true)
    setError(null)
    try {
      await startGoogleLogin()
    } catch (e) {
      setError(t('auth.error', { message: e instanceof Error ? e.message : String(e) }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login">
      <div className="login-card">
        <div className="app-icon" aria-hidden="true">
          <Icon name="home" size={34} strokeWidth={2} />
        </div>
        <h1>{t('auth.title')}</h1>
        <p className="muted">{t('auth.subtitle')}</p>

        {!isCloudEnabled ? (
          <>
            <div className="callout">
              <strong>{t('auth.local_mode')}</strong>
              <span>{t('auth.local_mode_hint')}</span>
            </div>
            <button className="button primary large" onClick={startLocalMode}>
              {t('auth.local_continue')}
            </button>
          </>
        ) : (
          <>
            <button className="button google large" onClick={() => void signIn()} disabled={busy}>
              <GoogleLogo /> {t('auth.google')}
            </button>
            <p className="hint">{t('auth.google_hint')}</p>
          </>
        )}

        {error && <p className="error">{error}</p>}

        <div className="segmented small" role="radiogroup" aria-label="Lingua">
          {LANGS.map((l) => (
            <button key={l.id} role="radio" aria-checked={lang === l.id} className={lang === l.id ? 'on' : ''} onClick={() => setLang(l.id)}>
              {l.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
