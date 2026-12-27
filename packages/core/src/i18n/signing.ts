import type { Language } from '.'
import { en } from './en/signing.ts'
import { es } from './es/signing.ts'
import { fr } from './fr/signing.ts'
import { pt } from './pt/signing.ts'

export type SigningWords = typeof en

const words: Record<Language, SigningWords> = { en, es, fr, pt }
export const signingWords = (language: Language) => words[language]
