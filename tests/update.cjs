// Prova dell'aggiornamento automatico della web app:
// pubblica la versione 1, apre l'app, pubblica la versione 2 al suo posto e verifica che l'app
// si aggiorni da sola (all'avvio e al ritorno nell'app) e che la cache della versione 1 sparisca.
// Avvio: node tests/update.cjs
const { chromium } = require('playwright')
const { execSync, spawn } = require('child_process')
const fs = require('fs')
const path = require('path')
const os = require('os')

const ROOT = path.join(__dirname, '..')
const SITE = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-site-'))
const PORT = 5190
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.log('•', ...a)

function publish(build) {
  execSync('npx vite build --emptyOutDir', { cwd: ROOT, stdio: 'ignore', env: { ...process.env, HUB_BUILD_ID: build, VITE_GOOGLE_CLIENT_ID: '' } })
  fs.rmSync(SITE, { recursive: true, force: true })
  fs.cpSync(path.join(ROOT, 'dist'), SITE, { recursive: true })
}

;(async () => {
  publish('v1')
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: SITE, stdio: 'ignore' })
  await sleep(800)
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ locale: 'it-IT' })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const build = async () => {
    await page.getByRole('link', { name: 'Impostazioni' }).click()
    const t = await page.locator('.group-row').filter({ has: page.getByText('Versione', { exact: true }) }).locator('.muted').first().textContent()
    await page.getByRole('link', { name: 'Oggi', exact: true }).click()
    return t
  }
  const assetsInCache = () =>
    page.evaluate(async () => {
      const out = []
      for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) if (r.url.includes('/assets/index-')) out.push(r.url.split('/').pop())
      return out
    })

  await page.goto(`http://127.0.0.1:${PORT}/`)
  await page.getByRole('button', { name: 'Inizia' }).click()
  await page.locator('.widget-note').waitFor()
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.ready).active && !!navigator.serviceWorker.controller, null, { timeout: 15000 })
  log('versione in uso:', await build(), '| file in cache:', (await assetsInCache()).join(', '))
  await page.locator('.widget-note').fill('scritto con la versione 1')
  await page.locator('.widget-note').blur()
  await sleep(800)

  // --- Pubblico la versione 2 e riapro l'app (schermata di avvio)
  publish('v2')
  const t0 = Date.now()
  await page.reload()
  await page.waitForFunction(() => document.body.innerText.includes('Aggiornamento') || document.body.innerText.includes('Controllo'), null, { timeout: 5000 }).catch(() => {})
  log('schermata di avvio:', JSON.stringify((await page.locator('.splash-text').textContent().catch(() => '')) || '(già passata)'))
  await page.waitForFunction(() => !!document.querySelector('.widget-note'), null, { timeout: 20000 })
  await page.waitForLoadState('load')
  await sleep(1500)
  log(`dopo il riavvio: versione ${await build()} in ${((Date.now() - t0) / 1000).toFixed(1)} s | file in cache: ${(await assetsInCache()).join(', ')}`)
  log('i dati sono rimasti:', JSON.stringify(await page.locator('.widget-note').inputValue()))

  // --- Pubblico la versione 3 mentre l'app è aperta in secondo piano, poi ci torno
  publish('v3')
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  const t1 = Date.now()
  await page.waitForEvent('load', { timeout: 20000 })
  await page.locator('.widget-note').waitFor()
  await sleep(1000)
  log(`tornando nell'app: versione ${await build()} in ${((Date.now() - t1) / 1000).toFixed(1)} s | file in cache: ${(await assetsInCache()).join(', ')}`)

  // --- Senza rete l'app si apre comunque, senza aspettare
  await ctx.setOffline(true)
  const t2 = Date.now()
  await page.reload()
  await page.locator('.widget-note').waitFor({ timeout: 10000 })
  log(`offline: app aperta in ${((Date.now() - t2) / 1000).toFixed(1)} s, versione ${await build()}`)

  console.log('ERRORI:', errors.length ? errors : 'nessuno')
  await browser.close()
  server.kill()
  fs.rmSync(SITE, { recursive: true, force: true })
})().catch((e) => {
  console.error('FALLITO:', e.message.split('\n')[0])
  process.exit(1)
})
