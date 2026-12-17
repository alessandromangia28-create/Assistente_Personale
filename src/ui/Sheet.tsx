import { useEffect, useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { AnimatePresence, animate, motion, useDragControls, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { Icon } from './icons'
import { useIsCompact } from './useMediaQuery'
import { FADE, SPRING, SPRING_FLICK, project } from './motion'
import { useT } from '../prefs'

interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  /** Elemento che ha aperto il pannello: su Mac il pannello nasce da lì (§7). */
  anchor?: RefObject<HTMLElement | null>
}

/**
 * Pannello modale.
 * - iPhone: sale dal basso e si chiude trascinandolo giù (segue il dito 1:1, eredita la velocità del lancio).
 * - Mac: finestra centrata che si "materializza" dal pulsante che l'ha aperta.
 * Entra ed esce lungo lo stesso percorso; con "Riduci movimento" solo dissolvenza.
 */
export function Sheet(props: SheetProps) {
  return <AnimatePresence>{props.open && <SheetPanel key="sheet" {...props} />}</AnimatePresence>
}

function SheetPanel({ onClose, title, children, anchor }: SheetProps) {
  const compact = useIsCompact()
  const reduced = useReducedMotion()
  const t = useT()
  const titleId = useId()
  const panel = useRef<HTMLDivElement>(null)
  const y = useMotionValue(0)
  const drag = useDragControls()
  // Lo sfondo si schiarisce mentre trascini il pannello verso il basso: il gesto "suggerisce" l'esito (§8).
  const scrimOpacity = useTransform(y, (v) => Math.max(0, 1 - v / 400))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const previous = document.activeElement as HTMLElement | null
    panel.current?.focus({ preventScroll: true })
    return () => {
      window.removeEventListener('keydown', onKey)
      previous?.focus?.({ preventScroll: true })
    }
  }, [onClose])

  // Su Mac il pannello cresce dal pulsante che l'ha aperto.
  useLayoutEffect(() => {
    const el = panel.current
    const a = anchor?.current?.getBoundingClientRect()
    if (!el || !a || compact) return
    const p = el.getBoundingClientRect()
    el.style.transformOrigin = `${a.left + a.width / 2 - p.left}px ${a.top + a.height / 2 - p.top}px`
  }, [anchor, compact])

  const onDragEnd = (_: unknown, info: { velocity: { y: number } }) => {
    const height = panel.current?.offsetHeight ?? 600
    const projected = y.get() + project(info.velocity.y)
    if (projected > height * 0.5) {
      // Chiusura: continua alla velocità del dito, poi esce in basso.
      animate(y, height, { ...SPRING_FLICK, velocity: info.velocity.y }).then(onClose)
    } else {
      animate(y, 0, { ...SPRING_FLICK, velocity: info.velocity.y })
    }
  }

  const variants = reduced
    ? { hidden: { opacity: 0 }, shown: { opacity: 1 } }
    : compact
      ? { hidden: { y: '100%' }, shown: { y: 0 } }
      : { hidden: { opacity: 0, scale: 0.92, filter: 'blur(6px)' }, shown: { opacity: 1, scale: 1, filter: 'blur(0px)' } }

  return (
    <div className="sheet-layer">
      <motion.div
        className="sheet-backdrop"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={reduced ? FADE : SPRING}
        style={compact ? { opacity: scrimOpacity } : undefined}
      />
      <motion.div
        ref={panel}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        variants={variants}
        initial="hidden"
        animate="shown"
        exit="hidden"
        transition={reduced ? FADE : SPRING}
        style={compact && !reduced ? { y } : undefined}
        drag={compact && !reduced ? 'y' : false}
        dragControls={drag}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.06, bottom: 1 }}
        dragMomentum={false}
        onDragEnd={onDragEnd}
      >
        <header
          className="sheet-header"
          // Il trascinamento parte solo dalla testata: il contenuto resta libero di scorrere.
          onPointerDown={(e) => compact && drag.start(e)}
        >
          <div className="sheet-grabber" aria-hidden="true" />
          <h2 id={titleId}>{title}</h2>
          <button className="icon-button" onClick={onClose} aria-label={t('common.close')}>
            <Icon name="close" size={14} strokeWidth={2.4} />
          </button>
        </header>
        <div className="sheet-body">{children}</div>
      </motion.div>
    </div>
  )
}

