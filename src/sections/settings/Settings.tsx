import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { supportsPasskeys } from '../../lib/platform'
import { useAuth } from '../../auth/AuthProvider'
import { usePrefs, type Theme } from '../../prefs'
import { LANGS, localeOf } from '../../i18n'
import { useSyncStatus } from '../../sync/useSyncStatus'
import { formatRelative } from '../../ui/SyncBadge'
import { Icon } from '../../ui/icons'

interface Passkey {
  id: string
  friendly_name?: string
  created_at: string
}

export function Settings() {
  const { t, lang, setLang, theme, setTheme } = usePrefs()
  const { user, signOut } = useAuth()
  const sync = useSyncStatus()
  const [passkeys, setPasskeys] = useState<Passkey[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadPasskeys = useCallback(async () => {
    if (!supabase || user?.mode !== 'cloud' || !navigator.onLine) return
    const { data } = await supabase.auth.passkey.list()
    if (Array.isArray(data)) setPasskeys(data)
  }, [user])

  useEffect(() => {
    void loadPasskeys()
  }, [loadPasskeys])

  const addPasskey = async () => {
    setError(null)
    const { error } = await supabase!.auth.registerPasskey()
    if (error) setError(error.message)
    await loadPasskeys()
  }

  const removePasskey = async (id: string) => {
    const { error } = await supabase!.auth.passkey.delete({ passkeyId: id })
    if (error) setError(error.message)
    await loadPasskeys()
  }

  const themes: Theme[] = ['system', 'light', 'dark']

  return (
    <div className="page narrow">
      <header className="page-header">
        <h1>{t('settings.title')}</h1>
      </header>

      <h2 className="group-title">{t('settings.general')}</h2>
      <div className="group">
        <div className="group-row">
          <span>{t('settings.language')}</span>
          <div className="segmented" role="radiogroup" aria-label={t('settings.language')}>
            {LANGS.map((l) => (
              <button key={l.id} role="radio" aria-checked={lang === l.id} className={lang === l.id ? 'on' : ''} onClick={() => setLang(l.id)}>
                {l.label}
              </button>
            ))}
          </div>
        </div>
        <div className="group-row">
          <span>{t('settings.theme')}</span>
          <div className="segmented" role="radiogroup" aria-label={t('settings.theme')}>
            {themes.map((th) => (
              <button key={th} role="radio" aria-checked={theme === th} className={theme === th ? 'on' : ''} onClick={() => setTheme(th)}>
                {t(`theme.${th}`)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <h2 className="group-title">{t('settings.sync')}</h2>
      <div className="group">
        <div className="group-row">
          <span>{t('settings.storage_mode')}</span>
          <span className="muted">{user?.mode === 'cloud' ? t('settings.storage_cloud') : t('settings.storage_local')}</span>
        </div>
        {user?.mode === 'cloud' && (
          <>
            <div className="group-row">
              <span className={`sync-${sync.state}`}>{t(`sync.${sync.state}`)}</span>
              <span className="muted small">{t('sync.last', { time: formatRelative(sync.lastSyncAt, lang, t('common.never')) })}</span>
            </div>
            {sync.pending > 0 && (
              <div className="group-row">
                <span>{t('sync.pending', { count: sync.pending })}</span>
              </div>
            )}
            <div className="group-row">
              <span className="muted small">{sync.realtime ? t('sync.realtime_on') : t('sync.realtime_off')}</span>
              <button className="button secondary" onClick={sync.syncNow} disabled={sync.state === 'syncing'}>
                <Icon name="sync" size={15} className={sync.state === 'syncing' ? 'spin' : undefined} /> {t('sync.now')}
              </button>
            </div>
            {sync.error && (
              <div className="group-row">
                <span className="error small">{sync.error}</span>
              </div>
            )}
          </>
        )}
      </div>

      <h2 className="group-title">{t('settings.account')}</h2>
      <div className="group">
        {user?.email && (
          <div className="group-row">
            <span>{t('settings.email')}</span>
            <span className="muted">{user.email}</span>
          </div>
        )}
        {user?.mode === 'cloud' && (
          <>
            <div className="group-row column">
              <span>{t('settings.passkeys')}</span>
              {passkeys && passkeys.length === 0 && <span className="muted small">{t('settings.passkeys_none')}</span>}
              {passkeys?.map((p) => (
                <div key={p.id} className="passkey-row">
                  <Icon name="key" size={16} />
                  <span className="list-row-text">
                    <span>{p.friendly_name || 'Passkey'}</span>
                    <span className="muted small">
                      {t('settings.passkey_created_at', { date: new Date(p.created_at).toLocaleDateString(localeOf(lang)) })}
                    </span>
                  </span>
                  <button className="icon-button danger" onClick={() => void removePasskey(p.id)} aria-label={t('common.remove')}>
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              ))}
            </div>
            <div className="group-row">
              {supportsPasskeys ? (
                <button className="button plain" onClick={() => void addPasskey()}>
                  <Icon name="plus" size={15} strokeWidth={2.2} /> {t('settings.passkey_add')}
                </button>
              ) : (
                <span className="muted small">{t('settings.passkey_unsupported')}</span>
              )}
            </div>
          </>
        )}
        <div className="group-row">
          <button className="button plain danger" onClick={() => void signOut()}>
            {t('settings.sign_out')}
          </button>
        </div>
      </div>
      {error && <p className="error">{error}</p>}

      <h2 className="group-title">{t('settings.about')}</h2>
      <div className="group">
        <div className="group-row">
          <span>{t('settings.version')}</span>
          <span className="muted">{__APP_VERSION__}</span>
        </div>
      </div>
    </div>
  )
}
