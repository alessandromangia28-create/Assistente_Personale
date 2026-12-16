import Dexie, { type Table } from 'dexie'

/** Campi comuni a ogni riga sincronizzata. */
export interface SyncedRow {
  id: string
  /** Ora dell'ultima modifica (ISO): in caso di conflitto vince la più recente. */
  updated_at: string
  /** Cancellazione logica: la riga resta, così la cancellazione arriva anche agli altri dispositivi. */
  deleted: boolean
}

export interface SettingRow extends SyncedRow {
  key: string
  value: unknown
}

export type WidgetSize = 'small' | 'medium' | 'large'

export interface HomeWidgetRow extends SyncedRow {
  type: string
  position: number
  size: WidgetSize
  config: Record<string, unknown>
}

/** Modifica locale in attesa di essere inviata al server. */
export interface OutboxEntry {
  table: SyncedTableName
  id: string
}

export interface MetaEntry {
  key: string
  value: unknown
}

/**
 * Tabelle sincronizzate tramite Google Drive. Ogni nuova sezione aggiunge qui le sue tabelle
 * (e una nuova `version()` qui sotto con i relativi indici).
 */
export const SYNCED_TABLES = ['settings', 'home_widgets'] as const
export type SyncedTableName = (typeof SYNCED_TABLES)[number]

export class HubDB extends Dexie {
  settings!: Table<SettingRow, string>
  home_widgets!: Table<HomeWidgetRow, string>
  _outbox!: Table<OutboxEntry, [string, string]>
  _meta!: Table<MetaEntry, string>

  /** Notifica le scritture locali (il motore di sync la ascolta per inviare subito le modifiche). */
  readonly localWrites = new EventTarget()

  constructor(name: string) {
    super(name)
    this.version(1).stores({
      settings: 'id, key, updated_at',
      home_widgets: 'id, position, updated_at',
      _outbox: '[table+id], table',
      _meta: 'key',
    })
  }

  syncedTable(name: SyncedTableName): Table<SyncedRow, string> {
    return this.table(name)
  }
}

/** Ogni account ha il proprio database sul dispositivo: i dati di utenti diversi non si mescolano mai. */
export function openUserDb(userKey: string): HubDB {
  return new HubDB(`hub_${userKey}`)
}
