/** true se stai scrivendo in un campo: in quel momento non si ricarica né si riavvia l'app. */
export function isTyping(): boolean {
  const el = document.activeElement
  return el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement || (el instanceof HTMLElement && el.isContentEditable)
}

/** Aspetta che tu abbia smesso di scrivere (campo non più attivo). */
export function waitUntilNotTyping(): Promise<void> {
  return new Promise((resolve) => {
    const tick = () => (isTyping() && document.visibilityState === 'visible' ? setTimeout(tick, 1000) : resolve())
    tick()
  })
}
