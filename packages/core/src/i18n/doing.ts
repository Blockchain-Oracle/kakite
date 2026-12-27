import type { Language } from '.'
import { en } from './en/doing.ts'
import { es } from './es/doing.ts'
import { fr } from './fr/doing.ts'
import { pt } from './pt/doing.ts'

export type DoingWords = typeof en

const words: Record<Language, DoingWords> = { en, es, fr, pt }
export const doingWords = (language: Language) => words[language]
