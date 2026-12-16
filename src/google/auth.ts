import { env } from '../lib/env'
import { isDesktopApp } from '../lib/platform'

/**
 * Accesso con Google (OAuth 2.0, flusso "authorization code" con PKCE).
 *
 * - Permesso richiesto: solo drive.appdata, cioè una cartella nascosta di Drive riservata a questa app.
 *   L'app non vede né tocca gli altri file del tuo Drive.
 * - Il "refresh token" resta sul dispositivo e serve a rinnovare l'accesso ogni ora senza
 *   chiederti di nuovo di accedere. Lo scambio con Google passa da /api/google-token.
 */

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata'
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const STORE_KEY = 'hub.google'
const PENDING_KEY = 'hub.oauthPending'
export const DESKTOP_PORT = 53682

export interface GoogleUser {
  /** Id stabile dell'account Google (permissionId di Drive). */
  id: string
  email: string
  name: string
}

export interface GoogleSession {
  refreshToken: string
  accessToken?: string
  expiresAt?: number
  user: GoogleUser
  /** true se Google ha revocato l'accesso: serve accedere di nuovo. */
  expired?: boolean
}

/** Errore che richiede un nuovo accesso (permesso revocato o scaduto). */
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

export function signOutGoogle(): void {
  saveSession(null)
}

// ------------------------------------------------------------------ indirizzi

const tokenEndpoint = () => (isDesktopApp ? `${env.webUrl.replace(/\/$/, '')}/api/google-token` : '/api/google-token')
const redirectUri = () => (isDesktopApp ? `http://localhost:${DESKTOP_PORT}/callback` : `${location.origin}/auth/callback`)

// ------------------------------------------------------------------ PKCE

function randomString(bytes = 32): string {
  return base64url(crypto.getRandomValues(new Uint8Array(bytes)))
}

function base64url(buf: Uint8Array): string {
  return btoa(String.fromCharCode(...buf)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function challengeOf(verifier: string): Promise<string> {
  return base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))))
}

async function buildAuthUrl(): Promise<string> {
  const verifier = randomString(48)
  const state = randomString(16)
  localStorage.setItem(PENDING_KEY, JSON.stringify({ verifier, state, redirectUri: redirectUri() }))
  const params = new URLSearchParams({
    client_id: env.googleClientId!,
    redirect_uri: redirectUri(),
    response_type: 'code',
    scope: DRIVE_SCOPE,
    access_type: 'offline',
    prompt: 'consent',
    code_challenge: await challengeOf(verifier),
    code_challenge_method: 'S256',
    state,
  })
  return `${AUTH_URL}?${params}`
}

// ------------------------------------------------------------------ accesso

/**
 * Avvia l'accesso.
 * Web e iPhone: si va alla pagina di Google, che poi torna su /auth/callback.
 * App Mac: si apre il browser di sistema; Google torna a un piccolo server locale dell'app.
 */
export async function startGoogleLogin(): Promise<void> {
  const url = await buildAuthUrl()
  if (!isDesktopApp) {
    location.assign(url)
    return
  }
  const { start, onUrl, cancel } = await import('@fabianlars/tauri-plugin-oauth')
  const { openUrl } = await import('@tauri-apps/plugin-opener')
  const port = await start({ ports: [DESKTOP_PORT], response: DESKTOP_DONE_HTML })
  await new Promise<void>((resolve, reject) => {
    let unlisten: (() => void) | undefined
    void onUrl((received) => {
      unlisten?.()
      void cancel(port)
      const q = new URL(received).searchParams
      completeGoogleLogin(q.get('code'), q.get('state'), q.get('error')).then(resolve, reject)
    }).then((u) => (unlisten = u))
    void openUrl(url)
  })
}

const DESKTOP_DONE_HTML = `<!doctype html><meta charset="utf-8"><title>Hub</title>
<body style="font-family:-apple-system,sans-serif;display:grid;place-items:center;height:90vh;color:#1c1c1e">
<div style="text-align:center"><h2>Accesso completato</h2><p>Puoi chiudere questa finestra e tornare all'app Hub.</p></div></body>`

/** Completa l'accesso con il codice restituito da Google. */
export async function completeGoogleLogin(code: string | null, state: string | null, error?: string | null): Promise<void> {
  const pending = JSON.parse(localStorage.getItem(PENDING_KEY) ?? 'null') as
    | { verifier: string; state: string; redirectUri: string }
    | null
  localStorage.removeItem(PENDING_KEY)
  if (error) throw new Error(error)
  if (!code || !pending || pending.state !== state) throw new Error('invalid_state')

  const tokens = await postToken({
    grant_type: 'authorization_code',
    code,
    code_verifier: pending.verifier,
    redirect_uri: pending.redirectUri,
  })
  if (!tokens.refresh_token) throw new Error('no_refresh_token')
  const accessToken = tokens.access_token!
  const user = await fetchUser(accessToken)
  saveSession({
    refreshToken: tokens.refresh_token,
    accessToken,
    expiresAt: Date.now() + (tokens.expires_in ?? 3600) * 1000,
    user,
  })
}

async function fetchUser(accessToken: string): Promise<GoogleUser> {
  const res = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,permissionId)', {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!res.ok) throw new Error(`about_${res.status}`)
  const { user } = (await res.json()) as { user: { displayName: string; emailAddress: string; permissionId: string } }
  return { id: user.permissionId, email: user.emailAddress, name: user.displayName }
}

interface TokenResponse {
  access_token?: string
  expires_in?: number
  refresh_token?: string
  error?: string
  error_description?: string
}

async function postToken(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(tokenEndpoint(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const json = (await res.json().catch(() => ({}))) as TokenResponse
  if (!res.ok) {
    if (json.error === 'invalid_grant' || res.status === 401) throw new AuthExpiredError()
    throw new Error(json.error_description || json.error || `token_${res.status}`)
  }
  return json
}

// ------------------------------------------------------------------ token di accesso

let refreshing: Promise<string> | null = null

/** Token valido per le API di Drive; lo rinnova da solo quando scade (ogni ora). */
export async function getAccessToken(force = false): Promise<string> {
  const s = loadSession()
  if (!s || s.expired) throw new AuthExpiredError()
  if (!force && s.accessToken && s.expiresAt && s.expiresAt - 60_000 > Date.now()) return s.accessToken
  refreshing ??= (async () => {
    try {
      const tokens = await postToken({ grant_type: 'refresh_token', refresh_token: s.refreshToken })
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
      if (e instanceof AuthExpiredError) {
        const cur = loadSession()
        if (cur) saveSession({ ...cur, expired: true, accessToken: undefined })
      }
      throw e
    } finally {
      refreshing = null
    }
  })()
  return refreshing
}
