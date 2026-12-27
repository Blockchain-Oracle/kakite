import type { Language } from '.'
import { en } from './en/front.ts'
import { es } from './es/front.ts'
import { fr } from './fr/front.ts'
import { pt } from './pt/front.ts'

export type FrontWords = typeof en

const words: Record<Language, FrontWords> = { en, es, fr, pt }
export const frontWords = (language: Language) => words[language]
