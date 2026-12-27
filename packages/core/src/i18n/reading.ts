import type { Language } from '.'
import { en } from './en/reading.ts'
import { es } from './es/reading.ts'
import { fr } from './fr/reading.ts'
import { pt } from './pt/reading.ts'

export type ReadingWords = typeof en

const words: Record<Language, ReadingWords> = { en, es, fr, pt }
export const readingWords = (language: Language) => words[language]
