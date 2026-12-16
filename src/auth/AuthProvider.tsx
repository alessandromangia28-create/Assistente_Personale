import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { isCloudEnabled } from '../lib/env'
import { openUserDb, type HubDB } from '../db/schema'
import { SyncEngine } from '../sync/engine'
import { loadSession, onSessionChange, signOutGoogle, trySilentRenew, type GoogleSession } from '../google/auth'

export interface AuthUser {
  /** Chiave del database locale: id dell'account Google, oppure "local" in modalità locale. */
  key: string
  email: string | null
  name: string | null
  mode: 'cloud' | 'local'
}

interface AuthContextValue {
  status: 'signed-out' | 'signed-in'
  user: AuthUser | null
  db: HubDB | null
  engine: SyncEngine | null
  /** true se Google ha revocato o fatto scadere l'accesso: i dati restano, ma serve riaccedere per sincronizzare. */
  needsReauth: boolean
  startLocalMode: () => void
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)
const LOCAL_MODE_KEY = 'hub.localMode'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<GoogleSession | null>(() => (isCloudEnabled ? loadSession() : null))
  const [localMode, setLocalMode] = useState(() => !isCloudEnabled && localStorage.getItem(LOCAL_MODE_KEY) === '1')

  // La sessione vive in localStorage: la rileggo quando cambia (accesso, rinnovo, uscita, altra scheda).
  useEffect(() => {
    const refresh = () => setSession(loadSession())
    const off = onSessionChange(refresh)
    const onStorage = (e: StorageEvent) => e.key === 'hub.google' && refresh()
    window.addEventListener('storage', onStorage)
    // Le pagine figlie (es. /auth/callback) eseguono i loro effetti prima di questo:
    // rileggo subito la sessione per non perdere un cambiamento avvenuto prima dell'iscrizione.
    refresh()
    return () => {
      off()
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  // Web: quando riapri l'app con l'accesso scaduto, lo rinnovo da solo (andata e ritorno da Google).
  useEffect(() => {
    if (!isCloudEnabled || location.pathname.endsWith('/auth/callback')) return
    trySilentRenew()
    const onVisible = () => document.visibilityState === 'visible' && trySilentRenew()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  const userId = session?.user.id
  const user: AuthUser | null = useMemo(() => {
    if (!isCloudEnabled) return localMode ? { key: 'local', email: null, name: null, mode: 'local' } : null
    if (session) return { key: session.user.id, email: session.user.email, name: session.user.name, mode: 'cloud' }
    return null
  }, [userId, localMode]) // eslint-disable-line react-hooks/exhaustive-deps

  const db = useMemo(() => (user ? openUserDb(user.key) : null), [user?.key]) // eslint-disable-line react-hooks/exhaustive-deps
  const engine = useMemo(() => (db && user?.mode === 'cloud' ? new SyncEngine(db) : null), [db, user?.mode])

  useEffect(() => {
    if (!engine) return
    engine.start()
    return () => engine.stop()
  }, [engine])

  // Dopo un nuovo accesso (es. sessione scaduta e rinnovata) riparto subito con la sincronizzazione.
  const needsReauth = Boolean(session?.expired)
  useEffect(() => {
    if (!needsReauth) engine?.requestSync(0)
  }, [needsReauth, engine])

  // Quando cambia account chiudo il database del precedente (non nel cleanup: StrictMode lo chiamerebbe subito).
  const prevDb = useRef<HubDB | null>(null)
  useEffect(() => {
    if (prevDb.current && prevDb.current !== db) prevDb.current.close()
    prevDb.current = db
  }, [db])

  const startLocalMode = useCallback(() => {
    localStorage.setItem(LOCAL_MODE_KEY, '1')
    setLocalMode(true)
  }, [])

  const signOut = useCallback(async () => {
    if (isCloudEnabled) {
      // Prima di uscire provo a inviare le modifiche ancora in coda.
      await engine?.syncNow().catch(() => undefined)
      signOutGoogle()
    } else {
      localStorage.removeItem(LOCAL_MODE_KEY)
      setLocalMode(false)
    }
  }, [engine])

  return (
    <AuthContext.Provider
      value={{ status: user ? 'signed-in' : 'signed-out', user, db, engine, needsReauth, startLocalMode, signOut }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth fuori da AuthProvider')
  return ctx
}

/** Database dell'utente corrente: disponibile in tutte le schermate dopo l'accesso. */
export function useDb(): HubDB {
  const { db } = useAuth()
  if (!db) throw new Error('Database non disponibile prima dell’accesso')
  return db
}
