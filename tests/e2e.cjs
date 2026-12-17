// Prova completa su dispositivi simulati (Mac e iPhone) con Google e Google Drive simulati:
// accesso con Google, sincronizzazione tramite Drive, offline, compattazione, accesso scaduto.
// Avvio: npm run dev (in un altro terminale), poi node tests/e2e.cjs
const { chromium, devices } = require('playwright')
const path = require('path')
const fs = require('fs')

const OUT = path.join(__dirname, '../test-results/')
fs.mkdirSync(OUT, { recursive: true })
const APP = process.env.APP_URL ?? 'http://localhost:5173'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.log('•', ...a)

// ------------------------------------------------------------------ Google simulato

const USER = { permissionId: '0123456789', emailAddress: 'mario@gmail.com', displayName: 'Mario' }
const drive = new Map() // id → { id, name, createdTime, content }
let nextId = 1
let silentFails = false
let tokenN = 0
const authCalls = { interactive: 0, silent: 0 }
const stats = { list: 0, upload: 0, download: 0, del: 0 }
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type',
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
}

async function installGoogle(ctx, state) {
  await ctx.route('https://accounts.google.com/**', (route) => {
    const u = new URL(route.request().url())
    const p = u.searchParams
    const silent = p.get('prompt') === 'none'
    silent ? authCalls.silent++ : authCalls.interactive++
    if (p.get('response_type') !== 'token' || !p.get('scope')?.includes('drive.appdata')) return route.fulfill({ status: 400, body: 'bad request' })
    const hash = silent && silentFails
      ? `error=interaction_required&state=${p.get('state')}`
      : `access_token=tok-${++tokenN}&token_type=Bearer&expires_in=3599&scope=${encodeURIComponent(p.get('scope'))}&state=${p.get('state')}`
    return route.fulfill({ status: 302, headers: { location: `${p.get('redirect_uri')}#${hash}` } })
  })
  const api = async (route) => {
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    if (state.offline) return route.abort('internetdisconnected')
    if (!/^Bearer tok-/.test(req.headers().authorization || '')) return route.fulfill({ status: 401, headers: CORS, body: 'no auth' })
    const u = new URL(req.url())
    const p = u.pathname
    if (p === '/drive/v3/about') return route.fulfill({ headers: CORS, json: { user: USER } })
    if (p === '/drive/v3/files' && req.method() === 'GET') {
      stats.list++
      if (u.searchParams.get('spaces') !== 'appDataFolder') return route.fulfill({ status: 400, headers: CORS, body: 'spaces' })
      const files = [...drive.values()].map(({ id, name, createdTime }) => ({ id, name, createdTime }))
      return route.fulfill({ headers: CORS, json: { files } })
    }
    if (p === '/upload/drive/v3/files' && req.method() === 'POST') {
      stats.upload++
      const boundary = req.headers()['content-type'].split('boundary=')[1]
      const parts = req.postData().split(`--${boundary}`).filter((x) => x.includes('{'))
      const json = (part) => JSON.parse(part.slice(part.indexOf('\r\n\r\n') + 4).trim())
      const meta = json(parts[0])
      if (!meta.parents?.includes('appDataFolder')) return route.fulfill({ status: 400, headers: CORS, body: 'parents' })
      const f = { id: `f${nextId++}`, name: meta.name, createdTime: new Date().toISOString(), content: json(parts[1]) }
      drive.set(f.id, f)
      return route.fulfill({ headers: CORS, json: { id: f.id, name: f.name, createdTime: f.createdTime } })
    }
    const m = p.match(/^\/drive\/v3\/files\/([^/]+)$/)
    if (m && req.method() === 'GET') {
      stats.download++
      const f = drive.get(m[1])
      return f ? route.fulfill({ headers: CORS, json: f.content }) : route.fulfill({ status: 404, headers: CORS, body: 'nf' })
    }
    if (m && req.method() === 'DELETE') {
      stats.del++
      drive.delete(m[1])
      return route.fulfill({ status: 204, headers: CORS })
    }
    return route.fulfill({ status: 500, headers: CORS, body: 'mock: ' + p })
  }
  await ctx.route('https://www.googleapis.com/**', api)
}

async function newDevice(browser, name, opts) {
  const state = { offline: false }
  const ctx = await browser.newContext({ locale: 'it-IT', ...opts })
  await installGoogle(ctx, state)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`))
  page.on('console', (m) => m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(m.text()) && errors.push(`${name} console: ${m.text()}`))
  const setOffline = async (v) => {
    state.offline = v
    await ctx.setOffline(v)
  }
  return { ctx, page, setOffline }
}

const errors = []
const note = (p) => p.locator('.widget-note').first()
const waitNote = (p, text, timeout = 20000) =>
  p.waitForFunction((t) => document.querySelector('.widget-note')?.value === t, text, { timeout })

async function signIn(page) {
  await page.goto(APP)
  await page.getByRole('button', { name: 'Accedi con Google' }).click()
  await page.locator('.widget-note').waitFor({ timeout: 15000 })
}

;(async () => {
  const browser = await chromium.launch()

  // ---------------- Mac
  const A = await newDevice(browser, 'Mac', { viewport: { width: 1280, height: 820 } })
  await A.page.goto(APP)
  await A.page.screenshot({ path: OUT + '1-login.png' })
  await signIn(A.page)
  await A.page.locator('.sidebar .sync-badge', { hasText: 'Sincronizzato' }).waitFor({ timeout: 15000 })
  log('Mac: accesso con Google riuscito, file su Drive:', drive.size)

  // ---------------- iPhone, stesso account Google
  const B = await newDevice(browser, 'iPhone', { ...devices['iPhone 15 Pro'] })
  await signIn(B.page)
  await sleep(1500)
  log('widget Mac/iPhone (nessun doppione):', await A.page.locator('.widget').count(), await B.page.locator('.widget').count())

  // ---------------- iPhone → Mac
  await note(B.page).fill('Comprare il latte')
  await note(B.page).blur()
  let t0 = Date.now()
  await waitNote(A.page, 'Comprare il latte')
  log(`iPhone → Mac in ${((Date.now() - t0) / 1000).toFixed(1)} s`)

  // ---------------- Offline sul Mac
  if (process.env.OFFLINE_RELOAD) {
    // Al primo avvio il browser impiega qualche secondo a salvare l'app per l'uso offline.
    await A.page.waitForFunction(async () => !!navigator.serviceWorker?.controller && !!(await navigator.serviceWorker.ready).active, null, { timeout: 20000 })
  }
  await A.setOffline(true)
  await A.page.locator('.sidebar .sync-badge', { hasText: 'Offline' }).waitFor({ timeout: 5000 })
  await note(A.page).fill('Scritto offline sul Mac')
  await note(A.page).blur()
  await A.page.locator('.sidebar .sync-badge', { hasText: '1 modifiche in attesa' }).waitFor({ timeout: 5000 })
  log('Mac offline: modifica salvata in coda')
  if (process.env.OFFLINE_RELOAD) {
    // Solo con la build di produzione (service worker attivo): npm run build && npx vite preview --port 4173
    await A.page.reload()
    await A.page.locator('.widget-note').waitFor({ timeout: 10000 })
    log('Mac riaperto senza rete, la nota c’è:', JSON.stringify(await note(A.page).inputValue()))
  }
  await A.setOffline(false)
  t0 = Date.now()
  await waitNote(B.page, 'Scritto offline sul Mac')
  log(`Mac di nuovo online → iPhone aggiornato in ${((Date.now() - t0) / 1000).toFixed(1)} s`)

  // ---------------- Conflitto: stessa nota modificata quasi insieme, vince la più recente
  await note(A.page).fill('Versione del Mac')
  await note(A.page).blur()
  await sleep(50)
  await note(B.page).fill('Versione dell’iPhone (più recente)')
  await note(B.page).blur()
  await waitNote(A.page, 'Versione dell’iPhone (più recente)', 25000)
  await waitNote(B.page, 'Versione dell’iPhone (più recente)', 25000)
  log('conflitto risolto uguale su entrambi: vince la modifica più recente')

  // ---------------- Impostazioni e widget sincronizzati
  await A.page.getByRole('link', { name: 'Impostazioni' }).click()
  await A.page.getByRole('radio', { name: 'English' }).first().click()
  await B.page.getByText('Good', { exact: false }).first().waitFor({ timeout: 20000 })
  log('lingua cambiata sul Mac → iPhone in inglese')
  await A.page.screenshot({ path: OUT + '2-settings-mac.png' })
  const before = await B.page.locator('.widget').count()
  await A.page.getByRole('link', { name: 'Today', exact: true }).click()
  await A.page.getByRole('button', { name: 'Customize' }).click()
  await A.page.locator('.widget').last().getByRole('button', { name: 'Remove' }).click({ force: true })
  await A.page.getByRole('button', { name: 'Done' }).click()
  await B.page.waitForFunction((n) => document.querySelectorAll('.widget').length === n, before - 1, { timeout: 20000 })
  log('widget rimosso sul Mac → sparito sull’iPhone')

  if (!process.env.SKIP_COMPACTION) {
    // ---------------- Compattazione: tante modifiche → i file su Drive si riuniscono
    for (let i = 1; i <= 34; i++) {
      await note(B.page).fill(`Modifica ${i}`)
      await note(B.page).blur()
      await B.page.waitForFunction(() => !document.querySelector('.sync-badge')?.textContent?.includes('attesa') && !document.querySelector('.sync-badge')?.textContent?.includes('pending'), null, { timeout: 15000 })
      await sleep(900)
    }
    await waitNote(A.page, 'Modifica 34', 25000)
    await sleep(12000)
    log(`dopo 34 modifiche, file su Drive: ${drive.size} (compattazione attiva)`)

    // ---------------- Nuovo dispositivo: parte dall'istantanea
    const C = await newDevice(browser, 'Mac 2', { viewport: { width: 1100, height: 760 } })
    await signIn(C.page)
    await waitNote(C.page, 'Modifica 34', 15000)
    log('nuovo dispositivo: dati completi al primo accesso, lingua:', (await C.page.locator('h1').first().textContent()))
    await C.ctx.close()
  }

  // ---------------- Accesso scaduto (dopo un'ora): riaprendo l'app si rinnova da solo
  const expire = (p) =>
    p.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('hub.google'))
      s.expiresAt = Date.now() - 1000
      localStorage.setItem('hub.google', JSON.stringify(s))
      localStorage.removeItem('hub.silentRenewAt')
    })
  await expire(B.page)
  const silentBefore = authCalls.silent
  await B.page.reload()
  await B.page.locator('.widget-note').waitFor({ timeout: 15000 })
  await B.page.waitForFunction(() => JSON.parse(localStorage.getItem('hub.google')).expiresAt > Date.now(), null, { timeout: 15000 })
  const banner = await B.page.getByText('Your Google sign-in has expired', { exact: false }).count()
  log(`accesso scaduto → rinnovato da solo all'apertura (${authCalls.silent - silentBefore} giro da Google, avviso mostrato: ${banner > 0})`)
  await note(B.page).fill('Dopo il rinnovo automatico')
  await note(B.page).blur()
  await waitNote(A.page, 'Dopo il rinnovo automatico')
  log('sincronizzazione ripartita dopo il rinnovo')

  // ---------------- Rinnovo automatico non possibile: avviso e un tocco
  silentFails = true
  await expire(B.page)
  await B.page.reload()
  await B.page.locator('.banner').waitFor({ timeout: 15000 })
  log('rinnovo automatico non riuscito: compare l’avviso, la Home resta usabile:', await note(B.page).inputValue())
  await note(B.page).fill('Scritto con accesso scaduto')
  await note(B.page).blur()
  await B.page.screenshot({ path: OUT + '3-reauth-iphone.png' })
  silentFails = false
  await B.page.getByRole('button', { name: 'Sign in again' }).click()
  await B.page.locator('.widget-note').waitFor({ timeout: 15000 })
  await B.page.getByText('Your Google sign-in has expired', { exact: false }).waitFor({ state: 'detached', timeout: 15000 })
  await waitNote(A.page, 'Scritto con accesso scaduto')
  log('un tocco su “Accedi di nuovo”: la modifica fatta nel frattempo arriva sul Mac')
  await B.page.screenshot({ path: OUT + '4-home-iphone.png' })
  await A.page.screenshot({ path: OUT + '5-home-mac.png' })

  log('richieste a Drive:', JSON.stringify(stats), 'accessi Google:', JSON.stringify(authCalls))
  console.log('ERRORI:', errors.length ? errors : 'nessuno')
  await browser.close()
  process.exit(errors.length ? 1 : 0)
})().catch((e) => {
  console.error('FALLITO:', e.message.split('\n')[0], (e.stack.match(/e2e\.cjs:(\d+)/) || [])[1] ? 'riga ' + e.stack.match(/e2e\.cjs:(\d+)/)[1] : '')
  console.log('ERRORI:', errors)
  process.exit(1)
})
