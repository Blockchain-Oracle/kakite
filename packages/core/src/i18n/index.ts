import { en } from './en/site.ts'
import { es } from './es/site.ts'
import { fr } from './fr/site.ts'
import { pt } from './pt/site.ts'

export const LANGUAGES = ['en', 'es', 'fr', 'pt'] as const
export type Language = (typeof LANGUAGES)[number]

/** Each in its own words, for people who can't read the page yet. */
export const LANGUAGE_NAMES: Record<Language, string> = { en: 'English', es: 'Español', fr: 'Français', pt: 'Português' }

/** For browsers and search engines. The Portuguese is Brazil's. */
export const LOCALES: Record<Language, string> = { en: 'en', es: 'es', fr: 'fr', pt: 'pt-BR' }

export type Words = typeof en
const words: Record<Language, Words> = { en, es, fr, pt }

export const isLanguage = (value: string): value is Language =>
  LANGUAGES.some((language) => language === value)

export const wordsFor = (language: Language): Words => words[language]

export const homePath = (language: Language) => (language === 'en' ? '/' : `/${language}`)

export const tryPath = (language: Language) => (language === 'en' ? '/try' : `/${language}/try`)
