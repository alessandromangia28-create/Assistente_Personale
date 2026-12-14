import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { isCloudEnabled } from '../lib/env'
import { isDesktopApp } from '../lib/platform'
import { openUserDb, type HubDB } from '../db/schema'
import { SyncEngine } from '../sync/engine'

export interface AuthUser {
  /** Chiave del database locale: id utente Supabase, oppure "local" in modalità locale. */
  key: string
  email: string | null
  mode: 'cloud' | 'local'
}

interface AuthContextValue {
  status: 'loading' | 'signed-out' | 'signed-in'
  user: AuthUser | null
  db: HubDB | null
  engine: SyncEngine | null
  /** true se l'app sta usando l'ultimo account noto perché è offline e la sessione non è verificabile. */
  offlineFallback: boolean
  startLocalMode: () => void
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

const LAST_USER_KEY = 'hub.lastUser'
const LOCAL_MODE_KEY = 'hub.localMode'

interface CachedUser {
  id: string
  email: string | null
}

function readCachedUser(): CachedUser | null {
  try {
    return JSON.parse(localStorage.getItem(LAST_USER_KEY) ?? 'null') as CachedUser | null
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(isCloudEnabled ? undefined : null)
  const [localMode, setLocalMode] = useState(() => !isCloudEnabled && localStorage.getItem(LOCAL_MODE_KEY) === '1')

  useEffect(() => {
    if (!supabase) return
    void supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  // App Mac: riceve la sessione dal browser tramite il link hub://auth#access_token=…&refresh_token=…
  useEffect(() => {
    if (!isDesktopApp || !supabase) return
    let unlisten: (() => void) | undefined
    void import('@tauri-apps/plugin-deep-link').then(async ({ onOpenUrl, getCurrent }) => {
      const handle = (urls: string[] | null) => {
        for (const url of urls ?? []) void consumeDesktopAuthUrl(url)
      }
      handle(await getCurrent())
      unlisten = await onOpenUrl(handle)
    })
    return () => unlisten?.()
  }, [])

  const cached = useMemo(readCachedUser, [session])
  const offlineFallback = session === null && !!cached && !navigator.onLine && isCloudEnabled

  const user: AuthUser | null = useMemo(() => {
    if (!isCloudEnabled) return localMode ? { key: 'local', email: null, mode: 'local' } : null
    if (session) return { key: session.user.id, email: session.user.email ?? null, mode: 'cloud' }
    if (offlineFallback && cached) return { key: cached.id, email: cached.email, mode: 'cloud' }
    return null
  }, [session, localMode, offlineFallback, cached])

  useEffect(() => {
    if (session) localStorage.setItem(LAST_USER_KEY, JSON.stringify({ id: session.user.id, email: session.user.email ?? null }))
  }, [session])

  const db = useMemo(() => (user ? openUserDb(user.key) : null), [user?.key]) // eslint-disable-line react-hooks/exhaustive-deps

  const engine = useMemo(
    () => (db && user?.mode === 'cloud' && supabase && session ? new SyncEngine(db, supabase, user.key) : null),
    [db, session?.user.id], // eslint-disable-line react-hooks/exhaustive-deps
  )

  useEffect(() => {
    if (!engine) return
    engine.start()
    return () => engine.stop()
  }, [engine])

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
    if (supabase) {
      // Prima di uscire provo a inviare le modifiche ancora in coda.
      await engine?.syncNow().catch(() => undefined)
      await supabase.auth.signOut()
      localStorage.removeItem(LAST_USER_KEY)
    } else {
      localStorage.removeItem(LOCAL_MODE_KEY)
      setLocalMode(false)
    }
  }, [engine])

  const status: AuthContextValue['status'] =
    session === undefined ? 'loading' : user ? 'signed-in' : 'signed-out'

  return (
    <AuthContext.Provider value={{ status, user, db, engine, offlineFallback, startLocalMode, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

async function consumeDesktopAuthUrl(url: string): Promise<void> {
  if (!supabase || !url.startsWith('hub://auth')) return
  const params = new URLSearchParams(url.split('#')[1] ?? '')
  const access_token = params.get('access_token')
  const refresh_token = params.get('refresh_token')
  if (access_token && refresh_token) await supabase.auth.setSession({ access_token, refresh_token })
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
