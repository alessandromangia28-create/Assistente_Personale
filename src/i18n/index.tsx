import { it } from './it'
import { en } from './en'

export type Lang = 'it' | 'en'
export type TKey = keyof typeof it

const dictionaries: Record<Lang, Record<TKey, string>> = { it, en }

export const LANGS: { id: Lang; label: string }[] = [
  { id: 'it', label: 'Italiano' },
  { id: 'en', label: 'English' },
]

export function translate(lang: Lang, key: TKey, vars?: Record<string, string | number>): string {
  let s = dictionaries[lang][key] ?? it[key] ?? key
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v))
  return s
}

export function defaultLang(): Lang {
  return navigator.language?.toLowerCase().startsWith('it') ? 'it' : 'en'
}

export const localeOf = (lang: Lang) => (lang === 'it' ? 'it-IT' : 'en-GB')
