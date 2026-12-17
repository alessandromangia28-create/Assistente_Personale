import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAuth, useDb } from '../../auth/AuthProvider'
import { usePrefs } from '../../prefs'
import { localeOf } from '../../i18n'
import type { HomeWidgetRow, HubDB, WidgetSize } from '../../db/schema'
import { deleteRow, patchRow, saveRow } from '../../db/repo'
import { newId, stableId } from '../../lib/ids'
import { Icon } from '../../ui/icons'
import { Sheet } from '../../ui/Sheet'
import { PageHeader } from '../../ui/PageHeader'
import { FADE, SPRING } from '../../ui/motion'
import { WIDGETS, WidgetIcon, widgetDef } from './widgets'

const SIZES: WidgetSize[] = ['small', 'medium', 'large']
const DEFAULT_LAYOUT = ['clock', 'agenda', 'note', 'sync']

/**
 * Crea i widget iniziali. Gli id sono deterministici e la data di modifica è "antica":
 * se un altro dispositivo ha già creato, spostato o rimosso questi widget,
 * la sua versione vince sempre e non si creano doppioni.
 */
async function seedDefaultWidgets(db: HubDB, userKey: string): Promise<void> {
  const ancient = new Date(0).toISOString()
  await db.transaction('rw', db.home_widgets, db._outbox, async () => {
    for (const [i, type] of DEFAULT_LAYOUT.entries()) {
      const id = await stableId(`${userKey}:default-widget:${type}`)
      if (await db.home_widgets.get(id)) continue
      const def = widgetDef(type)!
      await db.home_widgets.put({ id, type, position: i, size: def.defaultSize, config: {}, updated_at: ancient, deleted: false })
      await db._outbox.put({ table: 'home_widgets', id })
    }
  })
}

export function Home() {
  const { t, lang } = usePrefs()
  const { user } = useAuth()
  const db = useDb()
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  const addButton = useRef<HTMLButtonElement>(null)
  const reduced = useReducedMotion()

  const widgets = useLiveQuery(
    async () => (await db.home_widgets.orderBy('position').toArray()).filter((w) => !w.deleted),
    [db],
  )

  useEffect(() => {
    if (user) void seedDefaultWidgets(db, user.key)
  }, [db, user])

  const hour = new Date().getHours()
  const greeting = hour < 13 ? t('home.greeting_morning') : hour < 18 ? t('home.greeting_afternoon') : t('home.greeting_evening')

  const move = async (index: number, dir: -1 | 1) => {
    if (!widgets) return
    const other = widgets[index + dir]
    const current = widgets[index]
    if (!other) return
    await patchRow<HomeWidgetRow>(db, 'home_widgets', current.id, { position: other.position })
    await patchRow<HomeWidgetRow>(db, 'home_widgets', other.id, { position: current.position })
  }

  const cycleSize = (w: HomeWidgetRow) =>
    patchRow<HomeWidgetRow>(db, 'home_widgets', w.id, { size: SIZES[(SIZES.indexOf(w.size) + 1) % SIZES.length] })

  const add = async (type: string) => {
    const def = widgetDef(type)!
    const last = widgets?.at(-1)?.position ?? 0
    await saveRow<HomeWidgetRow>(db, 'home_widgets', { id: newId(), type, position: last + 1, size: def.defaultSize, config: {} })
    setAdding(false)
  }

  const present = new Set(widgets?.map((w) => w.type))
  const available = WIDGETS.filter((d) => d.multiple || !present.has(d.type))

  return (
    <div className="page">
      <PageHeader
        eyebrow={new Date().toLocaleDateString(localeOf(lang), { weekday: 'long', day: 'numeric', month: 'long' })}
        title={greeting}
        actions={
          <>
            {editing && (
              <button ref={addButton} className="button secondary" onClick={() => setAdding(true)}>
                <Icon name="plus" size={16} strokeWidth={2.2} /> {t('home.add_widget')}
              </button>
            )}
            <button className={`button ${editing ? 'primary' : 'secondary'}`} onClick={() => setEditing(!editing)}>
              {editing ? t('common.done') : t('home.customize')}
            </button>
          </>
        }
      />

      {widgets && widgets.length === 0 && <p className="muted empty">{t('home.empty')}</p>}

      <div className={`widget-grid ${editing ? 'editing' : ''}`}>
        <AnimatePresence initial={false} mode="popLayout">
          {widgets?.map((w, i) => {
            const def = widgetDef(w.type)
            if (!def) return null
            const Body = def.Component
            return (
              // Ogni widget si sposta con una molla quando cambia posto o dimensione (§4, §7).
              <motion.section
                key={w.id}
                layout={!reduced}
                className={`widget widget-${w.size}`}
                aria-label={t(def.title)}
                initial={{ opacity: 0, scale: reduced ? 1 : 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: reduced ? 1 : 0.9 }}
                transition={reduced ? FADE : SPRING}
              >
                <div className="widget-card">
                  <header className="widget-header">
                    <WidgetIcon def={def} />
                    <h3>{t(def.title)}</h3>
                    {editing && (
                      <div className="widget-tools">
                        <button className="icon-button" onClick={() => void move(i, -1)} disabled={i === 0} aria-label={t('home.move_up')}>
                          <Icon name="chevron_up" size={15} strokeWidth={2.2} />
                        </button>
                        <button className="icon-button" onClick={() => void move(i, 1)} disabled={i === widgets.length - 1} aria-label={t('home.move_down')}>
                          <Icon name="chevron_down" size={15} strokeWidth={2.2} />
                        </button>
                        <button className="chip" onClick={() => void cycleSize(w)} title={t('home.size')}>
                          {t(`size.${w.size}`)}
                        </button>
                        <button className="icon-button danger" onClick={() => void deleteRow(db, 'home_widgets', w.id)} aria-label={t('common.remove')}>
                          <Icon name="trash" size={15} strokeWidth={2} />
                        </button>
                      </div>
                    )}
                  </header>
                  <div className="widget-body">
                    <Body widget={w} />
                  </div>
                </div>
              </motion.section>
            )
          })}
        </AnimatePresence>
      </div>

      <Sheet open={adding} onClose={() => setAdding(false)} title={t('home.add_widget')} anchor={addButton}>
        <div className="list">
          {available.map((d) => (
            <button key={d.type} className="list-row" onClick={() => void add(d.type)}>
              <WidgetIcon def={d} />
              <span className="list-row-text">
                <span className="list-row-label">{t(d.title)}</span>
                <span className="muted small">{t(d.description)}</span>
              </span>
              <Icon name="plus" size={18} className="list-row-chevron" />
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}
