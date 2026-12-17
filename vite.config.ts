import { copyFileSync, writeFileSync } from 'node:fs'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }

// L'app Mac (Tauri) usa gli stessi file: niente service worker lì (TAURI_ENV_PLATFORM è impostata dalla CLI di Tauri).
const isTauri = Boolean(process.env.TAURI_ENV_PLATFORM)

/**
 * GitHub Pages non conosce le pagine dell'app (es. /auth/callback): per gli indirizzi sconosciuti
 * mostra 404.html. Copiandoci index.html, l'app si apre comunque alla pagina giusta.
 */
/** Impronta della versione: il commit di GitHub nelle build pubblicate, "dev" in locale. */
const BUILD_ID = process.env.GITHUB_SHA ? process.env.GITHUB_SHA.slice(0, 7) : process.env.HUB_BUILD_ID || 'dev'

/** version.json: l'app lo legge all'avvio per sapere se esiste una versione più recente. */
function versionFile(): Plugin {
  return {
    name: 'version-file',
    apply: 'build',
    closeBundle() {
      writeFileSync('dist/version.json', JSON.stringify({ version: pkg.version, build: BUILD_ID }) + '\n')
    },
  }
}

function spaFallback404(): Plugin {
  return {
    name: 'spa-fallback-404',
    apply: 'build',
    closeBundle() {
      copyFileSync('dist/index.html', 'dist/404.html')
    },
  }
}

export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, process.cwd(), '')
  // Sottocartella di pubblicazione: su GitHub Pages è /Assistente_Personale/
  const base = isTauri ? '/' : (process.env.VITE_BASE ?? fileEnv.VITE_BASE ?? '/')
  return {
    base,
    define: { __APP_VERSION__: JSON.stringify(pkg.version), __BUILD_ID__: JSON.stringify(BUILD_ID) },
    server: { port: 5173, strictPort: true, host: 'localhost' },
    clearScreen: false,
    build: { target: 'safari16' },
    plugins: [
      react(),
      spaFallback404(),
      versionFile(),
      VitePWA({
        disable: isTauri,
        registerType: 'autoUpdate',
        // La registrazione la fa src/update/webUpdate.ts (serve per gli aggiornamenti automatici).
        injectRegister: false,
        includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
        manifest: {
          name: 'Hub',
          short_name: 'Hub',
          description: 'Lavoro, finanze, calendario, note, casa e salute in un’unica app.',
          lang: 'it',
          display: 'standalone',
          start_url: base,
          scope: base,
          background_color: '#f2f2f7',
          theme_color: '#f2f2f7',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // App sempre disponibile offline; i dati sono già nel database locale.
          navigateFallback: `${base}index.html`,
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          globIgnores: ['404.html'],
          // Quando arriva una versione nuova, la cache della vecchia viene eliminata.
          cleanupOutdatedCaches: true,
          // La nuova versione prende subito il posto della vecchia, senza aspettare.
          skipWaiting: true,
          clientsClaim: true,
        },
      }),
    ],
  }
})
