import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { completeWebLogin } from '../google/auth'
import { usePrefs } from '../prefs'

/** Toglie la sottocartella di pubblicazione (es. /Assistente_Personale/) per il router. */
const stripBase = (path: string) => '/' + path.slice(import.meta.env.BASE_URL.length).replace(/^\//, '')

/** Pagina /auth/callback: Google ci riporta qui dopo l'accesso (web app e iPhone). */
export function GoogleCallback() {
  const { t } = usePrefs()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return // StrictMode esegue gli effetti due volte: il token si legge una volta sola
    started.current = true
    const hash = location.hash
    history.replaceState(null, '', location.pathname) // il token non resta nella barra degli indirizzi
    completeWebLogin(hash)
      .then((returnTo) => navigate(stripBase(returnTo), { replace: true }))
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
