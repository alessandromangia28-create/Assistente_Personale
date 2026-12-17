import { waitUntilNotTyping } from './safety'
import { setUpdateStatus } from './status'

/**
 * Aggiornamento automatico dell'app per Mac (plugin updater di Tauri).
 * Legge latest.json dall'ultima Release su GitHub, scarica la nuova versione (firmata),
 * sostituisce l'app (la vecchia viene eliminata) e la riavvia.
 *
 * Attenzione: il plugin usa il limite di tempo del controllo anche per lo scaricamento,
 * quindi lo scaricamento ha un suo limite, molto più lungo.
 */
const CHECK_TIMEOUT_MS = 10_000
const DOWNLOAD_TIMEOUT_MS = 10 * 60_000

export async function checkDesktopUpdate(hooks: { onFound?: () => void; onProgress?: (fraction: number) => void } = {}): Promise<'current' | 'updating' | 'unknown'> {
  if (!navigator.onLine) {
    setUpdateStatus({ result: 'offline', error: undefined })
    return 'unknown'
  }
  setUpdateStatus({ result: 'checking', error: undefined })
  try {
    const { check } = await import('@tauri-apps/plugin-updater')
    const update = await check({ timeout: CHECK_TIMEOUT_MS })
    if (!update) {
      setUpdateStatus({ result: 'current' })
      return 'current'
    }
    setUpdateStatus({ result: 'downloading', latest: update.version, progress: 0 })
    hooks.onFound?.()
    let total = 0
    let done = 0
    await update.downloadAndInstall(
      (event) => {
        if (event.event === 'Started') total = event.data.contentLength ?? 0
        if (event.event === 'Progress') {
          done += event.data.chunkLength
          if (total) {
            hooks.onProgress?.(done / total)
            setUpdateStatus({ progress: done / total })
          }
        }
      },
      { timeout: DOWNLOAD_TIMEOUT_MS },
    )
    setUpdateStatus({ result: 'updating' })
    // L'app si riavvia con la nuova versione (non mentre stai scrivendo: le note si salvano prima).
    await waitUntilNotTyping()
    const { relaunch } = await import('@tauri-apps/plugin-process')
    await relaunch()
    return 'updating'
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    console.warn('Aggiornamento non riuscito', e)
    setUpdateStatus({ result: 'error', error: message })
    return 'unknown'
  }
}
