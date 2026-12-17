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

const check = (onProgress?: (f: number) => void) => (isDesktopApp ? checkDesktopUpdate(onProgress) : checkWebUpdate())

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
    let cancelled = false
    if (phase === 'checking') {
      // All'avvio aspetto al massimo 2,5 secondi: se la rete è lenta, l'app si apre comunque.
      const fallback = setTimeout(() => !cancelled && setPhase((p) => (p === 'checking' ? 'ready' : p)), STARTUP_MAX_MS)
      void check(setProgress).then((r) => {
        if (cancelled) return
        clearTimeout(fallback)
        setPhase(r === 'updating' ? 'updating' : 'ready')
      })
      return () => {
        cancelled = true
        clearTimeout(fallback)
      }
    }
    // Controlli successivi, in silenzio.
    // Web: se c'è una novità il service worker la installa e la pagina si ricarica quando non stai scrivendo.
    // Mac: la nuova versione si scarica e l'app si riavvia quando non stai scrivendo.
    const recheck = () => void check()
    const onVisible = () => document.visibilityState === 'visible' && recheck()
    document.addEventListener('visibilitychange', onVisible)
    const interval = setInterval(recheck, RECHECK_MS)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      clearInterval(interval)
    }
  }, [phase === 'checking']) // eslint-disable-line react-hooks/exhaustive-deps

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
