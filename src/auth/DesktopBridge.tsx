import { useState } from 'react'
import { createEphemeralClient } from '../lib/supabase'
import { isCloudEnabled } from '../lib/env'
import { supportsPasskeys } from '../lib/platform'
import { usePrefs } from '../prefs'
import { Icon } from '../ui/icons'

/**
 * Pagina web /auth/desktop: l'app Mac la apre nel browser, perché dentro l'app
 * le passkey non sono disponibili. Qui si accede con la passkey creando una sessione
 * NUOVA e separata (non quella del browser), che viene passata all'app tramite il link hub://.
 */
export function DesktopBridge() {
  const { t } = usePrefs()
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [link, setLink] = useState<string | null>(null)

  const signIn = async () => {
    setState('busy')
    setError(null)
    const client = createEphemeralClient()
    const { data, error } = await client.auth.signInWithPasskey()
    if (error || !data?.session) {
      setError(t('auth.error', { message: error?.message ?? 'no session' }))
      setState('idle')
      return
    }
    const { access_token, refresh_token } = data.session
    const url = `hub://auth#${new URLSearchParams({ access_token, refresh_token })}`
    setLink(url)
    setState('done')
    window.location.href = url
  }

  return (
    <div className="login">
      <div className="login-card">
        <div className="app-icon" aria-hidden="true">
          <Icon name="laptop" size={34} strokeWidth={2} />
        </div>
        <h1>{t('desktop_bridge.title')}</h1>
        {state === 'done' ? (
          <>
            <p className="muted">{t('desktop_bridge.done')}</p>
            {link && (
              <a className="button secondary large" href={link}>
                {t('desktop_bridge.open_app')}
              </a>
            )}
          </>
        ) : (
          <>
            <p className="muted">{t('desktop_bridge.text')}</p>
            <button className="button primary large" onClick={() => void signIn()} disabled={!isCloudEnabled || !supportsPasskeys || state === 'busy'}>
              <Icon name="key" size={18} /> {t('auth.passkey')}
            </button>
          </>
        )}
        {error && <p className="error">{error}</p>}
      </div>
    </div>
  )
}
