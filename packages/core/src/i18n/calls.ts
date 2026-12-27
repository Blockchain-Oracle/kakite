import type { Language } from '.'
import { en } from './en/calls.ts'
import { es } from './es/calls.ts'
import { fr } from './fr/calls.ts'
import { pt } from './pt/calls.ts'

export type CallWords = typeof en

const words: Record<Language, CallWords> = { en, es, fr, pt }
export const callWords = (language: Language) => words[language]
