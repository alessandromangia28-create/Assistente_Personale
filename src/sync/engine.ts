import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'
import { SYNCED_TABLES, type HubDB, type SyncedRow, type SyncedTableName } from '../db/schema'

export type SyncState = 'local-only' | 'idle' | 'syncing' | 'offline' | 'error'

export interface SyncStatus {
  state: SyncState
  lastSyncAt: string | null
  error: string | null
  realtime: boolean
}

const PAGE_SIZE = 1000
const PUSH_CHUNK = 500

/**
 * Motore di sincronizzazione offline-first.
 *
 * - Tutte le letture e scritture dell'app avvengono sul database locale (IndexedDB).
 * - Le scritture locali finiscono in una coda (`_outbox`) e vengono inviate al server appena possibile.
 * - Dal server si scaricano solo le righe cambiate dopo l'ultimo checkpoint (`server_seq`).
 * - Il canale realtime avvisa quando un altro dispositivo dello stesso utente modifica qualcosa.
 * - Conflitti: vince la modifica più recente (last-write-wins per riga).
 */
export class SyncEngine {
  private status: SyncStatus = { state: 'idle', lastSyncAt: null, error: null, realtime: false }
  private listeners = new Set<(s: SyncStatus) => void>()
  private running: Promise<void> | null = null
  private rerun = false
  private debounceTimer: ReturnType<typeof setTimeout> | undefined
  private intervalTimer: ReturnType<typeof setInterval> | undefined
  private channel: RealtimeChannel | null = null
  private stopped = false

  private readonly db: HubDB
  private readonly supabase: SupabaseClient
  private readonly userId: string

  constructor(db: HubDB, supabase: SupabaseClient, userId: string) {
    this.db = db
    this.supabase = supabase
    this.userId = userId
  }

  start(): void {
    this.stopped = false
    void this.db._meta.get('lastSyncAt').then((m) => {
      if (m && !this.status.lastSyncAt) this.setStatus({ lastSyncAt: m.value as string })
    })
    this.db.localWrites.addEventListener('write', this.onLocalWrite)
    window.addEventListener('online', this.onOnline)
    window.addEventListener('offline', this.onOffline)
    document.addEventListener('visibilitychange', this.onVisible)
    this.intervalTimer = setInterval(() => this.requestSync(), 60_000)
    this.subscribeRealtime()
    if (!navigator.onLine) this.setStatus({ state: 'offline' })
    this.requestSync(0)
  }

  stop(): void {
    this.stopped = true
    this.db.localWrites.removeEventListener('write', this.onLocalWrite)
    window.removeEventListener('online', this.onOnline)
    window.removeEventListener('offline', this.onOffline)
    document.removeEventListener('visibilitychange', this.onVisible)
    clearInterval(this.intervalTimer)
    clearTimeout(this.debounceTimer)
    if (this.channel) void this.supabase.removeChannel(this.channel)
    this.channel = null
  }

  getStatus(): SyncStatus {
    return this.status
  }

  subscribe(fn: (s: SyncStatus) => void): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  /** Chiede una sincronizzazione (raggruppa richieste ravvicinate). */
  requestSync(delayMs = 300): void {
    if (this.stopped) return
    clearTimeout(this.debounceTimer)
    this.debounceTimer = setTimeout(() => void this.syncNow(), delayMs)
  }

  /** Esegue subito push + pull. Se è già in corso, ne accoda un altro giro. */
  async syncNow(): Promise<void> {
    if (this.stopped) return
    if (this.running) {
      this.rerun = true
      return this.running
    }
    if (!navigator.onLine) {
      this.setStatus({ state: 'offline' })
      return
    }
    this.running = (async () => {
      do {
        this.rerun = false
        this.setStatus({ state: 'syncing', error: null })
        try {
          await this.push()
          await this.pull()
          const at = new Date().toISOString()
          await this.db._meta.put({ key: 'lastSyncAt', value: at })
          this.setStatus({ state: 'idle', lastSyncAt: at })
        } catch (e) {
          const offline = !navigator.onLine || e instanceof TypeError
          this.setStatus({ state: offline ? 'offline' : 'error', error: errorMessage(e) })
          this.rerun = false
        }
      } while (this.rerun && !this.stopped)
    })()
    try {
      await this.running
    } finally {
      this.running = null
    }
  }

  // ------------------------------------------------------------------ push

  private async push(): Promise<void> {
    const entries = await this.db._outbox.toArray()
    if (entries.length === 0) return
    const byTable = new Map<SyncedTableName, string[]>()
    for (const e of entries) byTable.set(e.table, [...(byTable.get(e.table) ?? []), e.id])

    for (const [table, ids] of byTable) {
      for (let i = 0; i < ids.length; i += PUSH_CHUNK) {
        const chunkIds = ids.slice(i, i + PUSH_CHUNK)
        const rows = (await this.db.syncedTable(table).bulkGet(chunkIds)).filter((r): r is SyncedRow => !!r)
        if (rows.length > 0) {
          const payload = rows.map(({ server_seq: _seq, user_id: _uid, ...rest }) => rest)
          const { error } = await this.supabase.from(table).upsert(payload, { onConflict: 'id' })
          if (error) throw error
        }
        // Tolgo dalla coda solo le righe che non sono cambiate di nuovo mentre le inviavo.
        await this.db.transaction('rw', this.db.syncedTable(table), this.db._outbox, async () => {
          const current = await this.db.syncedTable(table).bulkGet(chunkIds)
          const sent = new Map(rows.map((r) => [r.id, r.updated_at]))
          const done = chunkIds.filter((id, idx) => !current[idx] || current[idx]!.updated_at === sent.get(id))
          await this.db._outbox.bulkDelete(done.map((id) => [table, id] as [string, string]))
        })
      }
    }
  }

  // ------------------------------------------------------------------ pull

  private async pull(): Promise<void> {
    for (const table of SYNCED_TABLES) {
      for (;;) {
        const cpKey = `cp:${table}`
        const checkpoint = ((await this.db._meta.get(cpKey))?.value as number | undefined) ?? 0
        const { data, error } = await this.supabase
          .from(table)
          .select('*')
          .gt('server_seq', checkpoint)
          .order('server_seq', { ascending: true })
          .limit(PAGE_SIZE)
        if (error) throw error
        const remote = (data ?? []) as SyncedRow[]
        if (remote.length === 0) break

        await this.db.transaction('rw', this.db.syncedTable(table), this.db._outbox, this.db._meta, async () => {
          const ids = remote.map((r) => r.id)
          const locals = await this.db.syncedTable(table).bulkGet(ids)
          const pending = await this.db._outbox.bulkGet(ids.map((id) => [table, id] as [string, string]))
          const toPut: SyncedRow[] = []
          const resolved: [string, string][] = []
          remote.forEach((r, i) => {
            const local = locals[i]
            if (pending[i] && local && local.updated_at > r.updated_at) return // la mia modifica è più recente: la invierò io
            toPut.push(r)
            if (pending[i]) resolved.push([table, r.id])
          })
          await this.db.syncedTable(table).bulkPut(toPut)
          await this.db._outbox.bulkDelete(resolved)
          await this.db._meta.put({ key: cpKey, value: remote[remote.length - 1].server_seq })
        })
        if (remote.length < PAGE_SIZE) break
      }
    }
  }

  // ------------------------------------------------------------------ realtime

  private subscribeRealtime(): void {
    let channel = this.supabase.channel(`sync:${this.userId}`)
    for (const table of SYNCED_TABLES) {
      channel = channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: `user_id=eq.${this.userId}` },
        () => this.requestSync(150),
      )
    }
    this.channel = channel.subscribe((state) => {
      this.setStatus({ realtime: state === 'SUBSCRIBED' })
      // Al (ri)collegamento recupero quello che è cambiato mentre ero scollegato.
      if (state === 'SUBSCRIBED') this.requestSync(0)
    })
  }

  // ------------------------------------------------------------------ eventi

  private onLocalWrite = () => this.requestSync(400)
  private onOnline = () => this.requestSync(0)
  private onOffline = () => this.setStatus({ state: 'offline' })
  private onVisible = () => {
    if (document.visibilityState === 'visible') this.requestSync(0)
  }

  private setStatus(patch: Partial<SyncStatus>): void {
    this.status = { ...this.status, ...patch }
    for (const fn of this.listeners) fn(this.status)
  }
}

function errorMessage(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message)
  return String(e)
}
