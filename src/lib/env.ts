/** Configurazione letta dalle variabili d'ambiente di Vite (file .env.local). */
export const env = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL as string | undefined,
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined,
  /** URL pubblico della web app: l'app Mac lo apre nel browser per l'accesso con passkey. */
  webUrl: (import.meta.env.VITE_WEB_URL as string | undefined) ?? 'http://localhost:5173',
}

/** Senza Supabase configurato l'app funziona in "modalità locale": dati solo su questo dispositivo. */
export const isCloudEnabled = Boolean(env.supabaseUrl && env.supabaseAnonKey)
