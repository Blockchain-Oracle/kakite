import type { Language } from '.'
import { en } from './en/rewriting.ts'
import { es } from './es/rewriting.ts'
import { fr } from './fr/rewriting.ts'
import { pt } from './pt/rewriting.ts'

export type RewritingWords = typeof en

const words: Record<Language, RewritingWords> = { en, es, fr, pt }
export const rewritingWords = (language: Language) => words[language]
