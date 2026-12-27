import type { Language } from '.'
import { en } from './en/videos.ts'
import { es } from './es/videos.ts'
import { fr } from './fr/videos.ts'
import { pt } from './pt/videos.ts'

export type VideoWords = typeof en

const words: Record<Language, VideoWords> = { en, es, fr, pt }
export const videoWords = (language: Language) => words[language]
