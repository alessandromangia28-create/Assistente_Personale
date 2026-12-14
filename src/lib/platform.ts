/** true quando l'app gira dentro la shell desktop (Tauri, app per Mac). */
export const isDesktopApp = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

export const supportsPasskeys =
  typeof window !== 'undefined' && !isDesktopApp && typeof window.PublicKeyCredential !== 'undefined'
