import type { Language } from '@app/core/i18n'
import { en, type SiteWords } from './en'
import { es } from './es'
import { fr } from './fr'
import { pt } from './pt'

const words: Record<Language, SiteWords> = { en, es, fr, pt }
export const siteWords = (language: Language) => words[language]
export type { SiteWords }
