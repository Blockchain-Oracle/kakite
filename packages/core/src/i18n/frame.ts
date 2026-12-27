import type { Language } from '.'
import { en } from './en/frame.ts'
import { es } from './es/frame.ts'
import { fr } from './fr/frame.ts'
import { pt } from './pt/frame.ts'

export type FrameWords = typeof en

const words: Record<Language, FrameWords> = { en, es, fr, pt }
export const frameWords = (language: Language) => words[language]
