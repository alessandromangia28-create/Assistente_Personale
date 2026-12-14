export const newId = (): string => crypto.randomUUID()

/**
 * Id deterministico (formato UUID) ricavato da un testo: lo stesso input dà sempre lo stesso id.
 * Serve per righe "uniche per chiave" (es. impostazioni) create offline su più dispositivi:
 * così finiscono sulla stessa riga invece di andare in conflitto.
 */
export async function stableId(input: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))).slice(0, 16)
  bytes[6] = (bytes[6] & 0x0f) | 0x50
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export const nowIso = (): string => new Date().toISOString()
