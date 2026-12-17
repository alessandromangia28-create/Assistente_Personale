import { useEffect, useState, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { isDesktopApp } from '../lib/platform'
import { isPublishedBuild } from './buildInfo'
import { checkWebUpdate } from './webUpdate'
import { checkDesktopUpdate } from './desktopUpdate'
import { useT } from '../prefs'
import { Icon } from '../ui/icons'
import { FADE, SPRING } from '../ui/motion'

const STARTUP_MAX_MS = 2500
const RECHECK_MS = 5 * 60_000

type Hooks = { onFound?: () => void; onProgress?: (f: number) => void }
const check = (hooks: Hooks = {}) => (isDesktopApp ? checkDesktopUpdate(hooks) : checkWebUpdate())

/**
 * Schermata di avvio: prima di aprire l'app controlla se c'è una versione più recente
 * e, se c'è, la installa al posto di quella vecchia. Poi ricontrolla quando torni
 * nell'app e ogni 5 minuti, così le modifiche arrivano subito.
 */
export function UpdateGate({ children }: { children: ReactNode }) {
  const t = useT()
  const reduced = useReducedMotion()
  const enabled = isPublishedBuild && navigator.onLine
  const [phase, setPhase] = useState<'checking' | 'updating' | 'ready'>(enabled ? 'checking' : 'ready')
  const [progress, setProgress] = useState<number | null>(null)

  useEffect(() => {
    if (!isPublishedBuild) return
    let alive = true
    const run = (startup: boolean) => {
      // All'avvio aspetto al massimo 2,5 secondi: se la rete è lenta, l'app si apre comunque.
      const fallback = startup ? setTimeout(() => alive && setPhase((p) => (p === 'checking' ? 'ready' : p)), STARTUP_MAX_MS) : undefined
      void check({
        // Trovata una versione nuova: schermata di aggiornamento con la barra di avanzamento.
        onFound: () => {
          clearTimeout(fallback)
          if (alive) setPhase('updating')
        },
        onProgress: (f) => alive && setProgress(f),
      }).then((r) => {
        clearTimeout(fallback)
        if (!alive) return
        // Web: 'updating' = la pagina sta per ricaricarsi. Se qualcosa è andato storto, riapro l'app.
        setPhase(r === 'updating' ? 'updating' : 'ready')
      })
    }
    if (enabled) run(true)
    // Controlli successivi: quando torni nell'app e ogni 5 minuti.
    const onVisible = () => document.visibilityState === 'visible' && run(false)
    document.addEventListener('visibilitychange', onVisible)
    const interval = setInterval(() => run(false), RECHECK_MS)
    // Pulsante "Controlla aggiornamenti" nelle Impostazioni.
    const onManual = () => run(false)
    window.addEventListener('hub:check-updates', onManual)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('hub:check-updates', onManual)
      clearInterval(interval)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === 'ready') return <>{children}</>
  return (
    <div className="splash" role="status" aria-live="polite">
      <motion.div
        className="splash-card"
        initial={{ opacity: 0, scale: reduced ? 1 : 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={reduced ? FADE : SPRING}
      >
        <div className="app-icon" aria-hidden="true">
          <Icon name="home" size={34} strokeWidth={2} />
        </div>
        <p className="splash-text">{phase === 'updating' ? t('update.updating') : t('update.checking')}</p>
        {phase === 'updating' && (
          <div className="progress" aria-hidden="true">
            <div className={`progress-bar ${progress === null ? 'indeterminate' : ''}`} style={progress !== null ? { width: `${Math.round(progress * 100)}%` } : undefined} />
          </div>
        )}
      </motion.div>
    </div>
  )
}
