// The languages Kakite can write. The list is every language that has a name. Browsers know far fewer, so it's ours.
import { z } from 'zod'
import { NAMES } from './language-names.ts'

/** What it reads your signing into first. Every other language is made from it, and it stays beside it. */
export const ENGLISH = 'en'
export const MOST_LANGUAGES = 6
/** Only the order of a list: these stand at its top. All the others are under them, and found by typing. */
export const SPOKEN_MOST = ['en', 'es', 'zh', 'hi', 'ar', 'fr', 'pt', 'ru', 'de', 'ja', 'sw', 'yo', 'ig', 'ha']
/** Somebody who reads it has looked at what Kakite writes in it. All the others say that nobody has yet. */
const CHECKED = [ENGLISH]
export const isChecked = (language: string) => CHECKED.includes(baseOf(language))

/** Its short name as computers write it, like "es", "yo" or "es-MX". Nothing, when it isn't one. */
export function asLanguage(name: string) {
  try {
    return Intl.getCanonicalLocales(name.trim())[0]
  } catch {
    return undefined
  }
}
export const Language = z
  .string()
  .max(35)
  .refine((name) => asLanguage(name) === name)
export const baseOf = (language: string) => language.split('-')[0] ?? language

/** `own` is what it calls itself: "Español". The same as the English one, when nobody told us. */
export type Named = { language: string; name: string; own: string }
export const LANGUAGES: Named[] = NAMES.trim()
  .split('\n')
  .map((line) => {
    const [language = '', name = '', own = name] = line.split('|')
    return { language, name, own }
  })
const byShort = new Map(LANGUAGES.map((one) => [one.language, one]))

/** "Mexican Spanish". Only for one with a place in it: those are too many to write down. */
function withItsPlace(language: string, into: string) {
  try {
    return new Intl.DisplayNames([into], { type: 'language', fallback: 'none' }).of(language)
  } catch {
    return undefined
  }
}
/** "Spanish", or its short name when nobody has a better one. */
export const languageName = (language: string) =>
  byShort.get(language)?.name ?? withItsPlace(language, ENGLISH) ?? byShort.get(baseOf(language))?.name ?? language
export const itsOwnName = (language: string) =>
  byShort.get(language)?.own ?? withItsPlace(language, language) ?? languageName(language)
