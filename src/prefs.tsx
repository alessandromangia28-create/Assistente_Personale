import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAuth } from './auth/AuthProvider'
import { defaultLang, translate, type Lang, type TKey } from './i18n'
import { saveRow } from './db/repo'
import { stableId } from './lib/ids'
import type { HubDB, SettingRow } from './db/schema'

export type Theme = 'system' | 'light' | 'dark'

interface PrefsValue {
  lang: Lang
  theme: Theme
  setLang: (l: Lang) => void
  setTheme: (t: Theme) => void
  t: (key: TKey, vars?: Record<string, string | number>) => string
}

const PrefsContext = createContext<PrefsValue | null>(null)

/** Legge un'impostazione sincronizzata. */
export function useSetting<T>(key: string): T | undefined {
  const { db } = useAuth()
  return useLiveQuery(
    async () => (db ? ((await db.settings.where('key').equals(key).first())?.value as T | undefined) : undefined),
    [db, key],
  )
}

/** Scrive un'impostazione sincronizzata (l'id deriva dalla chiave: nessun doppione tra dispositivi). */
export async function writeSetting(db: HubDB, userKey: string, key: string, value: unknown): Promise<void> {
  await saveRow<SettingRow>(db, 'settings', { id: await stableId(`${userKey}:${key}`), key, value })
}

/**
 * Lingua e tema: valgono già nella schermata di accesso (salvati sul dispositivo)
 * e, dopo l'accesso, si sincronizzano tra i dispositivi dell'utente.
 */
export function PrefsProvider({ children }: { children: ReactNode }) {
  const { db, user } = useAuth()
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem('hub.lang') as Lang) || defaultLang())
  const [theme, setThemeState] = useState<Theme>(() => (localStorage.getItem('hub.theme') as Theme) || 'system')

  const syncedLang = useSetting<Lang>('language')
  const syncedTheme = useSetting<Theme>('theme')

  useEffect(() => {
    if (syncedLang && syncedLang !== lang) {
      setLangState(syncedLang)
      localStorage.setItem('hub.lang', syncedLang)
    }
  }, [syncedLang]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (syncedTheme && syncedTheme !== theme) {
      setThemeState(syncedTheme)
      localStorage.setItem('hub.theme', syncedTheme)
    }
  }, [syncedTheme]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  useEffect(() => {
    const root = document.documentElement
    // Passaggio chiaro/scuro graduale, senza salti di luminosità (apple-design §14).
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!reduced && root.dataset.themeReady) root.classList.add('theme-transition')
    if (theme === 'system') root.removeAttribute('data-theme')
    else root.setAttribute('data-theme', theme)
    root.dataset.themeReady = '1'
    const id = setTimeout(() => root.classList.remove('theme-transition'), 350)
    return () => clearTimeout(id)
  }, [theme])

  const setLang = useCallback(
    (l: Lang) => {
      setLangState(l)
      localStorage.setItem('hub.lang', l)
      if (db && user) void writeSetting(db, user.key, 'language', l)
    },
    [db, user],
  )

  const setTheme = useCallback(
    (th: Theme) => {
      setThemeState(th)
      localStorage.setItem('hub.theme', th)
      if (db && user) void writeSetting(db, user.key, 'theme', th)
    },
    [db, user],
  )

  const t = useCallback((key: TKey, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang])

  return <PrefsContext.Provider value={{ lang, theme, setLang, setTheme, t }}>{children}</PrefsContext.Provider>
}

export function usePrefs(): PrefsValue {
  const ctx = useContext(PrefsContext)
  if (!ctx) throw new Error('usePrefs fuori da PrefsProvider')
  return ctx
}

export const useT = () => usePrefs().t
