import type { Language } from '.'
import { en } from './en/memory.ts'
import { es } from './es/memory.ts'
import { fr } from './fr/memory.ts'
import { pt } from './pt/memory.ts'

export type MemoryWords = typeof en

const words: Record<Language, MemoryWords> = { en, es, fr, pt }
export const memoryWords = (language: Language) => words[language]
