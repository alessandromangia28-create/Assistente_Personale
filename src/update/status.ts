/** Esito dell'ultimo controllo aggiornamenti, mostrato in Impostazioni (utile se qualcosa non va). */
export interface UpdateStatus {
  at: string | null
  result: 'idle' | 'checking' | 'current' | 'downloading' | 'updating' | 'error' | 'offline'
  latest?: string
  error?: string
  progress?: number
}

let status: UpdateStatus = { at: null, result: 'idle' }
const listeners = new Set<() => void>()

export const getUpdateStatus = () => status
export function setUpdateStatus(patch: Partial<UpdateStatus>): void {
  status = { ...status, ...patch, at: new Date().toISOString() }
  for (const fn of listeners) fn()
}
export function subscribeUpdateStatus(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
