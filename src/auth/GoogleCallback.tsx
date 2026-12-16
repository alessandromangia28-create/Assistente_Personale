import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { completeGoogleLogin } from '../google/auth'
import { usePrefs } from '../prefs'

/** Pagina /auth/callback: Google ci riporta qui dopo l'accesso (web app e iPhone). */
export function GoogleCallback() {
  const { t } = usePrefs()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return // StrictMode esegue gli effetti due volte: il codice si usa una volta sola
    started.current = true
    const q = new URLSearchParams(location.search)
    completeGoogleLogin(q.get('code'), q.get('state'), q.get('error'))
      .then(() => navigate('/', { replace: true }))
      .catch((e: unknown) => setError(t('auth.error', { message: e instanceof Error ? e.message : String(e) })))
  }, [navigate, t])

  return (
    <div className="login">
      <div className="login-card">
        {error ? (
          <>
            <p className="error">{error}</p>
            <button className="button secondary large" onClick={() => navigate('/', { replace: true })}>
              {t('common.back')}
            </button>
          </>
        ) : (
          <p className="muted">{t('auth.completing')}</p>
        )}
      </div>
    </div>
  )
}
