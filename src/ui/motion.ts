import type { Transition } from 'motion/react'

/**
 * Regole di movimento dell'app (skill apple-design, §4).
 * In Motion `bounce` ≈ 1 − smorzamento Apple e `duration` ≈ "response" Apple.
 * Di base nessun rimbalzo; un po' di rimbalzo solo quando il gesto ha dato slancio.
 */

/** Movimento standard (spostamenti, ricomparse): smorzamento 1.0, response 0.4 */
export const SPRING: Transition = { type: 'spring', bounce: 0, duration: 0.4 }
/** Più rapido, per piccoli controlli (selettori, chip). */
export const SPRING_SNAPPY: Transition = { type: 'spring', bounce: 0, duration: 0.3 }
/** Pannelli/cassetti dopo un gesto con slancio: smorzamento ~0.8, response 0.3 */
export const SPRING_FLICK: Transition = { type: 'spring', bounce: 0.2, duration: 0.3 }
/** Equivalente con movimento ridotto: solo dissolvenza breve (§14). */
export const FADE: Transition = { type: 'tween', ease: 'easeOut', duration: 0.2 }

/** Dove andrà a fermarsi un lancio (funzione di proiezione di Apple, §6). */
export function project(velocity: number, decelerationRate = 0.998): number {
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate)
}

/** Resistenza progressiva oltre un limite (§9). */
export function rubberband(overshoot: number, dimension: number, constant = 0.55): number {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot))
}
