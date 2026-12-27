import type { Language } from '.'
import { en } from './en/connected.ts'
import { es } from './es/connected.ts'
import { fr } from './fr/connected.ts'
import { pt } from './pt/connected.ts'

export type ConnectedWords = typeof en

const words: Record<Language, ConnectedWords> = { en, es, fr, pt }
export const connectedWords = (language: Language) => words[language]
