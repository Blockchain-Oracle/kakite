// The words of Calls, where a Mac says something else than a browser. On its own, because only our screens need it.
import type { Language } from '.'
import { type CallWords, callWords } from './calls'
import { en } from './en/mac-calls.ts'
import { es } from './es/mac-calls.ts'
import { fr } from './fr/mac-calls.ts'
import { pt } from './pt/mac-calls.ts'

export type MacWordsForCalls = typeof en
export type MacCallWords = MacWordsForCalls['panel']

const words: Record<Language, MacWordsForCalls> = { en, es, fr, pt }
export const macCallPanel = (language: Language) => words[language].panel

export function macCallWords(language: Language): CallWords {
  const calls = callWords(language)
  const { refused, watch } = words[language]
  return { ...calls, start: { ...calls.start, from: { ...calls.start.from, watch } }, trouble: { ...calls.trouble, refused } }
}
