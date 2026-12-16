import { isDesktopApp } from './platform'

/** Configurazione letta dalle variabili d'ambiente di Vite (file .env.local o variabili di GitHub). */
export const env = {
  /** Client ID OAuth di Google di tipo "Applicazione web" (web app e iPhone): è pubblico. */
  googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined,
  /** Client ID OAuth di Google di tipo "App desktop" (solo app Mac). */
  googleDesktopClientId: import.meta.env.VITE_GOOGLE_DESKTOP_CLIENT_ID as string | undefined,
  /** Per i client desktop Google non lo considera riservato: viene incluso solo nella build per Mac. */
  googleDesktopClientSecret: import.meta.env.VITE_GOOGLE_DESKTOP_CLIENT_SECRET as string | undefined,
}

/** Senza Client ID di Google l'app funziona in "modalità locale": dati solo su questo dispositivo. */
export const isCloudEnabled = Boolean(isDesktopApp ? env.googleDesktopClientId : env.googleClientId)
