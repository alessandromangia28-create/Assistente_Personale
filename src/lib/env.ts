/** Configurazione letta dalle variabili d'ambiente di Vite (file .env.local). */
export const env = {
  /** Client ID OAuth di Google (tipo "Applicazione web"): è pubblico, non segreto. */
  googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined,
  /** URL pubblico della web app: l'app Mac lo usa per lo scambio dei token di Google. */
  webUrl: (import.meta.env.VITE_WEB_URL as string | undefined) ?? 'http://localhost:5173',
}

/** Senza Client ID di Google l'app funziona in "modalità locale": dati solo su questo dispositivo. */
export const isCloudEnabled = Boolean(env.googleClientId)
