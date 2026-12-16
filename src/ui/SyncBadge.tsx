import { useSyncStatus } from '../sync/useSyncStatus'
import { usePrefs } from '../prefs'
import { Icon } from './icons'
import { localeOf } from '../i18n'

export function formatRelative(iso: string | null, lang: 'it' | 'en', never: string): string {
  if (!iso) return never
  const diff = (Date.now() - new Date(iso).getTime()) / 1000
  const rtf = new Intl.RelativeTimeFormat(localeOf(lang), { numeric: 'auto' })
  if (diff < 45) return rtf.format(0, 'second')
  if (diff < 3600) return rtf.format(-Math.round(diff / 60), 'minute')
  if (diff < 86400) return rtf.format(-Math.round(diff / 3600), 'hour')
  return new Date(iso).toLocaleString(localeOf(lang), { dateStyle: 'medium', timeStyle: 'short' })
}

/** Indicatore compatto dello stato di sincronizzazione. */
export function SyncBadge() {
  const { state, pending } = useSyncStatus()
  const { t } = usePrefs()
  const short = state === 'offline' ? t('sync.offline').split(':')[0] : t(`sync.${state}`)
  const label = pending > 0 && state !== 'syncing' ? (state === 'idle' ? t('sync.pending', { count: pending }) : `${short} · ${t('sync.pending', { count: pending })}`) : short
  const icon = state === 'offline' || state === 'local-only' || state === 'reauth' ? 'cloud_off' : state === 'idle' ? 'check' : 'sync'
  return (
    <div className={`sync-badge sync-${state}`} title={label}>
      <Icon name={icon} size={14} strokeWidth={2} className={state === 'syncing' ? 'spin' : undefined} />
      <span>{label}</span>
    </div>
  )
}
