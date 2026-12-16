import { env } from '../lib/env'
import { isDesktopApp } from '../lib/platform'

/**
 * Accesso con Google, senza nessun server.
 *
 * Permesso richiesto: solo drive.appdata, cioè una cartella nascosta di Drive riservata a questa app.
 * L'app non vede né tocca gli altri file del tuo Drive.
 *
 * - Web app / iPhone: flusso "solo browser" (token implicito). Google concede l'accesso per un'ora;
 *   alla scadenza l'app torna da Google, di solito senza chiederti nulla (prompt=none).
 * - App Mac: flusso "app desktop" (codice + PKCE, risposta su http://127.0.0.1). Riceve un
 *   "refresh token" e rinnova l'accesso da sola, per sempre.
 */

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata'
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const STORE_KEY = 'hub.google'
const PENDING_KEY = 'hub.oauthPending'
const SILENT_KEY = 'hub.silentRenewAt'
export const DESKTOP_PORTS = [53682, 53683, 53684]

export interface GoogleUser {
  /** Id stabile dell'account Google (permissionId di Drive). */
  id: string
  email: string
  name: string
}

export interface GoogleSession {
  accessToken?: string
  expiresAt?: number
  /** Solo app Mac. */
  refreshToken?: string
  user: GoogleUser
  /** true se l'accesso è scaduto e non si è riusciti a rinnovarlo da soli. */
  expired?: boolean
}

/** Errore che richiede di tornare da Google (accesso scaduto o revocato). */
export class AuthExpiredError extends Error {
  constructor() {
    super('google_auth_expired')
  }
}

// ------------------------------------------------------------------ sessione salvata

const listeners = new Set<() => void>()
export function onSessionChange(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function loadSession(): GoogleSession | null {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null') as GoogleSession | null
  } catch {
    return null
  }
}

function saveSession(s: GoogleSession | null): void {
  if (s) localStorage.setItem(STORE_KEY, JSON.stringify(s))
  else localStorage.removeItem(STORE_KEY)
  for (const fn of listeners) fn()
}

function markExpired(): void {
  const cur = loadSession()
  if (cur && !cur.expired) saveSession({ ...cur, expired: true, accessToken: undefined })
}

export function signOutGoogle(): void {
  saveSession(null)
}

const tokenValid = (s: GoogleSession | null) => !!s?.accessToken && !!s.expiresAt && s.expiresAt - 60_000 > Date.now()

// ------------------------------------------------------------------ utilità

function randomString(bytes = 32): string {
  return base64url(crypto.getRandomValues(new Uint8Array(bytes)))
}

function base64url(buf: Uint8Array): string {
  return btoa(String.fromCharCode(...buf)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function challengeOf(verifier: string): Promise<string> {
  return base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))))
}

/** Indirizzo di ritorno della web app (tiene conto della sottocartella di GitHub Pages). */
export const webRedirectUri = () => `${location.origin}${import.meta.env.BASE_URL}auth/callback`

async function fetchUser(accessToken: string): Promise<GoogleUser> {
  const res = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,permissionId)', {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!res.ok) throw new Error(`about_${res.status}`)
  const { user } = (await res.json()) as { user: { displayName: string; emailAddress: string; permissionId: string } }
  return { id: user.permissionId, email: user.emailAddress, name: user.displayName }
}

// ------------------------------------------------------------------ accesso

/** Avvia l'accesso (pulsante "Accedi con Google" o "Accedi di nuovo"). */
export async function startGoogleLogin(): Promise<void> {
  if (isDesktopApp) return desktopLogin()
  webRedirect({ silent: false })
}

/**
 * Web: va alla pagina di Google, che torna su /auth/callback con il token nell'indirizzo.
 * silent = true: Google non mostra nulla (prompt=none); se serve un tuo intervento torna con un errore.
 */
function webRedirect({ silent }: { silent: boolean }): void {
  const state = randomString(16)
  localStorage.setItem(PENDING_KEY, JSON.stringify({ state, silent, returnTo: location.pathname + location.search }))
  const params = new URLSearchParams({
    client_id: env.googleClientId!,
    redirect_uri: webRedirectUri(),
    response_type: 'token',
    scope: DRIVE_SCOPE,
    include_granted_scopes: 'true',
    state,
  })
  const hint = loadSession()?.user.email
  if (hint) params.set('login_hint', hint)
  if (silent) params.set('prompt', 'none')
  location.assign(`${AUTH_URL}?${params}`)
}

/**
 * Web: all'apertura dell'app, se l'accesso è scaduto e c'è rete, prova a rinnovarlo da solo.
 * Restituisce true se è partito il rinnovo (la pagina sta per andare da Google).
 */
export function trySilentRenew(): boolean {
  if (isDesktopApp || !navigator.onLine) return false
  const s = loadSession()
  if (!s || tokenValid(s)) return false
  const last = Number(localStorage.getItem(SILENT_KEY) ?? 0)
  if (Date.now() - last < 2 * 60_000) return false // evita giri infiniti se Google non risponde
  localStorage.setItem(SILENT_KEY, String(Date.now()))
  webRedirect({ silent: true })
  return true
}

/**
 * Web: completa l'accesso al ritorno da Google (pagina /auth/callback).
 * Restituisce il percorso dove tornare.
 */
export async function completeWebLogin(hash: string): Promise<string> {
  const q = new URLSearchParams(hash.replace(/^#/, ''))
  const pending = JSON.parse(localStorage.getItem(PENDING_KEY) ?? 'null') as
    | { state: string; silent: boolean; returnTo: string }
    | null
  localStorage.removeItem(PENDING_KEY)
  const returnTo = pending?.returnTo && !pending.returnTo.includes('/auth/callback') ? pending.returnTo : import.meta.env.BASE_URL
  if (!pending || pending.state !== q.get('state')) throw new Error('invalid_state')
  const error = q.get('error')
  if (error) {
    // Rinnovo automatico non riuscito: resto nell'app, con l'avviso "Accedi di nuovo".
    if (pending.silent) {
      markExpired()
      return returnTo
    }
    throw new Error(error)
  }
  const accessToken = q.get('access_token')
  if (!accessToken) throw new Error('no_token')
  if (!(q.get('scope') ?? DRIVE_SCOPE).includes('drive.appdata')) throw new Error('drive_permission_missing')
  const user = await fetchUser(accessToken)
  const prev = loadSession()
  saveSession({
    ...(prev?.user.id === user.id ? prev : {}),
    accessToken,
    expiresAt: Date.now() + Number(q.get('expires_in') ?? 3600) * 1000,
    user,
    expired: false,
  })
  localStorage.removeItem(SILENT_KEY)
  return returnTo
}

// ------------------------------------------------------------------ app Mac

/** fetch senza limiti CORS (dal lato Rust dell'app). */
async function desktopFetch(url: string, init: RequestInit): Promise<Response> {
  const { fetch: tauriFetch } = await import('@tauri-apps/plugin-http')
  return tauriFetch(url, init)
}

const DESKTOP_DONE_HTML = `<!doctype html><meta charset="utf-8"><title>Hub</title>
<body style="font-family:-apple-system,sans-serif;display:grid;place-items:center;height:90vh;color:#1c1c1e">
<div style="text-align:center"><h2>Accesso completato</h2><p>Puoi chiudere questa finestra e tornare all'app Hub.</p></div></body>`

/** Mac: apre il browser di sistema; Google risponde a un piccolo server locale dell'app. */
async function desktopLogin(): Promise<void> {
  const { start, onUrl, cancel } = await import('@fabianlars/tauri-plugin-oauth')
  const { openUrl } = await import('@tauri-apps/plugin-opener')
  const port = await start({ ports: DESKTOP_PORTS, response: DESKTOP_DONE_HTML })
  const redirectUri = `http://127.0.0.1:${port}`
  const verifier = randomString(48)
  const state = randomString(16)
  const params = new URLSearchParams({
    client_id: env.googleDesktopClientId!,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: DRIVE_SCOPE,
    access_type: 'offline',
    prompt: 'consent',
    code_challenge: await challengeOf(verifier),
    code_challenge_method: 'S256',
    state,
  })
  await new Promise<void>((resolve, reject) => {
    let unlisten: (() => void) | undefined
    void onUrl((received) => {
      unlisten?.()
      void cancel(port)
      const q = new URL(received).searchParams
      if (q.get('error')) return reject(new Error(q.get('error')!))
      if (q.get('state') !== state || !q.get('code')) return reject(new Error('invalid_state'))
      desktopExchange({ grant_type: 'authorization_code', code: q.get('code')!, code_verifier: verifier, redirect_uri: redirectUri })
        .then(async (tokens) => {
          if (!tokens.refresh_token) throw new Error('no_refresh_token')
          const user = await fetchUser(tokens.access_token!)
          saveSession({
            accessToken: tokens.access_token,
            expiresAt: Date.now() + (tokens.expires_in ?? 3600) * 1000,
            refreshToken: tokens.refresh_token,
            user,
          })
        })
        .then(resolve, reject)
    }).then((u) => (unlisten = u))
    void openUrl(`${AUTH_URL}?${params}`)
  })
}

interface TokenResponse {
  access_token?: string
  expires_in?: number
  refresh_token?: string
  error?: string
  error_description?: string
}

/**
 * Scambio con Google per le app desktop. Per questo tipo di client Google considera il
 * "client secret" non riservato: può stare dentro l'app (viene aggiunto solo nella build per Mac).
 */
async function desktopExchange(body: Record<string, string>): Promise<TokenResponse> {
  const res = await desktopFetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.googleDesktopClientId!,
      client_secret: env.googleDesktopClientSecret ?? '',
      ...body,
    }).toString(),
  })
  const json = (await res.json().catch(() => ({}))) as TokenResponse
  if (!res.ok) {
    if (json.error === 'invalid_grant') throw new AuthExpiredError()
    throw new Error(json.error_description || json.error || `token_${res.status}`)
  }
  return json
}

// ------------------------------------------------------------------ token di accesso

let refreshing: Promise<string> | null = null

/** Token valido per le API di Drive. */
export async function getAccessToken(force = false): Promise<string> {
  const s = loadSession()
  if (!s || s.expired) throw new AuthExpiredError()
  if (!force && tokenValid(s)) return s.accessToken!
  // Web: senza refresh token non si può rinnovare in silenzio da qui → avviso "Accedi di nuovo".
  if (!isDesktopApp || !s.refreshToken) {
    markExpired()
    throw new AuthExpiredError()
  }
  refreshing ??= (async () => {
    try {
      const tokens = await desktopExchange({ grant_type: 'refresh_token', refresh_token: s.refreshToken! })
      const next = loadSession()
      if (!next) throw new AuthExpiredError()
      saveSession({
        ...next,
        accessToken: tokens.access_token,
        expiresAt: Date.now() + (tokens.expires_in ?? 3600) * 1000,
        refreshToken: tokens.refresh_token ?? next.refreshToken,
      })
      return tokens.access_token!
    } catch (e) {
      if (e instanceof AuthExpiredError) markExpired()
      throw e
    } finally {
      refreshing = null
    }
  })()
  return refreshing
}
