import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { supportsPasskeys } from '../lib/platform'
import { usePrefs } from '../prefs'
import { useAuth } from './AuthProvider'
import { Sheet } from '../ui/Sheet'
import { Icon } from '../ui/icons'

const DISMISSED_KEY = 'hub.passkeyPromptDismissed'

/** Dopo il primo accesso con codice email propone di creare una passkey. */
export function PasskeyPrompt() {
  const { t } = usePrefs()
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!supabase || !supportsPasskeys || user?.mode !== 'cloud' || !navigator.onLine) return
    if (localStorage.getItem(DISMISSED_KEY) === user.key) return
    void supabase.auth.passkey.list().then(({ data, error }) => {
      if (!error && Array.isArray(data) && data.length === 0) setOpen(true)
    })
  }, [user])

  const dismiss = () => {
    if (user) localStorage.setItem(DISMISSED_KEY, user.key)
    setOpen(false)
  }

  const create = async () => {
    setBusy(true)
    setError(null)
    const { error } = await supabase!.auth.registerPasskey()
    setBusy(false)
    if (error) setError(error.message)
    else dismiss()
  }

  return (
    <Sheet open={open} onClose={dismiss} title={t('passkey.setup_title')}>
      <div className="stack center">
        <div className="app-icon" aria-hidden="true">
          <Icon name="key" size={34} strokeWidth={2} />
        </div>
        <p className="muted">{t('passkey.setup_text')}</p>
        <button className="button primary large" onClick={() => void create()} disabled={busy}>
          {t('passkey.create')}
        </button>
        <button className="button plain" onClick={dismiss}>
          {t('passkey.later')}
        </button>
        {error && <p className="error">{error}</p>}
      </div>
    </Sheet>
  )
}
