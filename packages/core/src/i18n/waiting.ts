import type { Language } from '.'
import { en } from './en/waiting.ts'
import { es } from './es/waiting.ts'
import { fr } from './fr/waiting.ts'
import { pt } from './pt/waiting.ts'

export type WaitingWords = typeof en

const words: Record<Language, WaitingWords> = { en, es, fr, pt }
export const waitingWords = (language: Language) => words[language]
