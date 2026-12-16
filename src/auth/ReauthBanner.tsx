import { useState } from 'react'
import { useAuth } from './AuthProvider'
import { startGoogleLogin } from '../google/auth'
import { usePrefs } from '../prefs'

/** Avviso quando l'accesso a Google è scaduto: i dati restano sul dispositivo, ma la sincronizzazione è in pausa. */
export function ReauthBanner() {
  const { needsReauth } = useAuth()
  const { t } = usePrefs()
  const [error, setError] = useState<string | null>(null)
  if (!needsReauth) return null
  return (
    <div className="banner" role="status">
      <span>{t('auth.reauth_text')}</span>
      <button
        className="button primary"
        onClick={() => startGoogleLogin().catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))}
      >
        {t('auth.reauth_button')}
      </button>
      {error && <span className="error small">{error}</span>}
    </div>
  )
}
