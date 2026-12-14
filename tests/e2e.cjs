// Prova completa su due dispositivi simulati (Mac e iPhone): accesso, passkey, tempo reale, offline.
// Richiede Supabase locale (npm run db:start) e il server di sviluppo (npm run dev).
const { chromium, devices } = require('playwright')
const OUT = require('path').join(__dirname, '../test-results/')
require('fs').mkdirSync(OUT, { recursive: true })
const URL = process.env.APP_URL ?? 'http://localhost:5173'
const EMAIL = `prova${Date.now()}@hub.local`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.log('•', ...a)

async function latestCode() {
  for (let i = 0; i < 20; i++) {
    const list = await (await fetch('http://127.0.0.1:54324/api/v1/messages')).json()
    const m = list.messages?.find((x) => x.To?.some((t) => t.Address === EMAIL))
    if (m) {
      const full = await (await fetch(`http://127.0.0.1:54324/api/v1/message/${m.ID}`)).json()
      const code = (full.Text.match(/\b(\d{6})\b/) || [])[1]
      if (code) return code
    }
    await sleep(500)
  }
  throw new Error('nessun codice')
}

async function authenticator(page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  })
  return { cdp, authenticatorId }
}

;(async () => {
  await fetch('http://127.0.0.1:54324/api/v1/messages', { method: 'DELETE' })
  const browser = await chromium.launch()
  const errors = []

  // ---------------- Dispositivo A: "Mac" (finestra larga)
  const ctxA = await browser.newContext({ viewport: { width: 1280, height: 820 }, locale: 'it-IT' })
  const A = await ctxA.newPage()
  A.on('pageerror', (e) => errors.push('A ' + e.message))
  A.on('console', (m) => m.type() === 'error' && errors.push('A console ' + m.text()))
  const authA = await authenticator(A)
  await A.goto(URL)
  await A.getByRole('button', { name: 'Accedi con passkey' }).waitFor()
  await A.screenshot({ path: OUT + '1-login.png' })
  await A.getByLabel('Email').fill(EMAIL)
  await A.getByRole('button', { name: 'Ricevi un codice via email' }).click()
  const code = await latestCode()
  log('codice email ricevuto', code)
  await A.getByLabel('Codice').fill(code)
  await A.getByRole('button', { name: 'Accedi', exact: true }).click()
  await A.getByRole('dialog', { name: 'Crea la tua passkey' }).waitFor({ timeout: 10000 })
  log('proposta passkey mostrata')
  await A.getByRole('button', { name: 'Crea passkey' }).click()
  await A.getByRole('dialog').waitFor({ state: 'detached', timeout: 10000 })
  const { credentials } = await authA.cdp.send('WebAuthn.getCredentials', { authenticatorId: authA.authenticatorId })
  log('passkey creata, credenziali nel dispositivo:', credentials.length)
  await A.getByText('Sincronizzato').first().waitFor({ timeout: 15000 })
  await A.screenshot({ path: OUT + '2-home-mac.png' })

  // ---------------- Dispositivo B: "iPhone", accesso con la stessa passkey
  const ctxB = await browser.newContext({ ...devices['iPhone 15 Pro'], locale: 'it-IT' })
  const B = await ctxB.newPage()
  B.on('pageerror', (e) => errors.push('B ' + e.message))
  const authB = await authenticator(B)
  for (const c of credentials) await authB.cdp.send('WebAuthn.addCredential', { authenticatorId: authB.authenticatorId, credential: c })
  await B.goto(URL)
  await B.getByRole('button', { name: 'Accedi con passkey' }).click()
  await B.getByText('Buon', { exact: false }).first().waitFor({ timeout: 15000 })
  log('iPhone: accesso con passkey riuscito')
  await B.locator('.widget-note').waitFor({ timeout: 15000 })
  const nWidgetsB = await B.locator('.widget').count()
  const nWidgetsA = await A.locator('.widget').count()
  log('widget A/B (nessun doppione):', nWidgetsA, nWidgetsB)

  // ---------------- Tempo reale: scrivo sull'iPhone, appare sul Mac
  await B.locator('.widget-note').fill('Comprare il latte')
  await B.locator('.widget-note').blur()
  const t0 = Date.now()
  await A.locator('.widget-note').filter({ hasText: '' }).first()
  await A.waitForFunction(() => document.querySelector('.widget-note')?.value === 'Comprare il latte', null, { timeout: 15000 })
  log(`tempo reale iPhone → Mac: ${Date.now() - t0} ms`)

  // ---------------- Offline: modifico sul Mac senza rete, poi torno online
  await ctxA.setOffline(true)
  await A.getByText('Offline').first().waitFor({ timeout: 5000 })
  await A.locator('.widget-note').fill('Scritto offline sul Mac')
  await A.locator('.widget-note').blur()
  await A.getByText('1 modifiche in attesa').first().waitFor({ timeout: 5000 })
  log('offline: modifica salvata in coda')
  await A.screenshot({ path: OUT + '3-offline.png' })
  await sleep(1500)
  const bStill = await B.locator('.widget-note').inputValue()
  log('iPhone mentre il Mac è offline:', JSON.stringify(bStill))
  await ctxA.setOffline(false)
  const t1 = Date.now()
  await B.waitForFunction(() => document.querySelector('.widget-note')?.value === 'Scritto offline sul Mac', null, { timeout: 20000 })
  log(`ritorno online → iPhone aggiornato in ${Date.now() - t1} ms`)

  // ---------------- Impostazioni sincronizzate: lingua e widget
  await A.getByRole('link', { name: 'Impostazioni' }).click()
  await A.getByRole('radio', { name: 'English' }).first().click()
  await B.getByText('Good', { exact: false }).first().waitFor({ timeout: 15000 })
  log('lingua cambiata sul Mac → iPhone in inglese')
  await A.screenshot({ path: OUT + '4-settings-mac.png' })

  await B.getByRole('button', { name: 'Customize' }).click()
  await B.locator('.widget').first().getByRole('button', { name: 'Remove' }).click({ force: true })
  await B.getByRole('button', { name: 'Done' }).click()
  await A.getByRole('link', { name: 'Home', exact: true }).click()
  await A.waitForFunction((n) => document.querySelectorAll('.widget').length === n, nWidgetsA - 1, { timeout: 15000 })
  log('widget rimosso sull\'iPhone → sparito sul Mac')
  await B.screenshot({ path: OUT + '5-home-iphone.png' })
  await B.getByRole('button', { name: 'More' }).click()
  await B.screenshot({ path: OUT + '6-altro-iphone.png' })

  console.log('ERRORI:', errors.length ? errors : 'nessuno')
  await browser.close()
})().catch((e) => {
  console.error('FALLITO:', e.message)
  process.exit(1)
})
