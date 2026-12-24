import { en, type Words } from './en'
import { es } from './es'

export const LANGUAGES = ['en', 'es'] as const
export type Language = (typeof LANGUAGES)[number]

const words: Record<Language, Words> = { en, es }

export const isLanguage = (value: string): value is Language =>
  LANGUAGES.some((language) => language === value)

export const wordsFor = (language: Language): Words => words[language]

export const homePath = (language: Language) => (language === 'en' ? '/' : `/${language}`)
