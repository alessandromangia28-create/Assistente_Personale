import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react'
import type { HomeWidgetRow, WidgetSize } from '../../db/schema'
import type { TKey } from '../../i18n'
import { localeOf } from '../../i18n'
import { usePrefs } from '../../prefs'
import { useDb } from '../../auth/AuthProvider'
import { patchRow } from '../../db/repo'
import { useSyncStatus } from '../../sync/useSyncStatus'
import { formatRelative } from '../../ui/SyncBadge'
import { Icon, type IconName } from '../../ui/icons'

export interface WidgetDef {
  type: string
  title: TKey
  description: TKey
  icon: IconName
  tint: string
  defaultSize: WidgetSize
  /** Se false si può aggiungere una sola volta. */
  multiple?: boolean
  Component: ComponentType<{ widget: HomeWidgetRow }>
}

// ---------------------------------------------------------------- Data e ora

function ClockWidget() {
  const { lang } = usePrefs()
  const now = useNow(1000 * 15)
  return (
    <div className="widget-clock">
      <div className="widget-clock-time">{now.toLocaleTimeString(localeOf(lang), { hour: '2-digit', minute: '2-digit' })}</div>
      <div className="widget-clock-date">{now.toLocaleDateString(localeOf(lang), { weekday: 'long', day: 'numeric', month: 'long' })}</div>
    </div>
  )
}

// ---------------------------------------------------------------- Agenda

/**
 * Le sezioni (Calendario, Lavoro, Progetti, Finanze…) registreranno qui le loro fonti:
 * ogni fonte restituisce gli elementi del giorno richiesto.
 */
export interface AgendaItem {
  id: string
  time?: string
  title: string
  tint: string
}
export const agendaSources: Array<(day: Date) => Promise<AgendaItem[]>> = []

function AgendaWidget() {
  const { t, lang } = usePrefs()
  const today = useNow(60_000)
  const [items, setItems] = useState<AgendaItem[]>([])
  useEffect(() => {
    void Promise.all(agendaSources.map((src) => src(today))).then((all) => setItems(all.flat()))
  }, [today.toDateString()]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="widget-agenda">
      <div className="widget-agenda-day">
        <span className="widget-agenda-dow">{today.toLocaleDateString(localeOf(lang), { weekday: 'short' })}</span>
        <span className="widget-agenda-num">{today.getDate()}</span>
      </div>
      {items.length === 0 ? (
        <p className="muted small">{t('widget.agenda.empty')}</p>
      ) : (
        <ul className="agenda-list">
          {items.map((i) => (
            <li key={i.id}>
              <span className="agenda-dot" style={{ background: i.tint }} />
              {i.time && <span className="agenda-time">{i.time}</span>}
              <span>{i.title}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- Sincronizzazione

function SyncWidget() {
  const { t, lang } = usePrefs()
  const s = useSyncStatus()
  return (
    <div className="widget-sync">
      <div className={`widget-sync-state sync-${s.state}`}>{t(`sync.${s.state}`)}</div>
      {s.pending > 0 && <div className="small">{t('sync.pending', { count: s.pending })}</div>}
      {s.state !== 'local-only' && (
        <div className="muted small">{t('sync.last', { time: formatRelative(s.lastSyncAt, lang, t('common.never')) })}</div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- Appunto rapido

function NoteWidget({ widget }: { widget: HomeWidgetRow }) {
  const { t } = usePrefs()
  const db = useDb()
  const remoteText = (widget.config.text as string | undefined) ?? ''
  const [text, setText] = useState(remoteText)
  const focused = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  // Se il testo cambia da un altro dispositivo, lo aggiorno (ma non mentre sto scrivendo).
  useEffect(() => {
    if (!focused.current) setText(remoteText)
  }, [remoteText])

  const pendingText = useRef<string | null>(null)
  const flush = useCallback(() => {
    clearTimeout(timer.current)
    if (pendingText.current === null) return
    const value = pendingText.current
    pendingText.current = null
    void patchRow<HomeWidgetRow>(db, 'home_widgets', widget.id, { config: { ...widget.config, text: value } })
  }, [db, widget.id, widget.config])

  // Se si esce dalla pagina (es. per andare da Google) salvo subito quello che è stato scritto.
  useEffect(() => {
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [flush])

  const onChange = (value: string) => {
    setText(value)
    pendingText.current = value
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, 500)
  }

  return (
    <textarea
      className="widget-note"
      value={text}
      placeholder={t('widget.note.placeholder')}
      onFocus={() => (focused.current = true)}
      onBlur={() => {
        focused.current = false
        flush()
      }}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

// ---------------------------------------------------------------- Registro

export const WIDGETS: WidgetDef[] = [
  { type: 'clock', title: 'widget.clock.title', description: 'widget.clock.desc', icon: 'calendar', tint: 'var(--blue)', defaultSize: 'medium', Component: ClockWidget },
  { type: 'agenda', title: 'widget.agenda.title', description: 'widget.agenda.desc', icon: 'calendar', tint: 'var(--red)', defaultSize: 'large', Component: AgendaWidget },
  { type: 'sync', title: 'widget.sync.title', description: 'widget.sync.desc', icon: 'sync', tint: 'var(--green)', defaultSize: 'medium', Component: SyncWidget },
  { type: 'note', title: 'widget.note.title', description: 'widget.note.desc', icon: 'notes', tint: 'var(--yellow)', defaultSize: 'medium', multiple: true, Component: NoteWidget },
]

export const widgetDef = (type: string) => WIDGETS.find((w) => w.type === type)

export function WidgetIcon({ def }: { def: WidgetDef }) {
  return (
    <span className="sidebar-icon" style={{ background: def.tint }}>
      <Icon name={def.icon} size={15} strokeWidth={2} />
    </span>
  )
}

function useNow(intervalMs: number): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}
