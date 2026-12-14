import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { env, isCloudEnabled } from '../lib/env'
import { isDesktopApp, supportsPasskeys } from '../lib/platform'
import { usePrefs } from '../prefs'
import { useAuth } from './AuthProvider'
import { Icon } from '../ui/icons'
import { LANGS } from '../i18n'

export function LoginScreen() {
  const { t, lang, setLang } = usePrefs()
  const { startLocalMode } = useAuth()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [waitingBrowser, setWaitingBrowser] = useState(false)

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(t('auth.error', { message: e instanceof Error ? e.message : String(e) }))
    } finally {
      setBusy(false)
    }
  }

  const signInWithPasskey = () =>
    run(async () => {
      const { error } = await supabase!.auth.signInWithPasskey()
      if (error) throw error
    })

  const sendCode = (e: FormEvent) => {
    e.preventDefault()
    void run(async () => {
      const { error } = await supabase!.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } })
      if (error) throw error
      setStep('code')
    })
  }

  const verifyCode = (e: FormEvent) => {
    e.preventDefault()
    void run(async () => {
      const { error } = await supabase!.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' })
      if (error) throw error
    })
  }

  const openBrowserLogin = () =>
    run(async () => {
      const { openUrl } = await import('@tauri-apps/plugin-opener')
      await openUrl(`${env.webUrl}/auth/desktop`)
      setWaitingBrowser(true)
    })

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
            {supportsPasskeys && (
              <>
                <button className="button primary large" onClick={() => void signInWithPasskey()} disabled={busy}>
                  <Icon name="key" size={18} /> {t('auth.passkey')}
                </button>
                <p className="hint">{t('auth.passkey_hint')}</p>
              </>
            )}
            {isDesktopApp && (
              <>
                <button className="button primary large" onClick={() => void openBrowserLogin()} disabled={busy}>
                  <Icon name="key" size={18} /> {t('auth.desktop_browser')}
                </button>
                <p className="hint">{waitingBrowser ? t('auth.desktop_waiting') : t('auth.desktop_hint')}</p>
              </>
            )}

            <div className="divider">
              <span>{t('auth.or')}</span>
            </div>

            {step === 'email' ? (
              <form onSubmit={sendCode} className="form">
                <label className="field">
                  <span>{t('auth.email_label')}</span>
                  <input
                    type="email"
                    required
                    autoComplete="username webauthn"
                    placeholder={t('auth.email_placeholder')}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                <button className="button secondary large" disabled={busy || !email}>
                  <Icon name="mail" size={18} /> {t('auth.send_code')}
                </button>
              </form>
            ) : (
              <form onSubmit={verifyCode} className="form">
                <p className="hint">{t('auth.code_sent', { email })}</p>
                <label className="field">
                  <span>{t('auth.code_label')}</span>
                  <input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]*"
                    maxLength={8}
                    required
                    autoFocus
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="code-input"
                  />
                </label>
                <button className="button primary large" disabled={busy || code.length < 6}>
                  {t('auth.verify')}
                </button>
                <button type="button" className="button plain" onClick={() => setStep('email')}>
                  {t('auth.change_email')}
                </button>
              </form>
            )}
            <p className="hint small">{t('auth.first_time')}</p>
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
