import { getAccessToken } from './auth'

/**
 * Accesso minimo a Google Drive, solo nella cartella nascosta dell'app (appDataFolder).
 */

const API = 'https://www.googleapis.com/drive/v3'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3'

export interface DriveFile {
  id: string
  name: string
  createdTime: string
}

export class DriveError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** fetch con il token di Google; se il token risulta scaduto lo rinnova e riprova una volta. */
async function driveFetch(url: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const token = await getAccessToken()
  const res = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } })
  if (res.status === 401 && retry) {
    await getAccessToken(true)
    return driveFetch(url, init, false)
  }
  return res
}

async function ensureOk(res: Response): Promise<Response> {
  if (!res.ok) throw new DriveError(res.status, `drive_${res.status}: ${(await res.text()).slice(0, 200)}`)
  return res
}

export async function listAppFiles(): Promise<DriveFile[]> {
  const files: DriveFile[] = []
  let pageToken: string | undefined
  do {
    const q = new URLSearchParams({
      spaces: 'appDataFolder',
      fields: 'nextPageToken,files(id,name,createdTime)',
      pageSize: '1000',
      orderBy: 'createdTime',
    })
    if (pageToken) q.set('pageToken', pageToken)
    const res = await ensureOk(await driveFetch(`${API}/files?${q}`))
    const json = (await res.json()) as { files: DriveFile[]; nextPageToken?: string }
    files.push(...json.files)
    pageToken = json.nextPageToken
  } while (pageToken)
  return files
}

export async function downloadJson<T>(id: string): Promise<T | null> {
  const res = await driveFetch(`${API}/files/${id}?alt=media`)
  if (res.status === 404) return null // già eliminato da un altro dispositivo (compattazione)
  await ensureOk(res)
  return (await res.json()) as T
}

export async function uploadJson(name: string, data: unknown): Promise<DriveFile> {
  const boundary = `hub${crypto.randomUUID()}`
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    JSON.stringify({ name, parents: ['appDataFolder'], mimeType: 'application/json' }) +
    `\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n` +
    JSON.stringify(data) +
    `\r\n--${boundary}--`
  const res = await ensureOk(
    await driveFetch(`${UPLOAD}/files?uploadType=multipart&fields=id,name,createdTime`, {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    }),
  )
  return (await res.json()) as DriveFile
}

export async function deleteFile(id: string): Promise<void> {
  const res = await driveFetch(`${API}/files/${id}`, { method: 'DELETE' })
  if (res.status !== 404) await ensureOk(res)
}
