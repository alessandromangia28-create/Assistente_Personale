import type { TKey } from '../i18n'
import type { IconName } from '../ui/icons'

export interface SectionDef {
  id: string
  path: string
  label: TKey
  icon: IconName
  /** Colore della sezione (tinta dell'icona), in stile app Apple. */
  tint: string
  description?: TKey
  /** Presente nella barra in basso su iPhone (le altre stanno in "Altro"). */
  inTabBar?: boolean
}

export const SECTIONS: SectionDef[] = [
  { id: 'home', path: '/', label: 'nav.home', icon: 'home', tint: 'var(--blue)', inTabBar: true },
  { id: 'work', path: '/lavoro', label: 'nav.work', icon: 'work', tint: 'var(--indigo)', description: 'section.work.desc', inTabBar: true },
  { id: 'calendar', path: '/calendario', label: 'nav.calendar', icon: 'calendar', tint: 'var(--red)', description: 'section.calendar.desc', inTabBar: true },
  { id: 'finance', path: '/finanze', label: 'nav.finance', icon: 'finance', tint: 'var(--green)', description: 'section.finance.desc', inTabBar: true },
  { id: 'projects', path: '/progetti', label: 'nav.projects', icon: 'projects', tint: 'var(--orange)', description: 'section.projects.desc' },
  { id: 'notes', path: '/note', label: 'nav.notes', icon: 'notes', tint: 'var(--yellow)', description: 'section.notes.desc' },
  { id: 'home_automation', path: '/domotica', label: 'nav.home_automation', icon: 'home_automation', tint: 'var(--teal)', description: 'section.home_automation.desc' },
  { id: 'health', path: '/salute', label: 'nav.health', icon: 'health', tint: 'var(--pink)', description: 'section.health.desc' },
  { id: 'settings', path: '/impostazioni', label: 'nav.settings', icon: 'settings', tint: 'var(--gray)' },
]
