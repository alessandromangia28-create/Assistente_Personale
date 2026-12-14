import type { HubDB, SyncedRow, SyncedTableName } from './schema'
import { nowIso } from '../lib/ids'

type NewRow<T extends SyncedRow> = Omit<T, 'updated_at' | 'deleted' | 'user_id' | 'server_seq'> &
  Partial<Pick<T, 'deleted'>>

/**
 * Salva una riga in locale e la mette in coda per l'invio al server.
 * È l'unico modo in cui l'app scrive dati sincronizzati: così nessuna modifica va persa offline.
 */
export async function saveRow<T extends SyncedRow>(db: HubDB, table: SyncedTableName, row: NewRow<T>): Promise<T> {
  const full = { deleted: false, ...row, updated_at: nowIso() } as unknown as T
  await db.transaction('rw', db.syncedTable(table), db._outbox, async () => {
    const existing = await db.syncedTable(table).get(full.id)
    await db.syncedTable(table).put({ ...existing, ...full })
    await db._outbox.put({ table, id: full.id })
  })
  db.localWrites.dispatchEvent(new Event('write'))
  return full
}

/** Modifica parziale di una riga esistente. */
export async function patchRow<T extends SyncedRow>(
  db: HubDB,
  table: SyncedTableName,
  id: string,
  changes: Partial<Omit<T, 'id' | 'user_id' | 'server_seq' | 'updated_at'>>,
): Promise<void> {
  await db.transaction('rw', db.syncedTable(table), db._outbox, async () => {
    const existing = await db.syncedTable(table).get(id)
    if (!existing) return
    await db.syncedTable(table).put({ ...existing, ...changes, updated_at: nowIso() })
    await db._outbox.put({ table, id })
  })
  db.localWrites.dispatchEvent(new Event('write'))
}

/** Cancellazione logica: la riga resta (marcata `deleted`) così la cancellazione arriva anche agli altri dispositivi. */
export function deleteRow(db: HubDB, table: SyncedTableName, id: string): Promise<void> {
  return patchRow(db, table, id, { deleted: true } as never)
}
