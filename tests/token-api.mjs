// Prova della funzione /api/google-token contro un server di Google simulato: node tests/token-api.mjs
import http from 'node:http'
import assert from 'node:assert/strict'

let lastForm = null
const google = http.createServer((req, res) => {
  let raw = ''
  req.on('data', (c) => (raw += c))
  req.on('end', () => {
    lastForm = new URLSearchParams(raw)
    res.setHeader('Content-Type', 'application/json')
    if (lastForm.get('refresh_token') === 'revoked') {
      res.statusCode = 400
      return res.end(JSON.stringify({ error: 'invalid_grant' }))
    }
    res.end(JSON.stringify({ access_token: 'at', expires_in: 3599, refresh_token: 'rt', id_token: 'should-not-leak' }))
  })
})
await new Promise((r) => google.listen(0, r))
process.env.GOOGLE_TOKEN_URL = `http://127.0.0.1:${google.address().port}/token`
process.env.GOOGLE_CLIENT_ID = 'cid'
process.env.GOOGLE_CLIENT_SECRET = 'secret'
process.env.VITE_WEB_URL = 'https://hub.example.app'
const { googleToken, corsHeaders } = await import('../api/_google-token-core.js')

let r = await googleToken({ grant_type: 'authorization_code', code: 'c', code_verifier: 'v', redirect_uri: 'https://hub.example.app/auth/callback' })
assert.equal(r.status, 200)
assert.equal(r.json.refresh_token, 'rt')
assert.equal(r.json.id_token, undefined, 'solo i campi necessari')
assert.equal(lastForm.get('client_secret'), 'secret')
assert.equal(lastForm.get('code_verifier'), 'v')

r = await googleToken({ grant_type: 'authorization_code', code: 'c', code_verifier: 'v', redirect_uri: 'https://evil.example/cb' })
assert.equal(r.status, 400, 'indirizzo di ritorno non ammesso')

r = await googleToken({ grant_type: 'authorization_code', code: 'c', code_verifier: 'v', redirect_uri: 'http://localhost:53682/callback' })
assert.equal(r.status, 200, 'app Mac ammessa')

r = await googleToken({ grant_type: 'refresh_token', refresh_token: 'revoked' })
assert.equal(r.status, 400)
assert.equal(r.json.error, 'invalid_grant')

r = await googleToken({ grant_type: 'password' })
assert.equal(r.status, 400)

assert.equal(corsHeaders('tauri://localhost')['Access-Control-Allow-Origin'], 'tauri://localhost')
assert.deepEqual(corsHeaders('https://evil.example'), {})

delete process.env.GOOGLE_CLIENT_SECRET
r = await googleToken({ grant_type: 'refresh_token', refresh_token: 'x' })
assert.equal(r.status, 500)

google.close()
console.log('token-api: tutte le prove superate')
