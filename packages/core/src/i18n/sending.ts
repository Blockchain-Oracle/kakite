import type { Language } from '.'
import { en } from './en/sending.ts'
import { es } from './es/sending.ts'
import { fr } from './fr/sending.ts'
import { pt } from './pt/sending.ts'

export type SendingWords = typeof en

const words: Record<Language, SendingWords> = { en, es, fr, pt }
export const sendingWords = (language: Language) => words[language]
