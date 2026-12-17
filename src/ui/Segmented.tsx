import { useId } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { FADE, SPRING_SNAPPY } from './motion'

interface Option<T extends string> {
  value: T
  label: string
}

/**
 * Selettore a segmenti in stile Apple: la "pastiglia" scivola verso la scelta con una molla
 * e, se tocchi un'altra opzione mentre si muove, cambia direzione senza scatti.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  size = 'normal',
}: {
  options: Option<T>[]
  value: T
  onChange: (v: T) => void
  label: string
  size?: 'normal' | 'small'
}) {
  const group = useId()
  const reduced = useReducedMotion()
  return (
    <div className={`segmented ${size}`} role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const on = o.value === value
        return (
          <button key={o.value} role="radio" aria-checked={on} className={on ? 'on' : ''} onClick={() => onChange(o.value)}>
            {on && <motion.span layoutId={`thumb-${group}`} className="segmented-thumb" transition={reduced ? FADE : SPRING_SNAPPY} />}
            <span className="segmented-label">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}
