import type { SectionDef } from '../registry'
import { useT } from '../../prefs'
import { Icon } from '../../ui/icons'
import { PageHeader } from '../../ui/PageHeader'

/** Segnaposto per le sezioni che verranno sviluppate nelle prossime fasi. */
export function SectionPlaceholder({ section }: { section: SectionDef }) {
  const t = useT()
  return (
    <div className="page">
      <PageHeader title={t(section.label)} />
      <div className="placeholder">
        <span className="placeholder-icon" style={{ background: section.tint }}>
          <Icon name={section.icon} size={40} strokeWidth={1.8} />
        </span>
        <h2>{t('section.coming_soon')}</h2>
        {section.description && <p className="muted">{t(section.description)}</p>}
        <p className="muted small">{t('section.coming_soon_text')}</p>
      </div>
    </div>
  )
}
