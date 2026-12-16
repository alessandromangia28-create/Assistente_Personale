// Scambio dei token di Google, lato server.
// È l'unica parte che gira su un server (funzione Vercel): conserva il "client secret" di Google,
// che non può stare dentro l'app. Non salva nulla: riceve una richiesta, la gira a Google, risponde.

const TOKEN_URL = process.env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token'

/** Origini da cui l'app può chiamare questa funzione: la web app stessa e l'app Mac (Tauri). */
const DESKTOP_ORIGINS = ['tauri://localhost', 'http://tauri.localhost', 'https://tauri.localhost']

/** Indirizzi di ritorno ammessi dopo l'accesso a Google. */
export function allowedRedirects(host) {
  const list = new Set([
    'http://localhost:5173/auth/callback',
    'http://localhost:4173/auth/callback',
    'http://localhost:53682/callback', // app Mac
  ])
  if (process.env.VITE_WEB_URL) list.add(`${process.env.VITE_WEB_URL.replace(/\/$/, '')}/auth/callback`)
  if (host) list.add(`https://${host}/auth/callback`)
  for (const u of (process.env.GOOGLE_REDIRECT_URIS || '').split(',')) if (u.trim()) list.add(u.trim())
  return list
}

export function corsHeaders(origin) {
  return DESKTOP_ORIGINS.includes(origin)
    ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' }
    : {}
}

/**
 * body: { grant_type: 'authorization_code', code, code_verifier, redirect_uri }
 *    o: { grant_type: 'refresh_token', refresh_token }
 * Restituisce { status, json }.
 */
export async function googleToken(body, host) {
  const clientId = process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET
  if (!clientId || !clientSecret) return { status: 500, json: { error: 'server_not_configured' } }

  const params = new URLSearchParams({ client_id: clientId, client_secret: clientSecret })
  if (body?.grant_type === 'authorization_code') {
    if (!body.code || !body.code_verifier || !body.redirect_uri) return { status: 400, json: { error: 'invalid_request' } }
    if (!allowedRedirects(host).has(body.redirect_uri)) return { status: 400, json: { error: 'redirect_uri_not_allowed' } }
    params.set('grant_type', 'authorization_code')
    params.set('code', body.code)
    params.set('code_verifier', body.code_verifier)
    params.set('redirect_uri', body.redirect_uri)
  } else if (body?.grant_type === 'refresh_token') {
    if (!body.refresh_token) return { status: 400, json: { error: 'invalid_request' } }
    params.set('grant_type', 'refresh_token')
    params.set('refresh_token', body.refresh_token)
  } else {
    return { status: 400, json: { error: 'unsupported_grant_type' } }
  }

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params,
  })
  const json = await res.json().catch(() => ({ error: 'bad_response' }))
  // Restituisco solo i campi che servono all'app.
  const { access_token, expires_in, refresh_token, scope, error, error_description } = json
  return { status: res.status, json: { access_token, expires_in, refresh_token, scope, error, error_description } }
}
