import type { Language } from '.'
import { en } from './en/phone.ts'
import { es } from './es/phone.ts'
import { fr } from './fr/phone.ts'
import { pt } from './pt/phone.ts'

export type PhoneWords = typeof en

const words: Record<Language, PhoneWords> = { en, es, fr, pt }
export const phoneWords = (language: Language) => words[language]
