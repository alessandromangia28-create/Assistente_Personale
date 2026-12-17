import { waitUntilNotTyping } from './safety'

/**
 * Aggiornamento automatico dell'app per Mac (plugin updater di Tauri).
 * Legge latest.json dall'ultima Release su GitHub, scarica la nuova versione (firmata),
 * sostituisce l'app (la vecchia viene eliminata) e la riavvia.
 */
export async function checkDesktopUpdate(onProgress?: (fraction: number) => void): Promise<'current' | 'updating' | 'unknown'> {
  if (!navigator.onLine) return 'unknown'
  try {
    const { check } = await import('@tauri-apps/plugin-updater')
    const update = await check({ timeout: 8000 })
    if (!update) return 'current'
    let total = 0
    let done = 0
    await update.downloadAndInstall((event) => {
      if (event.event === 'Started') total = event.data.contentLength ?? 0
      if (event.event === 'Progress') {
        done += event.data.chunkLength
        if (total) onProgress?.(done / total)
      }
    })
    // L'app si riavvia con la nuova versione (non mentre stai scrivendo: le note si salvano prima).
    await waitUntilNotTyping()
    const { relaunch } = await import('@tauri-apps/plugin-process')
    await relaunch()
    return 'updating'
  } catch (e) {
    console.warn('Controllo aggiornamenti non riuscito', e)
    return 'unknown'
  }
}
