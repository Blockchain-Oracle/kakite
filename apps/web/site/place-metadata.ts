import type { Metadata } from 'next'
import { type Place, pathTo } from '@app/core/constants/jobs'
import { PRODUCT_NAME } from '@app/core/constants/product'
import { type Language, LANGUAGES, LOCALES } from '@app/core/i18n'
import { frameWords } from '@app/core/i18n/frame'

/** The name in the tab, a line about it for a search or a link, and where the same place is in each language. */
export function placeMetadata(language: Language, place: Place): Metadata {
  const { titles, about } = frameWords(language)
  const abouts: Partial<Record<Place, string>> = about
  const description = abouts[place]
  return {
    title: `${titles[place]} · ${PRODUCT_NAME}`,
    ...(description && { description }),
    alternates: { languages: Object.fromEntries(LANGUAGES.map((id) => [LOCALES[id], pathTo(id, place)])) },
    // What someone signed is theirs. There's nothing here for a search engine.
    ...((place === 'kept' || place === 'apps' || place === 'mine') && { robots: { index: false } }),
  }
}
