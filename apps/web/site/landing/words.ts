import type { Language } from '@app/core/i18n'
import { en, type LandingWords } from './words.en'
import { es } from './words.es'
import { fr } from './words.fr'
import { pt } from './words.pt'

const words: Record<Language, LandingWords> = { en, es, fr, pt }

export type { LandingWords }
export const landingWords = (language: Language) => words[language]
