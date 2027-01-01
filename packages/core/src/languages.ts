// What a language is called, and which one is which. Nobody is ever asked for theirs: what's heard, and what's written, says it.
import { z } from 'zod'

/** What it reads your signing into first. Every other language is made from it, and it stays beside it. */
export const ENGLISH = 'en'
/** It isn't English, and nobody has said yet what it is. Computers write it like that too. */
export const UNKNOWN = 'und'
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

/** Millions write these, and Chrome has no name for them (looked up in Chrome 159, 1 January 2027). Any other one without a name shows its short one. */
const NOT_IN_CHROME: Record<string, string> = {
  ace: 'Acehnese',
  ary: 'Moroccan Arabic',
  arz: 'Egyptian Arabic',
  awa: 'Awadhi',
  bem: 'Bemba',
  bi: 'Bislama',
  bin: 'Edo',
  bo: 'Tibetan',
  crh: 'Crimean Tatar',
  efi: 'Efik',
  ff: 'Fula',
  fj: 'Fijian',
  fon: 'Fon',
  gaa: 'Ga',
  gsw: 'Swiss German',
  hil: 'Hiligaynon',
  ibb: 'Ibibio',
  iu: 'Inuktitut',
  jam: 'Jamaican Creole',
  kam: 'Kamba',
  kea: 'Cape Verdean Creole',
  kg: 'Kongo',
  ki: 'Kikuyu',
  kr: 'Kanuri',
  ks: 'Kashmiri',
  lua: 'Luba-Lulua',
  luo: 'Luo',
  luy: 'Luyia',
  nap: 'Neapolitan',
  nd: 'North Ndebele',
  nr: 'South Ndebele',
  nv: 'Navajo',
  pap: 'Papiamento',
  pcm: 'Nigerian Pidgin',
  rn: 'Rundi',
  scn: 'Sicilian',
  sg: 'Sango',
  ss: 'Swati',
  tiv: 'Tiv',
  tpi: 'Tok Pisin',
  tum: 'Tumbuka',
  ve: 'Venda',
  war: 'Waray',
}
function nameFrom(language: string) {
  try {
    return new Intl.DisplayNames([ENGLISH], { type: 'language', fallback: 'none' }).of(language)
  } catch {
    return undefined
  }
}
/** "Spanish" or "Mexican Spanish", or its short name when nobody has a better one. */
export const languageName = (language: string) =>
  nameFrom(language) ??
  NOT_IN_CHROME[language] ??
  nameFrom(baseOf(language)) ??
  NOT_IN_CHROME[baseOf(language)] ??
  language
