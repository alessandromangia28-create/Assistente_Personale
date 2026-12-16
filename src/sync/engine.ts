import { SYNCED_TABLES, type HubDB, type SyncedRow, type SyncedTableName } from '../db/schema'
import { AuthExpiredError } from '../google/auth'
import { deleteFile, downloadJson, listAppFiles, uploadJson, type DriveFile } from '../google/drive'
import { newId } from '../lib/ids'

export type SyncState = 'local-only' | 'idle' | 'syncing' | 'offline' | 'error' | 'reauth'

export interface SyncStatus {
  state: SyncState
  lastSyncAt: string | null
  error: string | null
}

/** Contenuto di un file di sincronizzazione su Drive. */
interface SyncFile {
  v: 1
  device: string
  createdAt: string
  rows: Array<{ t: SyncedTableName; r: SyncedRow }>
}

/** Ogni quanto controllare le modifiche degli altri dispositivi. */
export const POLL_VISIBLE_MS = 10_000
const POLL_HIDDEN_MS = 120_000
/** Oltre questo numero di file si riunisce tutto in un'unica "istantanea". */
const COMPACT_AT = 30

/**
 * Motore di sincronizzazione offline-first su Google Drive (cartella nascosta dell'app).
 *
 * - L'app legge e scrive sempre e solo il database locale (IndexedDB): funziona anche offline.
 * - Invio: le modifiche in coda (`_outbox`) diventano un piccolo file "batch-…" su Drive.
 *   Ogni dispositivo crea solo file nuovi e non modifica mai quelli degli altri: nessun conflitto di scrittura.
 * - Ricezione: ogni 10 secondi (e quando riapri l'app) si scaricano i file non ancora letti.
 * - Conflitti: per ogni riga vince la modifica più recente (`updated_at`).
 * - Compattazione: quando i file sono troppi, un dispositivo li riunisce in un'unica istantanea
 *   ed elimina quelli già inclusi. Così il primo avvio su un dispositivo nuovo resta veloce.
 */
export class SyncEngine {
  private status: SyncStatus = { state: 'idle', lastSyncAt: null, error: null }
  private listeners = new Set<(s: SyncStatus) => void>()
  private running: Promise<void> | null = null
  private rerun = false
  private debounceTimer: ReturnType<typeof setTimeout> | undefined
  private pollTimer: ReturnType<typeof setTimeout> | undefined
  private stopped = false
  private readonly db: HubDB

  constructor(db: HubDB) {
    this.db = db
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
    if (!navigator.onLine) this.setStatus({ state: 'offline' })
    this.requestSync(0)
  }

  stop(): void {
    this.stopped = true
    this.db.localWrites.removeEventListener('write', this.onLocalWrite)
    window.removeEventListener('online', this.onOnline)
    window.removeEventListener('offline', this.onOffline)
    document.removeEventListener('visibilitychange', this.onVisible)
    clearTimeout(this.debounceTimer)
    clearTimeout(this.pollTimer)
  }

  getStatus(): SyncStatus {
    return this.status
  }

  subscribe(fn: (s: SyncStatus) => void): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  requestSync(delayMs = 300): void {
    if (this.stopped) return
    clearTimeout(this.debounceTimer)
    this.debounceTimer = setTimeout(() => void this.syncNow(), delayMs)
  }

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
          const files = await this.pull()
          await this.maybeCompact(files)
          const at = new Date().toISOString()
          await this.db._meta.put({ key: 'lastSyncAt', value: at })
          // Se la rete è caduta mentre sincronizzavo, lo stato giusto è "offline", non "sincronizzato".
          this.setStatus({ state: navigator.onLine ? 'idle' : 'offline', lastSyncAt: at })
        } catch (e) {
          const state: SyncState =
            e instanceof AuthExpiredError ? 'reauth' : !navigator.onLine || e instanceof TypeError ? 'offline' : 'error'
          this.setStatus({ state, error: state === 'error' ? errorMessage(e) : null })
          this.rerun = false
        }
      } while (this.rerun && !this.stopped)
    })()
    try {
      await this.running
    } finally {
      this.running = null
      this.schedulePoll()
    }
  }

  // ------------------------------------------------------------------ invio

  private async push(): Promise<void> {
    const entries = await this.db._outbox.toArray()
    if (entries.length === 0) return
    const rows: SyncFile['rows'] = []
    const sent = new Map<string, string>() // "tabella:id" → updated_at inviato
    for (const table of SYNCED_TABLES) {
      const ids = entries.filter((e) => e.table === table).map((e) => e.id)
      if (ids.length === 0) continue
      for (const r of await this.db.syncedTable(table).bulkGet(ids)) {
        if (!r) continue
        rows.push({ t: table, r })
        sent.set(`${table}:${r.id}`, r.updated_at)
      }
    }
    if (rows.length > 0) {
      const device = await this.deviceId()
      const file = await uploadJson(`batch-${Date.now()}-${device}.json`, {
        v: 1,
        device,
        createdAt: new Date().toISOString(),
        rows,
      } satisfies SyncFile)
      await this.markApplied([file.id])
    }
    // Tolgo dalla coda solo le righe che non sono cambiate di nuovo mentre le inviavo.
    await this.db.transaction('rw', [...SYNCED_TABLES.map((t) => this.db.syncedTable(t)), this.db._outbox], async () => {
      for (const e of entries) {
        const current = await this.db.syncedTable(e.table).get(e.id)
        if (!current || current.updated_at === sent.get(`${e.table}:${e.id}`)) await this.db._outbox.delete([e.table, e.id])
      }
    })
  }

  // ------------------------------------------------------------------ ricezione

  private async pull(): Promise<DriveFile[]> {
    const files = (await listAppFiles()).filter((f) => /^(batch|snapshot)-.*\.json$/.test(f.name))
    const applied = await this.appliedSet()
    // Le istantanee prima: contengono già quasi tutto, i batch successivi sono pochi.
    const todo = files
      .filter((f) => !applied.has(f.id))
      .sort((a, b) => Number(b.name.startsWith('snapshot')) - Number(a.name.startsWith('snapshot')) || a.createdTime.localeCompare(b.createdTime))
    for (const f of todo) {
      const content = await downloadJson<SyncFile>(f.id)
      if (content?.rows) await this.applyRemote(content.rows)
      applied.add(f.id)
    }
    // Dimentico i file che non esistono più (eliminati dalla compattazione).
    const existing = new Set(files.map((f) => f.id))
    await this.db._meta.put({ key: 'applied', value: [...applied].filter((id) => existing.has(id)) })
    return files
  }

  private async applyRemote(rows: SyncFile['rows']): Promise<void> {
    await this.db.transaction('rw', [...SYNCED_TABLES.map((t) => this.db.syncedTable(t)), this.db._outbox], async () => {
      for (const table of SYNCED_TABLES) {
        const remote = rows.filter((x) => x.t === table).map((x) => x.r)
        if (remote.length === 0) continue
        const locals = await this.db.syncedTable(table).bulkGet(remote.map((r) => r.id))
        const toPut: SyncedRow[] = []
        const resolved: [string, string][] = []
        remote.forEach((r, i) => {
          const local = locals[i]
          if (local && local.updated_at >= r.updated_at) return // la versione locale è uguale o più recente
          toPut.push(r)
          resolved.push([table, r.id]) // se avevo una modifica in coda più vecchia, vince quella remota
        })
        await this.db.syncedTable(table).bulkPut(toPut)
        await this.db._outbox.bulkDelete(resolved)
      }
    })
  }

  // ------------------------------------------------------------------ compattazione

  private async maybeCompact(files: DriveFile[]): Promise<void> {
    if (files.length <= COMPACT_AT) return
    if ((await this.db._outbox.count()) > 0) return
    const applied = await this.appliedSet()
    const included = files.filter((f) => applied.has(f.id))
    const rows: SyncFile['rows'] = []
    for (const table of SYNCED_TABLES) for (const r of await this.db.syncedTable(table).toArray()) rows.push({ t: table, r })
    const device = await this.deviceId()
    const snap = await uploadJson(`snapshot-${Date.now()}-${device}.json`, {
      v: 1,
      device,
      createdAt: new Date().toISOString(),
      rows,
    } satisfies SyncFile)
    await this.markApplied([snap.id])
    for (const f of included) await deleteFile(f.id)
  }

  // ------------------------------------------------------------------ utilità

  private async appliedSet(): Promise<Set<string>> {
    return new Set(((await this.db._meta.get('applied'))?.value as string[] | undefined) ?? [])
  }

  private async markApplied(ids: string[]): Promise<void> {
    const set = await this.appliedSet()
    for (const id of ids) set.add(id)
    await this.db._meta.put({ key: 'applied', value: [...set] })
  }

  private async deviceId(): Promise<string> {
    const m = await this.db._meta.get('deviceId')
    if (m) return m.value as string
    const id = newId().slice(0, 8)
    await this.db._meta.put({ key: 'deviceId', value: id })
    return id
  }

  private schedulePoll(): void {
    if (this.stopped) return
    clearTimeout(this.pollTimer)
    const delay = document.visibilityState === 'visible' ? POLL_VISIBLE_MS : POLL_HIDDEN_MS
    this.pollTimer = setTimeout(() => this.requestSync(0), delay)
  }

  private onLocalWrite = () => this.requestSync(800)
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
