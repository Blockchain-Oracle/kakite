// The words only the Mac app needs. Everything about signing, tasks and reading is shared with the page.
import type { Language } from '.'
import { en } from './en/mac.ts'
import { es } from './es/mac.ts'
import { fr } from './fr/mac.ts'
import { pt } from './pt/mac.ts'
import { type SigningWords, signingWords } from './signing'

export type MacWords = typeof en

const words: Record<Language, MacWords> = { en, es, fr, pt }
export const macWords = (language: Language) => words[language]

/** The words of the signing screen, where a Mac says something else than a browser. */
export function macSigningWords(language: Language, signKey: string): SigningWords {
  const signing = signingWords(language)
  const { panel } = macWords(language)
  return { ...signing, key: keyCaps(signKey, language).join(' '), asking: panel.asking, trouble: { ...signing.trouble, 'camera-refused': { what: panel.camera.what, fix: panel.camera.fix } } }
}

const CAPS: Record<string, string> = { Command: '⌘', Control: '⌃', Alt: '⌥', Shift: '⇧' }
/** "Alt+Shift+Space" as it's printed on the keyboard: ⌥, ⇧, Space. */
export const keyCaps = (keys: string, language: Language) => keys.split('+').map((key) => CAPS[key] ?? (key === 'Space' ? signingWords(language).key : key))
