import { useSyncExternalStore } from 'react'
import { usePrefs } from '../prefs'
import { formatRelative } from '../ui/SyncBadge'
import { Icon } from '../ui/icons'
import { getUpdateStatus, subscribeUpdateStatus } from './status'
import { isPublishedBuild } from './buildInfo'

/** Riga delle Impostazioni: esito dell'ultimo controllo aggiornamenti e pulsante per ricontrollare. */
export function UpdateRow() {
  const { t, lang } = usePrefs()
  const s = useSyncExternalStore(subscribeUpdateStatus, getUpdateStatus)
  const busy = s.result === 'checking' || s.result === 'downloading' || s.result === 'updating'
  const label =
    s.result === 'downloading' && s.progress !== undefined
      ? `${t('update.result.downloading')} ${Math.round(s.progress * 100)}%`
      : t(`update.result.${s.result}`, { version: s.latest ?? '' })
  return (
    <>
      <div className="group-row">
        <span className="list-row-text">
          <span>{t('update.title')}</span>
          <span className={`small ${s.result === 'error' ? 'error' : 'muted'}`}>
            {label}
            {s.at && s.result !== 'checking' ? ` · ${formatRelative(s.at, lang, t('common.never'))}` : ''}
          </span>
          {s.error && <span className="small error">{s.error}</span>}
        </span>
        <button
          className="button secondary"
          disabled={busy || !isPublishedBuild}
          onClick={() => window.dispatchEvent(new Event('hub:check-updates'))}
        >
          <Icon name="sync" size={15} className={busy ? 'spin' : undefined} /> {t('update.check_now')}
        </button>
      </div>
    </>
  )
}
