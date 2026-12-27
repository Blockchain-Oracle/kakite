import { PRODUCT_NAME } from '@app/core/constants/product'
import type { Language } from '@app/core/i18n'
import { landingWords } from './words'

const firstLine = (language: Language) => {
  const { you, sign, types } = landingWords(language).hero
  return [`${you} ${sign}`, `${PRODUCT_NAME} ${types}`] as const
}

/** The front page's first line in every language it speaks. The menu shows the one you point at. */
export const FIRST_LINES: Record<Language, readonly [string, string]> = { en: firstLine('en'), es: firstLine('es'), fr: firstLine('fr'), pt: firstLine('pt') }
