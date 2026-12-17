import { registerSW } from 'virtual:pwa-register'
import { BUILD_ID } from './buildInfo'
import { isTyping } from './safety'
import { setUpdateStatus } from './status'

/**
 * Aggiornamento automatico della web app (iPhone e browser).
 *
 * 1. version.json sul sito dice qual è l'ultima versione pubblicata.
 * 2. Se è diversa da quella in uso, il service worker scarica la nuova versione,
 *    elimina la cache della vecchia (cleanupOutdatedCaches) e la pagina si ricarica.
 * 3. Se qualcosa non va, piano B: svuoto le cache e ricarico dalla rete.
 */

let registration: ServiceWorkerRegistration | undefined
const RETRY_KEY = 'hub.updateAttempt'

export function initWebUpdates(): void {
  registerSW({
    immediate: true,
    onRegisteredSW(_url, reg) {
      registration = reg
    },
    // La nuova versione è attiva: ricarico, ma non mentre stai scrivendo.
    onNeedReload: () => reloadWhenSafe(),
  })
  // Quando un nuovo service worker prende il controllo della pagina, la ricarico con la nuova versione.
  let reloading = false
  navigator.serviceWorker?.addEventListener('controllerchange', () => {
    if (reloading || !sessionStorage.getItem(RETRY_KEY)) return
    reloading = true
    reloadWhenSafe()
  })
}

let reloadScheduled = false
export function reloadWhenSafe(): void {
  if (!isTyping() || document.visibilityState === 'hidden') {
    location.reload()
    return
  }
  if (reloadScheduled) return
  reloadScheduled = true
  const go = () => location.reload()
  document.addEventListener('focusout', () => setTimeout(go, 300), { once: true })
  document.addEventListener('visibilitychange', go, { once: true })
}

/** Legge l'impronta dell'ultima versione pubblicata (null se offline o non disponibile). */
export async function fetchLatestBuild(timeoutMs = 3000): Promise<string | null> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    // ?t= aggira anche la cache di GitHub Pages
    const res = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store', signal: ctrl.signal })
    if (!res.ok) return null
    const json = (await res.json()) as { build?: string }
    return json.build ?? null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Controlla e, se serve, avvia l'aggiornamento.
 * 'updating' = la pagina sta per ricaricarsi con la nuova versione.
 */
export async function checkWebUpdate(): Promise<'current' | 'updating' | 'unknown'> {
  if (!navigator.onLine) {
    setUpdateStatus({ result: 'offline', error: undefined })
    return 'unknown'
  }
  setUpdateStatus({ result: 'checking', error: undefined })
  const latest = await fetchLatestBuild()
  if (!latest) {
    setUpdateStatus({ result: 'error', error: 'version.json non raggiungibile' })
    return 'unknown'
  }
  if (latest === BUILD_ID) {
    sessionStorage.removeItem(RETRY_KEY)
    setUpdateStatus({ result: 'current', latest })
    return 'current'
  }
  setUpdateStatus({ result: 'updating', latest })
  // Evito giri infiniti se la nuova versione non è ancora arrivata su tutti i server di GitHub.
  const last = JSON.parse(sessionStorage.getItem(RETRY_KEY) ?? 'null') as { build: string; at: number } | null
  if (last?.build === latest && Date.now() - last.at < 5 * 60_000) return 'unknown'
  sessionStorage.setItem(RETRY_KEY, JSON.stringify({ build: latest, at: Date.now() }))

  // Strada normale: il service worker scarica la nuova versione e poi chiama onNeedReload.
  // All'avvio la registrazione può non essere ancora pronta: la chiedo direttamente al browser.
  registration ??= (await navigator.serviceWorker?.getRegistration(import.meta.env.BASE_URL)) ?? undefined
  if (registration) {
    await registration.update().catch(() => undefined)
    // Se la nuova versione è già installata e in attesa, la attivo subito.
    registration.waiting?.postMessage({ type: 'SKIP_WAITING' })
    // Se il browser l'ha già installata e attivata da solo (succede all'apertura dell'app),
    // basta ricaricare: la pagina arriva già dalla nuova versione.
    if (!registration.installing && !registration.waiting) {
      reloadWhenSafe()
      return 'updating'
    }
  }
  // Piano B dopo qualche secondo: svuoto le cache della vecchia versione e ricarico dalla rete.
  setTimeout(() => void hardReload(), registration ? 6000 : 1500)
  return 'updating'
}

async function hardReload(): Promise<void> {
  try {
    for (const key of await caches.keys()) await caches.delete(key)
    await registration?.unregister()
  } finally {
    reloadWhenSafe()
  }
}
