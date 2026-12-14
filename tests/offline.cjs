// Prova offline sulla build di produzione: npm run build && npx vite preview --port 4173, poi node tests/offline.cjs
// Richiede Supabase locale avviato (npm run db:start).
const { chromium } = require('playwright')
const URL = process.env.APP_URL ?? 'http://localhost:4173'
const statusOut = require('child_process').execSync('npx supabase status -o json', { cwd: require('path').join(__dirname, '..') }).toString()
const SECRET = JSON.parse(statusOut.slice(statusOut.indexOf('{'))).SECRET_KEY
const EMAIL = `offline${Date.now()}@hub.local`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function code() {
  for (let i = 0; i < 20; i++) {
    const l = await (await fetch('http://127.0.0.1:54324/api/v1/messages')).json()
    const m = l.messages?.find((x) => x.To?.some((t) => t.Address === EMAIL))
    if (m) { const f = await (await fetch(`http://127.0.0.1:54324/api/v1/message/${m.ID}`)).json(); const c = (f.Text.match(/\b(\d{6})\b/)||[])[1]; if (c) return c }
    await sleep(500)
  }
}
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 400, height: 800 }, locale: 'it-IT' })
  const p = await ctx.newPage()
  const errs = []; p.on('pageerror', (e) => errs.push(e.message))
  await p.goto(URL)
  await p.getByLabel('Email').fill(EMAIL)
  await p.getByRole('button', { name: 'Ricevi un codice via email' }).click()
  await p.getByLabel('Codice').fill(await code())
  await p.getByRole('button', { name: 'Accedi', exact: true }).click()
  await p.getByRole('button', { name: 'Più tardi' }).click()
  await p.locator('.widget-sync-state', { hasText: 'Sincronizzato' }).waitFor({ timeout: 15000 })
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null || navigator.serviceWorker.ready, null, { timeout: 10000 })
  await sleep(1500)
  console.log('• service worker attivo:', await p.evaluate(async () => !!(await navigator.serviceWorker.ready).active))

  await ctx.setOffline(true)
  await p.reload()
  await p.locator('.widget-note').waitFor({ timeout: 10000 })
  console.log('• ricaricata offline: Home visibile, utente ancora connesso')
  await p.locator('.widget-note').fill('Scritto in aereo')
  await p.locator('.widget-note').blur()
  await sleep(800)
  await p.reload()
  await p.locator('.widget-note').waitFor({ timeout: 10000 })
  console.log('• dopo un altro riavvio offline la nota c’è:', await p.locator('.widget-note').inputValue())
  await ctx.setOffline(false)
  await p.locator('.widget-sync-state', { hasText: 'Sincronizzato' }).waitFor({ timeout: 20000 })
  const r = await fetch(`http://127.0.0.1:54321/rest/v1/home_widgets?type=eq.note&select=config`, { headers: { apikey: SECRET, Authorization: `Bearer ${SECRET}` } })
  const rows = await r.json()
  console.log('• tornato online, sul server:', rows.some((x) => x.config.text === 'Scritto in aereo'))
  console.log('ERRORI:', errs.length ? errs : 'nessuno')
  await b.close()
})().catch((e) => { console.error('FALLITO', e.message); process.exit(1) })
