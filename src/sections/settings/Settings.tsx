import { useAuth } from '../../auth/AuthProvider'
import { usePrefs, type Theme } from '../../prefs'
import { LANGS } from '../../i18n'
import { useSyncStatus } from '../../sync/useSyncStatus'
import { POLL_VISIBLE_MS } from '../../sync/engine'
import { formatRelative } from '../../ui/SyncBadge'
import { Icon } from '../../ui/icons'

export function Settings() {
  const { t, lang, setLang, theme, setTheme } = usePrefs()
  const { user, signOut } = useAuth()
  const sync = useSyncStatus()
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
              <span className="muted small">{t('sync.poll', { seconds: POLL_VISIBLE_MS / 1000 })}</span>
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
        {user?.mode === 'cloud' && (
          <>
            <div className="group-row">
              <span>{t('settings.google_account')}</span>
              <span className="muted">{user.name ? `${user.name} · ${user.email}` : user.email}</span>
            </div>
            <div className="group-row column">
              <span className="muted small">{t('settings.drive_hint')}</span>
            </div>
          </>
        )}
        <div className="group-row">
          <button className="button plain danger" onClick={() => void signOut()}>
            {t('settings.sign_out')}
          </button>
        </div>
      </div>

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
