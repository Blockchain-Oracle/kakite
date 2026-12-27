import type { Language } from '.'
import { en } from './en/mine.ts'
import { es } from './es/mine.ts'
import { fr } from './fr/mine.ts'
import { pt } from './pt/mine.ts'

export type MineWords = typeof en

const words: Record<Language, MineWords> = { en, es, fr, pt }
export const mineWords = (language: Language) => words[language]
