import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }

// L'app Mac (Tauri) usa gli stessi file: niente service worker lì (TAURI_ENV_PLATFORM è impostata dalla CLI di Tauri).
const isTauri = Boolean(process.env.TAURI_ENV_PLATFORM)

/** In sviluppo /api/google-token gira dentro Vite; online la stessa funzione gira su Vercel (cartella api/). */
function googleTokenDevApi(): Plugin {
  return {
    name: 'google-token-dev-api',
    configureServer(server) {
      Object.assign(process.env, loadEnv(server.config.mode, process.cwd(), ''))
      server.middlewares.use('/api/google-token', async (req, res) => {
        const { googleToken, corsHeaders } = await import('./api/_google-token-core.js')
        for (const [k, v] of Object.entries(corsHeaders(req.headers.origin))) res.setHeader(k, v as string)
        if (req.method === 'OPTIONS') return res.end()
        let raw = ''
        for await (const chunk of req) raw += chunk
        const { status, json } = await googleToken(JSON.parse(raw || '{}'), req.headers.host)
        res.statusCode = status
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(json))
      })
    },
  }
}

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  server: { port: 5173, strictPort: true, host: 'localhost' },
  clearScreen: false,
  build: { target: 'safari16' },
  plugins: [
    react(),
    googleTokenDevApi(),
    VitePWA({
      disable: isTauri,
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Hub',
        short_name: 'Hub',
        description: 'Lavoro, finanze, calendario, note, casa e salute in un’unica app.',
        lang: 'it',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        background_color: '#f2f2f7',
        theme_color: '#f2f2f7',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell sempre disponibile offline; i dati sono già nel database locale.
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
      },
    }),
  ],
})
