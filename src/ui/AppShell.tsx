import { useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { SECTIONS } from '../sections/registry'
import { useT } from '../prefs'
import { Icon } from './icons'
import { SyncBadge } from './SyncBadge'
import { Sheet } from './Sheet'

/**
 * Struttura dell'app: barra laterale traslucida su Mac e schermi larghi,
 * barra delle schede in basso su iPhone (con "Altro" per le sezioni restanti).
 */
export function AppShell({ children }: { children: ReactNode }) {
  const t = useT()
  const location = useLocation()
  const [moreOpen, setMoreOpen] = useState(false)
  const moreButton = useRef<HTMLButtonElement>(null)
  const tabs = SECTIONS.filter((s) => s.inTabBar)
  const others = SECTIONS.filter((s) => !s.inTabBar)
  const inOthers = others.some((s) => location.pathname.startsWith(s.path))

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar-drag" data-tauri-drag-region />
        <div className="sidebar-title">{t('app.name')}</div>
        <nav className="sidebar-nav">
          {SECTIONS.map((s) => (
            <NavLink key={s.id} to={s.path} end={s.path === '/'} className="sidebar-item">
              <span className="sidebar-icon" style={{ background: s.tint }}>
                <Icon name={s.icon} size={15} strokeWidth={2} />
              </span>
              {t(s.label)}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <SyncBadge />
        </div>
      </aside>

      <main className="content">
        <div id="nav-bar-slot" />
        {children}
      </main>

      <nav className="tabbar">
        {tabs.map((s) => (
          <NavLink key={s.id} to={s.path} end={s.path === '/'} className="tab">
            <Icon name={s.icon} size={24} />
            <span>{t(s.label)}</span>
          </NavLink>
        ))}
        <button ref={moreButton} className={`tab ${inOthers ? 'active' : ''}`} onClick={() => setMoreOpen(true)}>
          <Icon name="more" size={24} strokeWidth={3} />
          <span>{t('nav.more')}</span>
        </button>
      </nav>

      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title={t('nav.more')} anchor={moreButton}>
        <div className="list">
          {others.map((s) => (
            <NavLink key={s.id} to={s.path} className="list-row" onClick={() => setMoreOpen(false)}>
              <span className="sidebar-icon" style={{ background: s.tint }}>
                <Icon name={s.icon} size={15} strokeWidth={2} />
              </span>
              <span className="list-row-label">{t(s.label)}</span>
              <Icon name="chevron_right" size={16} className="list-row-chevron" />
            </NavLink>
          ))}
        </div>
        <div className="sheet-footer">
          <SyncBadge />
        </div>
      </Sheet>
    </div>
  )
}
