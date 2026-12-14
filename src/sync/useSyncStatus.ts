import { useSyncExternalStore } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAuth } from '../auth/AuthProvider'
import type { SyncStatus } from './engine'

const LOCAL_ONLY: SyncStatus = { state: 'local-only', lastSyncAt: null, error: null, realtime: false }
const OFFLINE: SyncStatus = { state: 'offline', lastSyncAt: null, error: null, realtime: false }
const noop = () => () => undefined

export function useSyncStatus(): SyncStatus & { pending: number; syncNow: () => void } {
  const { engine, db, user } = useAuth()
  const fallback = user?.mode === 'local' ? LOCAL_ONLY : OFFLINE
  const status = useSyncExternalStore(
    engine ? (cb) => engine.subscribe(cb) : noop,
    () => (engine ? engine.getStatus() : fallback),
  )
  const pending = useLiveQuery(() => (db && user?.mode === 'cloud' ? db._outbox.count() : 0), [db, user?.mode]) ?? 0
  return { ...status, pending, syncNow: () => void engine?.syncNow() }
}
